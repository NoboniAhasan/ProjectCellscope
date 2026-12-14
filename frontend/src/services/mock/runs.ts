import type { AnalysisParameters, AnalysisRun, CellMeasurement, Contour } from '../../types';
import { measureContour } from '../../lib/geometry';
import { fileUrl, getDb, nextId, persist } from './db';
import { summarizePipeline } from '../../lib/imaging/pipeline';
import { assessImage, postRunWarnings, segment } from './segmentation';

export const ALGORITHM_VERSION = 'browser-demo-0.2';

export const nextVersion = (experimentId: number) =>
  Math.max(0, ...getDb().runs.filter((r) => r.experimentId === experimentId).map((r) => r.version)) + 1;

export function runOut(run: AnalysisRun): AnalysisRun {
  const url = fileUrl(run.fileId);
  return { ...run, annotatedImageUrl: url, maskUrl: url };
}

function touch(experimentId: number) {
  const e = getDb().experiments.find((x) => x.id === experimentId);
  if (e) e.updatedAt = new Date().toISOString();
}

export async function executeAnalysis(
  userId: number,
  experimentId: number,
  fileId: number,
  parameters: AnalysisParameters,
): Promise<AnalysisRun> {
  const d = getDb();
  const file = d.files.find((f) => f.id === fileId && f.experimentId === experimentId);
  if (!file) throw new Error('Image not found.');
  const url = fileUrl(fileId);
  const pre = await assessImage(url, file.width, file.height);
  const seg = await segment(url, parameters, { filename: file.filename, fileType: file.fileType, sizeBytes: file.sizeBytes });
  const runId = nextId('run');
  const ms = seg.contours.map((c, i) =>
    measureContour(i + 1, runId, c, 'automated', { area: seg.pixelAreas[i], centroid: seg.centroids[i] }),
  );
  const run: AnalysisRun = {
    id: runId,
    experimentId,
    fileId,
    version: nextVersion(experimentId),
    kind: 'automated',
    status: 'completed',
    parameters,
    algorithmVersion: ALGORITHM_VERSION,
    objectCount: ms.length,
    annotatedImageUrl: url,
    maskUrl: url,
    createdAt: new Date().toISOString(),
    createdBy: userId,
    isDemo: true,
    pipeline: summarizePipeline(seg.pipeline),
  };
  d.runs.push(run);
  d.measurements[runId] = ms;
  d.quality[runId] = [...pre, ...postRunWarnings(seg, ms.length)];
  touch(experimentId);
  persist();
  return run;
}

export function createCorrectedRun(
  userId: number,
  parentRunId: number,
  input: {
    deleteObjectIds: number[];
    addObjects: Array<{ contour: Contour }>;
    adjusted: Array<{ objectId: number; contour: Contour }>;
    changeNote?: string;
  },
): AnalysisRun {
  const d = getDb();
  const parent = d.runs.find((r) => r.id === parentRunId);
  if (!parent) throw new Error('Parent run not found.');
  const base = d.measurements[parentRunId] ?? [];
  const runId = nextId('run');
  const del = new Set(input.deleteObjectIds);
  const adj = new Map(input.adjusted.map((a) => [a.objectId, a.contour]));
  const kept: CellMeasurement[] = base
    .filter((m) => !del.has(m.id))
    .map((m) =>
      adj.has(m.id) ? measureContour(m.id, runId, adj.get(m.id)!, 'adjusted') : { ...m, runId },
    );
  const maxId = Math.max(0, ...base.map((m) => m.id));
  const added = input.addObjects.map((o, i) => measureContour(maxId + 1 + i, runId, o.contour, 'added'));
  const all = [...kept, ...added];
  const parts: string[] = [];
  if (del.size) parts.push(`deleted ${del.size}`);
  if (added.length) parts.push(`added ${added.length}`);
  if (adj.size) parts.push(`adjusted ${adj.size}`);
  const auto = parts.length ? `Manual correction: ${parts.join(', ')} object${del.size + added.length + adj.size === 1 ? '' : 's'}.` : 'Saved without changes.';
  const run: AnalysisRun = {
    ...parent,
    id: runId,
    version: nextVersion(parent.experimentId),
    parentRunId,
    kind: 'corrected',
    objectCount: all.length,
    createdAt: new Date().toISOString(),
    createdBy: userId,
    changeNote: input.changeNote?.trim() || auto,
  };
  d.runs.push(run);
  d.measurements[runId] = all;
  const q = (d.quality[parentRunId] ?? []).filter((w) => w.code !== 'NO_OBJECTS');
  d.quality[runId] = all.length === 0
    ? [...q, { code: 'NO_OBJECTS', severity: 'warning', message: 'No objects remain in this version.', suggestion: 'Add objects manually or go back to an earlier version.' }]
    : q;
  touch(parent.experimentId);
  persist();
  return run;
}
