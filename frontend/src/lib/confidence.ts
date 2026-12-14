import type { CellMeasurement } from '../types';
import { median } from './geometry';

export type Flag = 'possible_merge' | 'possible_debris' | 'edge_cut' | 'irregular' | 'elongated';
export type Level = 'good' | 'review' | 'suspect';

export interface ObjectQuality {
  id: number;
  score: number; // 0–100
  level: Level;
  flags: Flag[];
  aspect: number;
}

export const FLAG_INFO: Record<Flag, { label: string; hint: string }> = {
  possible_merge: { label: 'Possible merge', hint: 'Much larger and less round than its neighbours — may be two touching cells counted as one.' },
  possible_debris: { label: 'Possible debris', hint: 'Far smaller than the typical object — may be dust or a fragment.' },
  edge_cut: { label: 'Cut by image edge', hint: 'Touches the image border, so its measurements are truncated.' },
  irregular: { label: 'Irregular outline', hint: 'Much less circular than the population — check the boundary.' },
  elongated: { label: 'Elongated', hint: 'Unusually stretched shape. Fine for some cell types, suspicious for others.' },
};

const mad = (v: number[], m: number) => median(v.map((x) => Math.abs(x - m)));

export interface PopulationStats {
  medianArea: number;
  madArea: number;
  medianCirc: number;
}

export function populationStats(ms: CellMeasurement[]): PopulationStats {
  const areas = ms.map((m) => m.area);
  const circs = ms.map((m) => m.circularity);
  const medianArea = median(areas);
  return { medianArea, madArea: mad(areas, medianArea), medianCirc: median(circs) };
}

/** Heuristic per-object confidence (0–100) with human-readable flags — a transparent, explainable "segmentation doctor". */
export function assessObjects(ms: CellMeasurement[], imgW: number, imgH: number): Map<number, ObjectQuality> {
  const out = new Map<number, ObjectQuality>();
  if (!ms.length) return out;
  const st = populationStats(ms);
  const enough = ms.length >= 6;
  const sdArea = Math.max(1.4826 * st.madArea, st.medianArea * 0.18, 1);

  for (const m of ms) {
    const flags: Flag[] = [];
    let penalty = 0;
    const zArea = (m.area - st.medianArea) / sdArea;
    const aspect = Math.max(m.bbox.width, m.bbox.height) / Math.max(1, Math.min(m.bbox.width, m.bbox.height));

    if (enough && zArea > 2.5 && m.circularity < st.medianCirc - 0.04) {
      flags.push('possible_merge');
      penalty += Math.min(50, 24 + (zArea - 2.5) * 9);
    }
    if (enough && m.area < st.medianArea * 0.3) {
      flags.push('possible_debris');
      penalty += 38;
    }
    const pad = 2;
    if (m.bbox.x <= pad || m.bbox.y <= pad || m.bbox.x + m.bbox.width >= imgW - pad || m.bbox.y + m.bbox.height >= imgH - pad) {
      flags.push('edge_cut');
      penalty += 16;
    }
    if (m.circularity < Math.max(0.5, st.medianCirc - 0.22)) {
      flags.push('irregular');
      penalty += 26;
    }
    if (aspect > 2.4) {
      flags.push('elongated');
      penalty += 10;
    }
    const score = Math.round(Math.max(0, Math.min(100, 100 - penalty)));
    let level: Level = score >= 80 ? 'good' : score >= 55 ? 'review' : 'suspect';
    if (flags.length && level === 'good') level = 'review';
    out.set(m.id, { id: m.id, score, level, flags, aspect });
  }
  return out;
}

export function healthSummary(q: Map<number, ObjectQuality>) {
  const all = [...q.values()];
  const count = (l: Level) => all.filter((x) => x.level === l).length;
  const score = all.length ? Math.round(all.reduce((s, x) => s + x.score, 0) / all.length) : 0;
  return { score, good: count('good'), review: count('review'), suspect: count('suspect'), total: all.length };
}

/** Percentile rank (0–100) of v within values. */
export function percentileRank(values: number[], v: number): number {
  if (!values.length) return 0;
  const below = values.filter((x) => x < v).length;
  const equal = values.filter((x) => x === v).length;
  return Math.round(((below + equal / 2) / values.length) * 100);
}
