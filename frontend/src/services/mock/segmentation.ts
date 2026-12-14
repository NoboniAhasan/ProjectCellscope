import type { AnalysisParameters, Contour, QualityReport, QualityWarning } from '../../types';
import { computeQualityReport, loadGray, type GrayImage } from '../../lib/imaging/imageStats';
import { runPipeline, type PipelineMeta, type PipelineResult } from '../../lib/imaging/pipeline';

export interface SegResult {
  contours: Contour[];
  /** pixel-count areas at original resolution (A = number of pixels inside the object) */
  pixelAreas: number[];
  centroids: Array<{ x: number; y: number }>;
  fgFraction: number;
  rawComponents: number;
  tinyRejected: number;
  largeRejected: number;
  pipeline: PipelineResult;
}

/** Runs the full 9-step pipeline on a gray image and returns the objects + every intermediate stage. */
export function segmentGray(g: GrayImage, p: AnalysisParameters, meta?: PipelineMeta): SegResult {
  const r = runPipeline(g, p, meta);
  return {
    contours: r.kept.map((k) => k.contour),
    pixelAreas: r.kept.map((k) => k.areaPx2),
    centroids: r.kept.map((k) => k.centroid),
    fgFraction: r.fgFraction,
    rawComponents: r.regionCount,
    tinyRejected: r.regions.filter((x) => x.status === 'too_small').length,
    largeRejected: r.regions.filter((x) => x.status === 'too_large').length,
    pipeline: r,
  };
}

export async function segment(url: string, p: AnalysisParameters, meta?: PipelineMeta): Promise<SegResult> {
  const g = await loadGray(url, 640);
  return segmentGray(g, p, meta);
}

export async function qualityReport(url: string, width: number, height: number): Promise<QualityReport> {
  const g = await loadGray(url, 400);
  return computeQualityReport(g.gray, g.w, g.h, width, height);
}

export async function assessImage(url: string, width: number, height: number): Promise<QualityWarning[]> {
  return (await qualityReport(url, width, height)).warnings;
}

export function postRunWarnings(seg: Pick<SegResult, 'fgFraction' | 'tinyRejected'>, kept: number): QualityWarning[] {
  const out: QualityWarning[] = [];
  if (kept === 0) {
    out.push({
      code: 'NO_OBJECTS',
      severity: 'warning',
      message: 'No candidate objects were detected with these settings.',
      suggestion: 'Switch the polarity, try another preset, or widen the min/max area range.',
    });
  }
  if (seg.tinyRejected > 40 && seg.tinyRejected > kept * 2) {
    out.push({
      code: 'TOO_MANY_TINY_OBJECTS',
      severity: 'warning',
      message: 'Many tiny objects were ignored — the image may contain noise or debris.',
      suggestion: 'Increase the blur or the minimum area, or review the image quality.',
    });
  }
  if (seg.fgFraction > 0.55) {
    out.push({
      code: 'POSSIBLE_INCOMPLETE_SEGMENTATION',
      severity: 'warning',
      message: 'A large part of the image was treated as foreground, so objects may be merged.',
      suggestion: 'Check the foreground polarity — it may be set the wrong way round.',
    });
  }
  return out;
}
