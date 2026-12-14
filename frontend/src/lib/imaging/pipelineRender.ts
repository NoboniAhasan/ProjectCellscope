import type { PipelineStageId } from '../../types';
import { labelColor, ramp, VIRIDIS } from '../colors';
import type { PipelineResult } from './pipeline';

export interface RenderedView {
  data: Uint8ClampedArray; // RGBA
  width: number;
  height: number;
}

export interface StageView {
  id: string;
  label: string;
}

export const STAGE_VIEWS: Record<PipelineStageId, StageView[]> = {
  input: [{ id: 'original', label: 'Original' }],
  validation: [{ id: 'original', label: 'Original' }],
  grayscale: [{ id: 'gray', label: 'Grayscale' }],
  blur: [
    { id: 'blurred', label: 'Smoothed' },
    { id: 'removed', label: 'Noise removed ×8' },
  ],
  threshold: [
    { id: 'mask', label: 'Binary mask' },
    { id: 'overlay', label: 'Mask on image' },
  ],
  morphology: [
    { id: 'cleaned', label: 'Cleaned mask' },
    { id: 'changes', label: 'What changed' },
  ],
  watershed: [
    { id: 'regions', label: 'Separated objects' },
    { id: 'distance', label: 'Distance map' },
  ],
  filtering: [{ id: 'filtered', label: 'Kept vs rejected' }],
  measurements: [{ id: 'annotated', label: 'Annotated image' }],
};

function blank(r: PipelineResult): RenderedView {
  return { data: new Uint8ClampedArray(r.w * r.h * 4), width: r.w, height: r.h };
}

function fromGray(r: PipelineResult, g: Uint8ClampedArray): RenderedView {
  const v = blank(r);
  for (let i = 0; i < g.length; i++) {
    v.data[i * 4] = v.data[i * 4 + 1] = v.data[i * 4 + 2] = g[i];
    v.data[i * 4 + 3] = 255;
  }
  return v;
}

function original(r: PipelineResult): RenderedView {
  if (!r.rgba) return fromGray(r, r.gray);
  const v = blank(r);
  v.data.set(r.rgba);
  for (let i = 0; i < r.w * r.h; i++) v.data[i * 4 + 3] = 255;
  return v;
}

function maskView(r: PipelineResult, m: Uint8Array, on: [number, number, number] = [236, 253, 255], off: [number, number, number] = [6, 10, 22]): RenderedView {
  const v = blank(r);
  for (let i = 0; i < m.length; i++) {
    const c = m[i] ? on : off;
    v.data[i * 4] = c[0];
    v.data[i * 4 + 1] = c[1];
    v.data[i * 4 + 2] = c[2];
    v.data[i * 4 + 3] = 255;
  }
  return v;
}

export function renderView(r: PipelineResult, stage: PipelineStageId, view: string): RenderedView {
  const n = r.w * r.h;
  switch (stage) {
    case 'input':
    case 'validation':
    case 'measurements':
      return original(r);
    case 'grayscale':
      return fromGray(r, r.gray);
    case 'blur': {
      if (view === 'removed') {
        const d = new Uint8ClampedArray(n);
        for (let i = 0; i < n; i++) d[i] = Math.abs(r.gray[i] - r.blurred[i]) * 8;
        return fromGray(r, d);
      }
      return fromGray(r, r.blurred);
    }
    case 'threshold': {
      if (view === 'overlay') {
        const v = original(r);
        for (let i = 0; i < n; i++) {
          if (r.mask[i]) {
            v.data[i * 4] = v.data[i * 4] * 0.35 + 34 * 0.65;
            v.data[i * 4 + 1] = v.data[i * 4 + 1] * 0.35 + 211 * 0.65;
            v.data[i * 4 + 2] = v.data[i * 4 + 2] * 0.35 + 238 * 0.65;
          }
        }
        return v;
      }
      return maskView(r, r.mask);
    }
    case 'morphology': {
      if (view === 'changes') {
        const v = maskView(r, r.cleaned, [70, 90, 120]);
        for (let i = 0; i < n; i++) {
          if (r.removedSpeckle[i]) {
            v.data[i * 4] = 255;
            v.data[i * 4 + 1] = 77;
            v.data[i * 4 + 2] = 109;
          } else if (r.filledHoles[i]) {
            v.data[i * 4] = 34;
            v.data[i * 4 + 1] = 211;
            v.data[i * 4 + 2] = 238;
          }
        }
        return v;
      }
      return maskView(r, r.cleaned);
    }
    case 'watershed': {
      const v = blank(r);
      if (view === 'distance') {
        for (let i = 0; i < n; i++) {
          const c = r.cleaned[i] ? ramp(VIRIDIS, r.distMax ? r.dist[i] / r.distMax : 0) : [6, 10, 22];
          v.data[i * 4] = c[0];
          v.data[i * 4 + 1] = c[1];
          v.data[i * 4 + 2] = c[2];
          v.data[i * 4 + 3] = 255;
        }
        return v;
      }
      for (let i = 0; i < n; i++) {
        const l = r.lines[i];
        const c = l > 0 ? labelColor(l) : l === -1 ? [255, 255, 255] : [6, 10, 22];
        v.data[i * 4] = c[0];
        v.data[i * 4 + 1] = c[1];
        v.data[i * 4 + 2] = c[2];
        v.data[i * 4 + 3] = 255;
      }
      return v;
    }
    case 'filtering': {
      const status = new Map(r.regions.map((x) => [x.label, x.status]));
      const v = blank(r);
      for (let i = 0; i < n; i++) {
        const l = r.labels[i];
        let c: number[] = [6, 10, 22];
        if (l > 0) {
          const s = status.get(l);
          c = s === 'kept' ? labelColor(l) : s === 'too_small' ? [251, 191, 36] : [244, 63, 94];
        }
        v.data[i * 4] = c[0];
        v.data[i * 4 + 1] = c[1];
        v.data[i * 4 + 2] = c[2];
        v.data[i * 4 + 3] = 255;
      }
      return v;
    }
  }
}
