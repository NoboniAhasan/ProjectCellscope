// Pure image helpers used by the browser-side demo analysis.
import type { QualityReport, QualityWarning } from '../../types';

export interface GrayImage {
  /** RGBA pixels at analysis scale (optional; used for the 'Input image' stage) */
  rgba?: Uint8ClampedArray;
  gray: Uint8ClampedArray;
  w: number;
  h: number;
  scale: number; // analysed px per original px
  origW: number;
  origH: number;
}

export function loadHtmlImage(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('The image could not be decoded.'));
    img.src = url;
  });
}

export async function loadGray(url: string, maxDim = 640): Promise<GrayImage> {
  const img = await loadHtmlImage(url);
  const origW = img.naturalWidth;
  const origH = img.naturalHeight;
  const scale = Math.min(1, maxDim / Math.max(origW, origH));
  const w = Math.max(1, Math.round(origW * scale));
  const h = Math.max(1, Math.round(origH * scale));
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
  ctx.drawImage(img, 0, 0, w, h);
  const data = ctx.getImageData(0, 0, w, h).data;
  const gray = new Uint8ClampedArray(w * h);
  for (let i = 0; i < w * h; i++) {
    gray[i] = 0.299 * data[i * 4] + 0.587 * data[i * 4 + 1] + 0.114 * data[i * 4 + 2];
  }
  return { rgba: new Uint8ClampedArray(data), gray, w, h, scale: w / origW, origW, origH };
}

export function boxBlur(src: Uint8ClampedArray, w: number, h: number, passes: number): Uint8ClampedArray {
  let a = new Float32Array(src);
  let b = new Float32Array(src.length);
  for (let p = 0; p < passes; p++) {
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        let s = 0;
        let n = 0;
        for (let dy = -1; dy <= 1; dy++) {
          const yy = y + dy;
          if (yy < 0 || yy >= h) continue;
          for (let dx = -1; dx <= 1; dx++) {
            const xx = x + dx;
            if (xx < 0 || xx >= w) continue;
            s += a[yy * w + xx];
            n++;
          }
        }
        b[y * w + x] = s / n;
      }
    }
    [a, b] = [b, a];
  }
  return Uint8ClampedArray.from(a);
}

export function otsu(gray: Uint8ClampedArray): number {
  const hist = new Array<number>(256).fill(0);
  for (let i = 0; i < gray.length; i++) hist[gray[i]]++;
  const total = gray.length;
  let sum = 0;
  for (let i = 0; i < 256; i++) sum += i * hist[i];
  let sumB = 0;
  let wB = 0;
  let best = 0;
  let threshold = 127;
  for (let t = 0; t < 256; t++) {
    wB += hist[t];
    if (!wB) continue;
    const wF = total - wB;
    if (!wF) break;
    sumB += t * hist[t];
    const mB = sumB / wB;
    const mF = (sum - sumB) / wF;
    const between = wB * wF * (mB - mF) * (mB - mF);
    if (between > best) {
      best = between;
      threshold = t;
    }
  }
  return threshold;
}

export function stretchContrast(gray: Uint8ClampedArray): Uint8ClampedArray {
  const sorted = Uint8ClampedArray.from(gray).sort();
  const lo = sorted[Math.floor(sorted.length * 0.02)];
  const hi = sorted[Math.floor(sorted.length * 0.98)];
  const span = Math.max(1, hi - lo);
  return gray.map((v) => ((v - lo) / span) * 255);
}

export function imageStats(gray: Uint8ClampedArray, w: number, h: number) {
  let sum = 0;
  for (let i = 0; i < gray.length; i++) sum += gray[i];
  const mean = sum / gray.length;
  let varSum = 0;
  for (let i = 0; i < gray.length; i++) varSum += (gray[i] - mean) ** 2;
  const std = Math.sqrt(varSum / gray.length);
  // Laplacian variance as a rough sharpness measure
  let lapSum = 0;
  let lapSq = 0;
  let n = 0;
  for (let y = 1; y < h - 1; y++) {
    for (let x = 1; x < w - 1; x++) {
      const i = y * w + x;
      const l = 4 * gray[i] - gray[i - 1] - gray[i + 1] - gray[i - w] - gray[i + w];
      lapSum += l;
      lapSq += l * l;
      n++;
    }
  }
  const lapVar = n ? lapSq / n - (lapSum / n) ** 2 : 0;
  return { mean, std, lapVar };
}

/** Composite 0–100 quality report from a (down-scaled) gray image. */
export function computeQualityReport(
  gray: Uint8ClampedArray,
  w: number,
  h: number,
  origW: number,
  origH: number,
): QualityReport {
  const s = imageStats(gray, w, h);
  const blurred = boxBlur(gray, w, h, 1);
  const diffs: number[] = [];
  for (let i = 0; i < gray.length; i += 7) diffs.push(Math.abs(gray[i] - blurred[i]));
  diffs.sort((a, b) => a - b);
  const flatNoise = diffs[Math.floor(diffs.length * 0.25)] ?? 0;
  let clipped = 0;
  for (let i = 0; i < gray.length; i++) if (gray[i] >= 250) clipped++;
  const clipFrac = clipped / gray.length;

  const clamp = (v: number) => Math.max(0, Math.min(100, v));
  const contrast = clamp((s.std / 55) * 100);
  const sharpness = clamp((s.lapVar / 260) * 100);
  const noise = clamp((1 - flatNoise / 5) * 100);
  const exposure = clamp((1 - clipFrac * 8) * 100);
  const score = Math.round(contrast * 0.3 + sharpness * 0.3 + noise * 0.2 + exposure * 0.2);

  const warnings: QualityWarning[] = [];
  if (s.std < 22) {
    warnings.push({
      code: 'LOW_CONTRAST',
      severity: 'warning',
      message: 'This image has low contrast, so objects may be missed.',
      suggestion: 'Try the “Low contrast” preset or capture the image with stronger staining or exposure.',
    });
  }
  if (s.lapVar < 25) {
    warnings.push({
      code: 'EXCESSIVE_BLUR',
      severity: 'warning',
      message: 'The image looks blurry; boundaries may be inaccurate.',
      suggestion: 'Re-focus and re-capture if possible, or lower the blur setting.',
    });
  }
  if (origW * origH > 12_000_000) {
    warnings.push({
      code: 'VERY_LARGE_IMAGE',
      severity: 'info',
      message: 'This is a very large image. Analysis may be slow on the real backend.',
      suggestion: 'Consider cropping to the region of interest.',
    });
  }
  return {
    score,
    warnings,
    metrics: [
      { key: 'contrast', label: 'Contrast', value: Math.round(contrast), detail: `σ = ${s.std.toFixed(1)} gray levels` },
      { key: 'sharpness', label: 'Sharpness', value: Math.round(sharpness), detail: `Laplacian variance ${s.lapVar.toFixed(0)}` },
      { key: 'noise', label: 'Low noise', value: Math.round(noise), detail: `flat-area noise ≈ ${flatNoise.toFixed(1)}` },
      { key: 'exposure', label: 'Exposure', value: Math.round(exposure), detail: `${(clipFrac * 100).toFixed(1)}% clipped highlights` },
    ],
  };
}
