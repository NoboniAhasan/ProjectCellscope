import type { CellMeasurement } from '../types';
import type { ObjectQuality } from './confidence';
import { ramp, rgbHex, TRAFFIC, VIRIDIS } from './colors';

export type ColorMode = 'default' | 'confidence' | 'area' | 'circularity';

export const COLOR_MODES: Array<{ value: ColorMode; label: string }> = [
  { value: 'default', label: 'Standard' },
  { value: 'confidence', label: 'Confidence' },
  { value: 'area', label: 'Area' },
  { value: 'circularity', label: 'Circularity' },
];

export interface ColorScale {
  fn: (o: CellMeasurement) => string | undefined;
  legend?: { from: string; to: string; gradient: string };
}

const grad = (stops: number[][]) => `linear-gradient(90deg, ${stops.map((s) => `rgb(${s[0]},${s[1]},${s[2]})`).join(',')})`;

export function buildColorScale(mode: ColorMode, objects: CellMeasurement[], quality: Map<number, ObjectQuality>): ColorScale {
  if (mode === 'default' || !objects.length) return { fn: () => undefined };
  if (mode === 'confidence') {
    return {
      fn: (o) => rgbHex(ramp(TRAFFIC, (quality.get(o.id)?.score ?? 100) / 100)),
      legend: { from: 'Suspect', to: 'Confident', gradient: grad(TRAFFIC) },
    };
  }
  const vals = objects.map((o) => (mode === 'area' ? o.area : o.circularity)).sort((a, b) => a - b);
  const lo = vals[Math.floor(vals.length * 0.05)];
  const hi = vals[Math.min(vals.length - 1, Math.floor(vals.length * 0.95))];
  const span = hi - lo || 1;
  return {
    fn: (o) => rgbHex(ramp(VIRIDIS, ((mode === 'area' ? o.area : o.circularity) - lo) / span)),
    legend: {
      from: mode === 'area' ? `${Math.round(lo)} px²` : lo.toFixed(2),
      to: mode === 'area' ? `${Math.round(hi)} px²` : hi.toFixed(2),
      gradient: grad(VIRIDIS),
    },
  };
}
