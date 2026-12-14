import { ellipseContour } from '../../lib/geometry';
import { defaultParameters } from '../../lib/presets';
import type { PresetId } from '../../types';
import { DEMO_REVIEWER, fileUrl, getDb, nextId, persist, saveImageBlob, type DbUser } from './db';
import { createCorrectedRun, executeAnalysis } from './runs';

import { generateSampleImage, SAMPLE_H, SAMPLE_W, type SampleKind } from '../../lib/imaging/sampleImage';

const SPECS: Array<{ title: string; description: string; ref: string; kind: SampleKind; preset: PresetId; seed: number }> = [
  {
    title: 'HeLa nuclei · DAPI fluorescence',
    description: 'Synthetic fluorescence field with bright nuclei. Great for trying the Fluorescence preset.',
    ref: 'SMP-001',
    kind: 'fluorescence',
    preset: 'fluorescence',
    seed: 11,
  },
  {
    title: 'Tissue section · stained cells',
    description: 'Dark-stained cells on a light background. Uses the Dark-stained preset.',
    ref: 'SMP-002',
    kind: 'stained',
    preset: 'dark_stained',
    seed: 29,
  },
  {
    title: 'Yeast culture · low contrast',
    description: 'Faint cells with noise. Shows quality warnings and the Low contrast preset.',
    ref: 'SMP-003',
    kind: 'lowcontrast',
    preset: 'low_contrast',
    seed: 47,
  },
];

export async function loadSampleData(user: DbUser): Promise<number> {
  const d = getDb();
  let created = 0;
  for (const spec of SPECS) {
    if (d.experiments.some((e) => e.ownerId === user.id && e.title === spec.title)) continue;
    const now = new Date().toISOString();
    const expId = nextId('experiment');
    d.experiments.push({
      id: expId,
      ownerId: user.id,
      title: spec.title,
      description: spec.description,
      sampleReference: spec.ref,
      createdAt: now,
      updatedAt: now,
      isDemo: true,
    });
    const blob = await generateSampleImage(spec.kind, spec.seed);
    const fileId = nextId('file');
    d.files.push({
      id: fileId,
      experimentId: expId,
      filename: `${spec.ref.toLowerCase()}.png`,
      fileType: 'image/png',
      width: SAMPLE_W,
      height: SAMPLE_H,
      sizeBytes: blob.size,
      originalUrl: '',
      uploadedAt: now,
    });
    await saveImageBlob(fileId, blob);
    void fileUrl(fileId);
    const run = await executeAnalysis(user.id, expId, fileId, defaultParameters(spec.preset));

    if (created === 0) {
      // Showcase versioning + review on the first sample experiment
      const ms = d.measurements[run.id];
      const v2 = createCorrectedRun(user.id, run.id, {
        deleteObjectIds: ms.slice(0, 2).map((m) => m.id),
        addObjects: [{ contour: ellipseContour(150, 120, 22, 18) }],
        adjusted: [],
      });
      const reviewer = d.users.find((u) => u.email === DEMO_REVIEWER.email);
      if (reviewer) {
        const reviewId = nextId('review');
        d.reviews.push({
          id: reviewId,
          experimentId: expId,
          runId: v2.id,
          researcherId: user.id,
          reviewerId: reviewer.id,
          status: 'pending',
          assignedAt: new Date().toISOString(),
        });
        d.comments.push({
          id: nextId('comment'),
          reviewId,
          authorId: user.id,
          authorName: user.name,
          text: 'Could you check the objects near the edges? I corrected two false detections in v2.',
          createdAt: new Date().toISOString(),
        });
      }
    }
    created++;
  }
  persist();
  return created;
}
