/**
 * CellScope browser-side demo pipeline — mirrors the 9 steps on the proposal slide:
 * 01 Input · 02 Validation · 03 Grayscale · 04 Gaussian blur · 05 Thresholding ·
 * 06 Morphology · 07 Watershed · 08 Object filtering · 09 Measurements.
 *
 * Everything here is pure (typed arrays in, typed arrays out) so it can be unit-tested and, later,
 * replaced 1:1 by the Python/OpenCV pipeline on the backend.
 */
import type {
  AnalysisParameters,
  Contour,
  PipelineStageId,
  PipelineStageSummary,
  PipelineSummary,
  ValidationCheck,
} from '../../types';
import { circularity, polygonPerimeter } from '../geometry';
import { stretchContrast, type GrayImage } from './imageStats';

type Pt = [number, number];

export interface PipelineMeta {
  filename?: string;
  fileType?: string;
  sizeBytes?: number;
}

export interface RegionStat {
  label: number;
  pixels: number;
  areaPx2: number; // original-resolution px²
  cx: number; // analysed-scale centroid
  cy: number;
  status: 'kept' | 'too_small' | 'too_large';
}

export interface KeptObject {
  label: number;
  contour: Contour; // original-image coordinates
  areaPx2: number;
  centroid: { x: number; y: number };
}

export interface PipelineResult {
  w: number;
  h: number;
  scale: number;
  origW: number;
  origH: number;
  rgba?: Uint8ClampedArray;
  gray: Uint8ClampedArray;
  blurred: Uint8ClampedArray;
  thrInput: Uint8ClampedArray;
  histogram: number[];
  autoThreshold: number;
  threshold: number;
  mask: Uint8Array;
  cleaned: Uint8Array;
  removedSpeckle: Uint8Array;
  filledHoles: Uint8Array;
  dist: Float32Array;
  distMax: number;
  lines: Int32Array; // watershed labels, -1 = watershed line
  labels: Int32Array; // lines assigned to neighbouring regions
  componentCount: number;
  regionCount: number;
  regions: RegionStat[];
  kept: KeptObject[];
  validation: ValidationCheck[];
  fgFraction: number;
  stages: PipelineStageSummary[];
  totalMs: number;
  params: Required<Pick<AnalysisParameters, 'morphRadius' | 'splitTouching' | 'splitSensitivity'>> & AnalysisParameters;
}

const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
const now = () => (typeof performance !== 'undefined' ? performance.now() : Date.now());

/* ───────────────────────── 03 grayscale ───────────────────────── */
export function toGray(rgba: Uint8ClampedArray, n: number): Uint8ClampedArray {
  const g = new Uint8ClampedArray(n);
  for (let i = 0; i < n; i++) g[i] = 0.299 * rgba[i * 4] + 0.587 * rgba[i * 4 + 1] + 0.114 * rgba[i * 4 + 2];
  return g;
}

/* ───────────────────────── 04 gaussian blur ───────────────────────── */
export function gaussianBlur(src: Uint8ClampedArray, w: number, h: number, sigma: number): Uint8ClampedArray {
  if (sigma < 0.3) return Uint8ClampedArray.from(src);
  const r = Math.max(1, Math.ceil(sigma * 3));
  const k = new Float32Array(2 * r + 1);
  let sum = 0;
  for (let i = -r; i <= r; i++) {
    k[i + r] = Math.exp(-(i * i) / (2 * sigma * sigma));
    sum += k[i + r];
  }
  for (let i = 0; i < k.length; i++) k[i] /= sum;
  const tmp = new Float32Array(w * h);
  for (let y = 0; y < h; y++) {
    const row = y * w;
    for (let x = 0; x < w; x++) {
      let acc = 0;
      for (let j = -r; j <= r; j++) acc += src[row + clamp(x + j, 0, w - 1)] * k[j + r];
      tmp[row + x] = acc;
    }
  }
  const out = new Uint8ClampedArray(w * h);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      let acc = 0;
      for (let j = -r; j <= r; j++) acc += tmp[clamp(y + j, 0, h - 1) * w + x] * k[j + r];
      out[y * w + x] = acc;
    }
  }
  return out;
}

/* ───────────────────────── 05 thresholding ───────────────────────── */
export function histogram256(g: Uint8ClampedArray): number[] {
  const h = new Array<number>(256).fill(0);
  for (let i = 0; i < g.length; i++) h[g[i]]++;
  return h;
}

export function otsuFromHist(hist: number[]): number {
  let total = 0;
  let sum = 0;
  for (let i = 0; i < 256; i++) {
    total += hist[i];
    sum += i * hist[i];
  }
  let sumB = 0;
  let wB = 0;
  let best = -1;
  let t = 127;
  for (let i = 0; i < 256; i++) {
    wB += hist[i];
    if (!wB) continue;
    const wF = total - wB;
    if (!wF) break;
    sumB += i * hist[i];
    const mB = sumB / wB;
    const mF = (sum - sumB) / wF;
    const between = wB * wF * (mB - mF) * (mB - mF);
    if (between > best) {
      best = between;
      t = i;
    }
  }
  return t;
}

/* ───────────────────────── 06 morphology ───────────────────────── */
function boxMorph(mask: Uint8Array, w: number, h: number, r: number, mode: 'erode' | 'dilate'): Uint8Array {
  const tmp = new Uint8Array(w * h);
  const out = new Uint8Array(w * h);
  const pre = new Int32Array(Math.max(w, h) + 1);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) pre[x + 1] = pre[x] + mask[y * w + x];
    for (let x = 0; x < w; x++) {
      const lo = Math.max(0, x - r);
      const hi = Math.min(w - 1, x + r);
      const s = pre[hi + 1] - pre[lo];
      tmp[y * w + x] = mode === 'erode' ? (s === hi - lo + 1 ? 1 : 0) : s > 0 ? 1 : 0;
    }
  }
  for (let x = 0; x < w; x++) {
    for (let y = 0; y < h; y++) pre[y + 1] = pre[y] + tmp[y * w + x];
    for (let y = 0; y < h; y++) {
      const lo = Math.max(0, y - r);
      const hi = Math.min(h - 1, y + r);
      const s = pre[hi + 1] - pre[lo];
      out[y * w + x] = mode === 'erode' ? (s === hi - lo + 1 ? 1 : 0) : s > 0 ? 1 : 0;
    }
  }
  return out;
}

export function openMask(mask: Uint8Array, w: number, h: number, r: number): Uint8Array {
  if (r <= 0) return Uint8Array.from(mask);
  return boxMorph(boxMorph(mask, w, h, r, 'erode'), w, h, r, 'dilate');
}

export function fillHoles(mask: Uint8Array, w: number, h: number): { out: Uint8Array; filled: number } {
  const n = w * h;
  const reach = new Uint8Array(n);
  const stack: number[] = [];
  const push = (i: number) => {
    if (!mask[i] && !reach[i]) {
      reach[i] = 1;
      stack.push(i);
    }
  };
  for (let x = 0; x < w; x++) {
    push(x);
    push((h - 1) * w + x);
  }
  for (let y = 0; y < h; y++) {
    push(y * w);
    push(y * w + w - 1);
  }
  while (stack.length) {
    const i = stack.pop()!;
    const x = i % w;
    const y = (i - x) / w;
    if (x > 0) push(i - 1);
    if (x < w - 1) push(i + 1);
    if (y > 0) push(i - w);
    if (y < h - 1) push(i + w);
  }
  const out = Uint8Array.from(mask);
  let filled = 0;
  for (let i = 0; i < n; i++) {
    if (!mask[i] && !reach[i]) {
      out[i] = 1;
      filled++;
    }
  }
  return { out, filled };
}

/* ───────────────────────── 07 watershed ───────────────────────── */
/** Two-pass chamfer approximation of the Euclidean distance to the nearest background pixel. */
export function distanceTransform(mask: Uint8Array, w: number, h: number): Float32Array {
  const INF = 1e9;
  const d = new Float32Array(w * h);
  for (let i = 0; i < d.length; i++) d[i] = mask[i] ? INF : 0;
  const a = 1;
  const b = 1.41421356;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = y * w + x;
      if (!mask[i]) continue;
      let v = d[i];
      if (x > 0) v = Math.min(v, d[i - 1] + a);
      if (y > 0) {
        v = Math.min(v, d[i - w] + a);
        if (x > 0) v = Math.min(v, d[i - w - 1] + b);
        if (x < w - 1) v = Math.min(v, d[i - w + 1] + b);
      }
      d[i] = v;
    }
  }
  for (let y = h - 1; y >= 0; y--) {
    for (let x = w - 1; x >= 0; x--) {
      const i = y * w + x;
      if (!mask[i]) continue;
      let v = d[i];
      if (x < w - 1) v = Math.min(v, d[i + 1] + a);
      if (y < h - 1) {
        v = Math.min(v, d[i + w] + a);
        if (x < w - 1) v = Math.min(v, d[i + w + 1] + b);
        if (x > 0) v = Math.min(v, d[i + w - 1] + b);
      }
      d[i] = v;
    }
  }
  for (let i = 0; i < d.length; i++) if (d[i] >= INF) d[i] = Math.max(w, h);
  return d;
}

/**
 * Watershed on the distance map by flooding from the highest peaks down.
 * A peak is merged into a taller neighbour when the "saddle" between them is shallower than `hDepth`
 * (peak dynamics), which is what separates touching cells without over-splitting a single oval cell.
 * Returns labels (>0) and watershed lines (-1). hDepth = Infinity ⇒ plain connected components.
 */
export function watershedDynamics(
  mask: Uint8Array,
  dist: Float32Array,
  w: number,
  h: number,
  hDepth: number,
): { labels: Int32Array; count: number } {
  const n = w * h;
  const levels = new Int32Array(n);
  let maxQ = 0;
  let total = 0;
  for (let i = 0; i < n; i++) {
    if (mask[i]) {
      const q = Math.round(dist[i] * 4);
      levels[i] = q;
      if (q > maxQ) maxQ = q;
      total++;
    }
  }
  const counts = new Int32Array(maxQ + 2);
  for (let i = 0; i < n; i++) if (mask[i]) counts[levels[i]]++;
  const start = new Int32Array(maxQ + 2);
  let acc = 0;
  for (let q = maxQ; q >= 0; q--) {
    start[q] = acc;
    acc += counts[q];
  }
  const order = new Int32Array(total);
  for (let i = 0; i < n; i++) if (mask[i]) order[start[levels[i]]++] = i;

  const lab = new Int32Array(n);
  const parent: number[] = [0];
  const peak: number[] = [0];
  const find = (a: number) => {
    while (parent[a] !== a) {
      parent[a] = parent[parent[a]];
      a = parent[a];
    }
    return a;
  };
  const roots = new Int32Array(8);

  for (let k = 0; k < total; k++) {
    const idx = order[k];
    const x = idx % w;
    const y = (idx - x) / w;
    const d = dist[idx];
    let nr = 0;
    for (let dy = -1; dy <= 1; dy++) {
      const yy = y + dy;
      if (yy < 0 || yy >= h) continue;
      for (let dx = -1; dx <= 1; dx++) {
        const xx = x + dx;
        if ((!dx && !dy) || xx < 0 || xx >= w) continue;
        const l = lab[yy * w + xx];
        if (l > 0) {
          const r = find(l);
          let seen = false;
          for (let j = 0; j < nr; j++) {
            if (roots[j] === r) {
              seen = true;
              break;
            }
          }
          if (!seen) roots[nr++] = r;
        }
      }
    }
    if (nr === 0) {
      const id = parent.length;
      parent.push(id);
      peak.push(d);
      lab[idx] = id;
    } else if (nr === 1) {
      lab[idx] = roots[0];
    } else {
      let a = roots[0];
      for (let j = 1; j < nr; j++) if (peak[roots[j]] > peak[a]) a = roots[j];
      let separate = false;
      for (let j = 0; j < nr; j++) {
        const b = roots[j];
        if (b === a) continue;
        if (peak[b] - d < hDepth) {
          parent[b] = a;
          if (peak[b] > peak[a]) peak[a] = peak[b];
        } else separate = true;
      }
      lab[idx] = separate ? -1 : a;
    }
  }

  const remap = new Int32Array(parent.length);
  let count = 0;
  for (let i = 0; i < n; i++) {
    const l = lab[i];
    if (l > 0) {
      const r = find(l);
      if (!remap[r]) remap[r] = ++count;
      lab[i] = remap[r];
    }
  }
  return { labels: lab, count };
}

/** Give each watershed-line pixel to its most common neighbouring region (so areas are not under-counted). */
export function fillLines(lines: Int32Array, w: number, h: number): Int32Array {
  const out = Int32Array.from(lines);
  for (let i = 0; i < lines.length; i++) {
    if (lines[i] !== -1) continue;
    const x = i % w;
    const y = (i - x) / w;
    const tally = new Map<number, number>();
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        const xx = x + dx;
        const yy = y + dy;
        if ((!dx && !dy) || xx < 0 || yy < 0 || xx >= w || yy >= h) continue;
        const l = lines[yy * w + xx];
        if (l > 0) tally.set(l, (tally.get(l) ?? 0) + 1);
      }
    }
    let best = 0;
    let bc = 0;
    tally.forEach((c, l) => {
      if (c > bc || (c === bc && l < best)) {
        bc = c;
        best = l;
      }
    });
    out[i] = best;
  }
  return out;
}

export function countComponents(mask: Uint8Array, w: number, h: number): number {
  const seen = new Uint8Array(w * h);
  const stack: number[] = [];
  let c = 0;
  for (let s = 0; s < mask.length; s++) {
    if (!mask[s] || seen[s]) continue;
    c++;
    seen[s] = 1;
    stack.push(s);
    while (stack.length) {
      const i = stack.pop()!;
      const x = i % w;
      const y = (i - x) / w;
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          const xx = x + dx;
          const yy = y + dy;
          if (xx < 0 || yy < 0 || xx >= w || yy >= h) continue;
          const ni = yy * w + xx;
          if (mask[ni] && !seen[ni]) {
            seen[ni] = 1;
            stack.push(ni);
          }
        }
      }
    }
  }
  return c;
}

/* ───────────────────────── 08/09 contours ───────────────────────── */
const DX = [-1, -1, 0, 1, 1, 1, 0, -1];
const DY = [0, -1, -1, -1, 0, 1, 1, 1];

/** Moore-neighbour boundary tracing of one labelled region (clockwise), starting at its top-left pixel. */
export function traceContour(lab: Int32Array, w: number, h: number, id: number, startIdx: number): Pt[] {
  const sx = startIdx % w;
  const sy = (startIdx - sx) / w;
  const inside = (x: number, y: number) => x >= 0 && y >= 0 && x < w && y < h && lab[y * w + x] === id;
  const pts: Pt[] = [[sx, sy]];
  let x = sx;
  let y = sy;
  let bk = 0;
  for (let step = 0; step < 200000; step++) {
    let found = -1;
    for (let k = 1; k <= 8; k++) {
      const idx = (bk + k) % 8;
      if (inside(x + DX[idx], y + DY[idx])) {
        found = idx;
        break;
      }
    }
    if (found < 0) break;
    const prev = (found + 7) % 8;
    const nx = x + DX[found];
    const ny = y + DY[found];
    const ddx = x + DX[prev] - nx;
    const ddy = y + DY[prev] - ny;
    let nbk = 0;
    for (let j = 0; j < 8; j++) {
      if (DX[j] === ddx && DY[j] === ddy) {
        nbk = j;
        break;
      }
    }
    x = nx;
    y = ny;
    bk = nbk;
    if (x === sx && y === sy) break;
    pts.push([x, y]);
  }
  return pts;
}

function rdp(pts: Pt[], eps: number): Pt[] {
  if (pts.length < 4) return pts;
  const keep = new Uint8Array(pts.length);
  keep[0] = 1;
  keep[pts.length - 1] = 1;
  const stack: Array<[number, number]> = [[0, pts.length - 1]];
  while (stack.length) {
    const [a, b] = stack.pop()!;
    const [ax, ay] = pts[a];
    const [bx, by] = pts[b];
    const dx = bx - ax;
    const dy = by - ay;
    const len = Math.hypot(dx, dy) || 1;
    let md = 0;
    let mi = -1;
    for (let i = a + 1; i < b; i++) {
      const d = Math.abs(dy * pts[i][0] - dx * pts[i][1] + bx * ay - by * ax) / len;
      if (d > md) {
        md = d;
        mi = i;
      }
    }
    if (md > eps && mi > 0) {
      keep[mi] = 1;
      stack.push([a, mi], [mi, b]);
    }
  }
  return pts.filter((_, i) => keep[i]);
}

/** Douglas–Peucker for a closed ring (like cv2.approxPolyDP(..., closed=True)). */
export function simplifyClosed(pts: Pt[], eps: number): Pt[] {
  if (pts.length < 6) return pts;
  let m = 0;
  let md = -1;
  for (let i = 1; i < pts.length; i++) {
    const d = Math.hypot(pts[i][0] - pts[0][0], pts[i][1] - pts[0][1]);
    if (d > md) {
      md = d;
      m = i;
    }
  }
  const a = rdp(pts.slice(0, m + 1), eps);
  const b = rdp([...pts.slice(m), pts[0]], eps);
  return a.concat(b.slice(1, -1));
}

/* ───────────────────────── validation (step 02) ───────────────────────── */
export function validateImage(g: GrayImage, meta: PipelineMeta | undefined, gray: Uint8ClampedArray): ValidationCheck[] {
  const out: ValidationCheck[] = [];
  const type = meta?.fileType;
  if (type) {
    const ok = ['image/png', 'image/jpeg', 'image/tiff'].includes(type);
    out.push({ label: 'File format', status: ok ? 'pass' : 'fail', detail: ok ? `${type.replace('image/', '').toUpperCase()} is supported` : `${type} is not supported` });
  } else {
    out.push({ label: 'File format', status: 'pass', detail: 'Decoded successfully by the browser' });
  }
  if (meta?.sizeBytes != null) {
    const mb = meta.sizeBytes / 1024 / 1024;
    out.push({ label: 'File size', status: mb <= 20 ? 'pass' : 'fail', detail: `${mb.toFixed(2)} MB (limit 20 MB)` });
  }
  out.push({ label: 'Image decodes', status: 'pass', detail: `${g.origW}×${g.origH} px` });
  const small = Math.min(g.origW, g.origH) < 64;
  const mp = (g.origW * g.origH) / 1e6;
  out.push({
    label: 'Dimensions',
    status: small ? 'fail' : mp > 12 ? 'warn' : 'pass',
    detail: small ? 'Too small to analyse (< 64 px)' : mp > 12 ? `${mp.toFixed(1)} MP — large, analysis will be slower` : `${mp.toFixed(2)} megapixels`,
  });
  let sum = 0;
  for (let i = 0; i < gray.length; i++) sum += gray[i];
  const mean = sum / gray.length;
  let v = 0;
  for (let i = 0; i < gray.length; i++) v += (gray[i] - mean) ** 2;
  const std = Math.sqrt(v / gray.length);
  out.push({
    label: 'Dynamic range',
    status: std < 4 ? 'fail' : std < 14 ? 'warn' : 'pass',
    detail: std < 4 ? 'Image is almost uniform — nothing to detect' : `intensity spread σ = ${std.toFixed(1)}`,
  });
  if (g.rgba) {
    let colour = 0;
    const n = gray.length;
    for (let i = 0; i < n; i += 11) {
      const r = g.rgba[i * 4];
      const gg = g.rgba[i * 4 + 1];
      const b = g.rgba[i * 4 + 2];
      if (Math.abs(r - gg) > 12 || Math.abs(gg - b) > 12) colour++;
    }
    const isColour = colour / (n / 11) > 0.04;
    out.push({ label: 'Channels', status: 'pass', detail: isColour ? 'RGB colour — will be converted to gray' : 'Already gray-looking — conversion is lossless' });
  }
  return out;
}

/* ───────────────────────── orchestration ───────────────────────── */
export function runPipeline(g: GrayImage, p: AnalysisParameters, meta?: PipelineMeta): PipelineResult {
  const { w, h, scale } = g;
  const n = w * h;
  const params = {
    ...p,
    morphRadius: p.morphRadius ?? 1,
    splitTouching: p.splitTouching ?? true,
    splitSensitivity: p.splitSensitivity ?? 60,
  };
  const stages: PipelineStageSummary[] = [];
  const t0 = now();
  let t = t0;
  const lap = (id: PipelineStageId, stats: Record<string, string | number>) => {
    const t1 = now();
    stages.push({ id, ms: Math.max(0.1, +(t1 - t).toFixed(1)), stats });
    t = t1;
  };

  // 01 input
  lap('input', {
    Dimensions: `${g.origW}×${g.origH}`,
    'Analysed at': `${w}×${h}`,
    Scale: `${(scale * 100).toFixed(0)}%`,
    ...(meta?.sizeBytes != null ? { 'File size': `${(meta.sizeBytes / 1024).toFixed(0)} KB` } : {}),
  });

  // 03 grayscale first (needed for validation stats) — timed separately below
  const tg = now();
  const gray = g.rgba ? toGray(g.rgba, n) : Uint8ClampedArray.from(g.gray);
  const grayMs = now() - tg;

  // 02 validation
  const validation = validateImage(g, meta, gray);
  const passed = validation.filter((v) => v.status === 'pass').length;
  lap('validation', { Checks: `${passed}/${validation.length} passed`, Warnings: validation.filter((v) => v.status === 'warn').length, Failures: validation.filter((v) => v.status === 'fail').length });

  // 03 grayscale
  let gs = 0;
  for (let i = 0; i < n; i++) gs += gray[i];
  const gMean = gs / n;
  stages.push({ id: 'grayscale', ms: Math.max(0.1, +grayMs.toFixed(1)), stats: { 'Mean intensity': gMean.toFixed(1), Formula: '0.299R + 0.587G + 0.114B' } });
  t = now();

  // 04 blur
  const blurred = gaussianBlur(gray, w, h, p.blurSigma);
  const kr = Math.max(1, Math.ceil(p.blurSigma * 3));
  lap('blur', { 'Gaussian σ': p.blurSigma, Kernel: `${2 * kr + 1}×${2 * kr + 1}` });

  // 05 threshold
  const thrInput = p.preset === 'low_contrast' ? stretchContrast(blurred) : blurred;
  const histogram = histogram256(thrInput);
  const autoThreshold = otsuFromHist(histogram);
  const manual = p.thresholdMethod === 'manual' && p.thresholdValue != null;
  const threshold = manual ? clamp(Math.round(p.thresholdValue!), 0, 255) : autoThreshold;
  const bright = p.polarity === 'bright_on_dark';
  const mask = new Uint8Array(n);
  let fg = 0;
  for (let i = 0; i < n; i++) {
    const on = bright ? thrInput[i] > threshold : thrInput[i] <= threshold;
    if (on) {
      mask[i] = 1;
      fg++;
    }
  }
  const fgFraction = fg / n;
  lap('threshold', {
    Method: manual ? 'Manual' : "Otsu's method",
    Threshold: threshold,
    ...(manual ? { 'Otsu would pick': autoThreshold } : {}),
    Foreground: `${(fgFraction * 100).toFixed(1)}%`,
    Polarity: bright ? 'bright on dark' : 'dark on bright',
  });

  // 06 morphology
  const opened = openMask(mask, w, h, params.morphRadius);
  const { out: cleaned, filled } = fillHoles(opened, w, h);
  const removedSpeckle = new Uint8Array(n);
  const filledHoles = new Uint8Array(n);
  let removed = 0;
  for (let i = 0; i < n; i++) {
    if (mask[i] && !opened[i]) {
      removedSpeckle[i] = 1;
      removed++;
    }
    if (cleaned[i] && !opened[i] && !mask[i]) filledHoles[i] = 1;
  }
  lap('morphology', { Operation: params.morphRadius ? `opening (${2 * params.morphRadius + 1}×${2 * params.morphRadius + 1}) + fill holes` : 'fill holes only', 'Speckle removed': `${removed} px`, 'Holes filled': `${filled} px` });

  // 07 watershed
  const componentCount = countComponents(cleaned, w, h);
  const dist = distanceTransform(cleaned, w, h);
  let distMax = 0;
  for (let i = 0; i < n; i++) if (dist[i] > distMax) distMax = dist[i];
  const hDepth = params.splitTouching ? 6 * (1 - params.splitSensitivity / 100) + 0.8 : Infinity;
  const ws = watershedDynamics(cleaned, dist, w, h, hDepth);
  const labels = fillLines(ws.labels, w, h);
  lap('watershed', {
    'Connected blobs': componentCount,
    'Regions after split': ws.count,
    'Touching objects split': Math.max(0, ws.count - componentCount),
    'Peak depth h': params.splitTouching ? hDepth.toFixed(1) : 'off',
  });

  // 08 filtering
  const cnt = new Int32Array(ws.count + 1);
  const sx = new Float64Array(ws.count + 1);
  const sy = new Float64Array(ws.count + 1);
  const first = new Int32Array(ws.count + 1).fill(-1);
  for (let i = 0; i < n; i++) {
    const l = labels[i];
    if (l > 0) {
      const x = i % w;
      cnt[l]++;
      sx[l] += x;
      sy[l] += (i - x) / w;
      if (first[l] < 0) first[l] = i;
    }
  }
  const regions: RegionStat[] = [];
  let rejSmall = 0;
  let rejLarge = 0;
  for (let l = 1; l <= ws.count; l++) {
    if (!cnt[l]) continue;
    const areaPx2 = cnt[l] / (scale * scale);
    const status: RegionStat['status'] = cnt[l] < 6 || areaPx2 < p.minArea ? 'too_small' : areaPx2 > p.maxArea ? 'too_large' : 'kept';
    if (status === 'too_small') rejSmall++;
    if (status === 'too_large') rejLarge++;
    regions.push({ label: l, pixels: cnt[l], areaPx2, cx: sx[l] / cnt[l], cy: sy[l] / cnt[l], status });
  }
  const keptRegions = regions.filter((r) => r.status === 'kept').slice(0, 600);
  lap('filtering', { Kept: keptRegions.length, 'Too small': rejSmall, 'Too large': rejLarge, 'Area range': `${p.minArea}–${p.maxArea} px²` });

  // 09 measurements
  const kept: KeptObject[] = [];
  for (const r of keptRegions) {
    const ring = simplifyClosed(traceContour(labels, w, h, r.label, first[r.label]), 0.75);
    const contour: Contour =
      ring.length >= 3
        ? ring.map(([x, y]) => [(x + 0.5) / scale, (y + 0.5) / scale] as Pt)
        : [
            [(r.cx - 1.5) / scale, (r.cy - 1.5) / scale],
            [(r.cx + 1.5) / scale, (r.cy - 1.5) / scale],
            [(r.cx + 1.5) / scale, (r.cy + 1.5) / scale],
            [(r.cx - 1.5) / scale, (r.cy + 1.5) / scale],
          ];
    kept.push({ label: r.label, contour, areaPx2: r.areaPx2, centroid: { x: (r.cx + 0.5) / scale, y: (r.cy + 0.5) / scale } });
  }
  const meanArea = kept.length ? kept.reduce((s, k) => s + k.areaPx2, 0) / kept.length : 0;
  const meanCirc = kept.length ? kept.reduce((s, k) => s + circularity(k.areaPx2, polygonPerimeter(k.contour)), 0) / kept.length : 0;
  lap('measurements', { Objects: kept.length, 'Mean area': `${meanArea.toFixed(0)} px²`, 'Mean circularity': meanCirc.toFixed(3) });

  return {
    w,
    h,
    scale,
    origW: g.origW,
    origH: g.origH,
    rgba: g.rgba,
    gray,
    blurred,
    thrInput,
    histogram,
    autoThreshold,
    threshold,
    mask,
    cleaned,
    removedSpeckle,
    filledHoles,
    dist,
    distMax,
    lines: ws.labels,
    labels,
    componentCount,
    regionCount: ws.count,
    regions,
    kept,
    validation,
    fgFraction,
    stages,
    totalMs: +(now() - t0).toFixed(1),
    params,
  };
}

export function summarizePipeline(r: PipelineResult): PipelineSummary {
  return {
    totalMs: r.totalMs,
    threshold: r.threshold,
    fgFraction: r.fgFraction,
    analysedWidth: r.w,
    analysedHeight: r.h,
    scale: r.scale,
    components: r.componentCount,
    regions: r.regionCount,
    kept: r.kept.length,
    rejectedSmall: r.regions.filter((x) => x.status === 'too_small').length,
    rejectedLarge: r.regions.filter((x) => x.status === 'too_large').length,
    stages: r.stages,
    validation: r.validation,
  };
}
