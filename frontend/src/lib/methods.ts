import type { AnalysisRun, PipelineSummary } from '../types';
import { POLARITY_LABEL, PRESETS } from './presets';

/** Plain-language methods paragraph for a manuscript, generated from the exact parameters used. */
export function methodsParagraph(run: AnalysisRun, count: number, pipe?: PipelineSummary): string {
  if (run.outlineProcessing) {
    return `The vision model estimated candidate-cell boundaries in the uploaded field. CellScope mapped those polygons to original-image pixels and calculated area, perimeter, circularity, centroid and bounding box for each candidate. This version contains ${count} candidate cells.${run.kind === 'corrected' ? ' It includes manual corrections.' : ''} Inspect the outlines before using these estimates.`;
  }
  const p = run.parameters;
  const thr =
    p.thresholdMethod === 'manual'
      ? `a manual threshold of ${p.thresholdValue}`
      : `Otsu’s automatic threshold${pipe ? ` (t = ${pipe.threshold})` : ''}`;
  const morph = (p.morphRadius ?? 1) > 0 ? `a ${2 * (p.morphRadius ?? 1) + 1}×${2 * (p.morphRadius ?? 1) + 1} morphological opening followed by hole filling` : 'hole filling';
  const split = p.splitTouching === false ? 'Touching objects were not separated.' : 'Touching objects were separated with a distance-transform watershed.';
  const scale = pipe && pipe.scale < 1 ? ` Images were analysed at ${(pipe.scale * 100).toFixed(0)}% scale and areas are reported at original resolution.` : '';
  const kind = run.kind === 'corrected' ? ` The automated result was then manually corrected (${run.changeNote ?? 'objects added/removed'}).` : '';
  return (
    `Images were converted to grayscale and smoothed with a Gaussian filter (σ = ${p.blurSigma}). ` +
    `Foreground (${POLARITY_LABEL[p.polarity].toLowerCase()}) was separated using ${thr} with the “${PRESETS[p.preset].name}” preset, ` +
    `then cleaned with ${morph}. ${split} ` +
    `Objects with an area outside ${p.minArea}–${p.maxArea} px² were discarded, leaving ${count} candidate cells. ` +
    `Area (pixel count), perimeter, circularity (4πA/P²) and centroid were measured for each object in pixel units (uncalibrated).${scale}${kind} ` +
    `Analysis was performed with CellScope (${run.algorithmVersion}); detections are candidates and should be visually verified.`
  );
}

export function provenanceJson(run: AnalysisRun, imageHash?: string, filename?: string) {
  return {
    tool: 'CellScope',
    algorithmVersion: run.algorithmVersion,
    runId: run.id,
    version: run.version,
    kind: run.kind,
    parentRunId: run.parentRunId ?? null,
    createdAt: run.createdAt,
    image: { filename: filename ?? null, sha256: imageHash ?? null },
    parameters: run.outlineProcessing ? undefined : run.parameters,
    outlineProcessing: run.outlineProcessing,
    pipeline: run.pipeline
      ? { threshold: run.pipeline.threshold, scale: run.pipeline.scale, regions: run.pipeline.regions, kept: run.pipeline.kept, totalMs: run.pipeline.totalMs }
      : null,
    demo: run.isDemo,
  };
}

export async function sha256Hex(buf: ArrayBuffer): Promise<string> {
  const d = await crypto.subtle.digest('SHA-256', buf);
  return [...new Uint8Array(d)].map((b) => b.toString(16).padStart(2, '0')).join('');
}
