import type { CellMeasurement, Contour, ImageQuantitativeAnalytics } from '../types';

export type Pt = [number, number];

/** Shoelace formula (absolute area, px²). */
export function polygonArea(c: Contour): number {
  let s = 0;
  for (let i = 0; i < c.length; i++) {
    const [x1, y1] = c[i];
    const [x2, y2] = c[(i + 1) % c.length];
    s += x1 * y2 - x2 * y1;
  }
  return Math.abs(s) / 2;
}

export function polygonPerimeter(c: Contour): number {
  let p = 0;
  for (let i = 0; i < c.length; i++) {
    const [x1, y1] = c[i];
    const [x2, y2] = c[(i + 1) % c.length];
    p += Math.hypot(x2 - x1, y2 - y1);
  }
  return p;
}

/** Circularity = 4πA / P². 1 = perfect circle. */
export function circularity(area: number, perimeter: number): number {
  if (perimeter <= 0) return 0;
  return Math.min(1, (4 * Math.PI * area) / (perimeter * perimeter));
}

export function polygonCentroid(c: Contour): { x: number; y: number } {
  let a = 0;
  let cx = 0;
  let cy = 0;
  for (let i = 0; i < c.length; i++) {
    const [x1, y1] = c[i];
    const [x2, y2] = c[(i + 1) % c.length];
    const f = x1 * y2 - x2 * y1;
    a += f;
    cx += (x1 + x2) * f;
    cy += (y1 + y2) * f;
  }
  if (Math.abs(a) < 1e-9) {
    const n = c.length || 1;
    return { x: c.reduce((s, p) => s + p[0], 0) / n, y: c.reduce((s, p) => s + p[1], 0) / n };
  }
  return { x: cx / (3 * a), y: cy / (3 * a) };
}

export function polygonBBox(c: Contour) {
  const xs = c.map((p) => p[0]);
  const ys = c.map((p) => p[1]);
  const x = Math.min(...xs);
  const y = Math.min(...ys);
  return { x, y, width: Math.max(...xs) - x, height: Math.max(...ys) - y };
}

export function ellipseContour(cx: number, cy: number, rx: number, ry: number, n = 36): Contour {
  return Array.from({ length: n }, (_, i) => {
    const t = (i / n) * Math.PI * 2;
    return [cx + rx * Math.cos(t), cy + ry * Math.sin(t)] as Pt;
  });
}

export function measureContour(
  id: number,
  runId: number,
  contour: Contour,
  source: CellMeasurement['source'],
  /** automated objects use the pixel count (A = pixels inside the object) and the pixel centroid */
  overrides?: { area?: number; centroid?: { x: number; y: number } },
): CellMeasurement {
  const area = overrides?.area ?? polygonArea(contour);
  const perimeter = polygonPerimeter(contour);
  return {
    id,
    runId,
    area,
    perimeter,
    circularity: circularity(area, perimeter),
    centroid: overrides?.centroid ?? polygonCentroid(contour),
    bbox: polygonBBox(contour),
    contour,
    source,
  };
}

export function mean(v: number[]): number {
  return v.length ? v.reduce((s, x) => s + x, 0) / v.length : 0;
}

export function median(v: number[]): number {
  if (!v.length) return 0;
  const s = [...v].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
}

export function summarize(ms: CellMeasurement[]) {
  return {
    count: ms.length,
    meanArea: mean(ms.map((m) => m.area)),
    medianArea: median(ms.map((m) => m.area)),
    meanPerimeter: mean(ms.map((m) => m.perimeter)),
    meanCircularity: mean(ms.map((m) => m.circularity)),
  };
}

export interface HistBin {
  label: string;
  from: number;
  to: number;
  count: number;
}

export function histogram(values: number[], bins = 14): HistBin[] {
  if (!values.length) return [];
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = max - min || 1;
  const w = span / bins;
  const out: HistBin[] = Array.from({ length: bins }, (_, i) => ({
    from: min + i * w,
    to: min + (i + 1) * w,
    count: 0,
    label: String(Math.round(min + i * w + w / 2)),
  }));
  for (const v of values) {
    const idx = Math.min(bins - 1, Math.floor((v - min) / w));
    out[idx].count += 1;
  }
  return out;
}

export function computeQuantitativeAnalytics(
  ms: CellMeasurement[],
  width: number,
  height: number,
): ImageQuantitativeAnalytics {
  const totalPx = Math.max(1, width * height);
  const areas = ms.map((m) => m.area);
  const circs = ms.map((m) => m.circularity);
  const meanArea = mean(areas);
  const variance = areas.length > 1 ? areas.reduce((s, a) => s + (a - meanArea) ** 2, 0) / areas.length : 0;
  return {
    objectCount: ms.length,
    densityPer100kPx: Number(((ms.length / totalPx) * 100_000).toFixed(2)),
    coveragePercent: Number(((areas.reduce((s, a) => s + a, 0) / totalPx) * 100).toFixed(2)),
    areaStats: {
      min: areas.length ? Number(Math.min(...areas).toFixed(1)) : 0,
      max: areas.length ? Number(Math.max(...areas).toFixed(1)) : 0,
      median: Number(median(areas).toFixed(1)),
      mean: Number(meanArea.toFixed(1)),
      stdDev: Number(Math.sqrt(variance).toFixed(1)),
    },
    circularityStats: {
      min: circs.length ? Number(Math.min(...circs).toFixed(3)) : 0,
      max: circs.length ? Number(Math.max(...circs).toFixed(3)) : 0,
      median: Number(median(circs).toFixed(3)),
      mean: Number(mean(circs).toFixed(3)),
    },
    shapeBreakdown: {
      round: circs.filter((c) => c >= 0.8).length,
      oval: circs.filter((c) => c >= 0.55 && c < 0.8).length,
      irregular: circs.filter((c) => c < 0.55).length,
    },
    imageQualityScore: 0,
    imageMetrics: [],
  };
}
