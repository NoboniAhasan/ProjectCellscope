import { DEMO_REVIEWER_EMAIL } from '../demoAccounts';
import type {
  AnalysisRun,
  CellMeasurement,
  Experiment,
  ExperimentCollaborator,
  ExperimentFile,
  QualityWarning,
  ReviewAnnotation,
  ReviewAssignment,
  ReviewComment,
  User,
} from '../../types';
import { idbClear, idbDel, idbGet, idbSet } from './idb';

export interface DbUser extends User {
  password: string;
}
export type DbExperiment = Omit<Experiment, 'files' | 'latestRunId' | 'reviewStatus'>;

export interface Db {
  seq: Record<string, number>;
  users: DbUser[];
  experiments: DbExperiment[];
  files: ExperimentFile[];
  runs: AnalysisRun[];
  measurements: Record<number, CellMeasurement[]>;
  quality: Record<number, QualityWarning[]>;
  reviews: ReviewAssignment[];
  comments: ReviewComment[];
  annotations: ReviewAnnotation[];
  collaborators?: ExperimentCollaborator[];
}

export const DEMO_RESEARCHER = { email: 'demo.researcher@cellscope.dev', password: 'demo1234' };
export const DEMO_REVIEWER = { email: DEMO_REVIEWER_EMAIL, password: 'demo1234' };

let db: Db | null = null;
const urls = new Map<number, string>();

function seed(): Db {
  const now = new Date().toISOString();
  return {
    seq: { user: 2 },
    users: [
      { id: 1, name: 'Dr. Demo Researcher', email: DEMO_RESEARCHER.email, password: DEMO_RESEARCHER.password, role: 'researcher', createdAt: now },
      { id: 2, name: 'Prof. Demo Reviewer', email: DEMO_REVIEWER.email, password: DEMO_REVIEWER.password, role: 'reviewer', createdAt: now },
    ],
    experiments: [],
    files: [],
    runs: [],
    measurements: {},
    quality: {},
    reviews: [],
    comments: [],
    annotations: [],
    collaborators: [],
  };
}

export async function initDb(): Promise<void> {
  if (db) return;
  try {
    const saved = await idbGet<Db>('db');
    db = saved ?? seed();
    for (const f of db.files) {
      const blob = await idbGet<Blob>(`img:${f.id}`);
      if (blob) urls.set(f.id, URL.createObjectURL(blob));
    }
  } catch {
    db = seed(); // IndexedDB unavailable (private mode) → in-memory only
  }
}

export function getDb(): Db {
  if (!db) throw new Error('Mock database not initialised.');
  return db;
}

export function nextId(kind: string): number {
  const d = getDb();
  d.seq[kind] = (d.seq[kind] ?? 0) + 1;
  return d.seq[kind];
}

let pending = false;
export function persist() {
  if (pending) return;
  pending = true;
  setTimeout(async () => {
    pending = false;
    try {
      await idbSet('db', getDb());
    } catch {
      /* ignore */
    }
  }, 60);
}

export async function saveImageBlob(fileId: number, blob: Blob) {
  urls.set(fileId, URL.createObjectURL(blob));
  try {
    await idbSet(`img:${fileId}`, blob);
  } catch {
    /* ignore */
  }
}

export const fileUrl = (fileId: number) => urls.get(fileId) ?? '';

export async function deleteImage(fileId: number) {
  const u = urls.get(fileId);
  if (u) URL.revokeObjectURL(u);
  urls.delete(fileId);
  try {
    await idbDel(`img:${fileId}`);
  } catch {
    /* ignore */
  }
}

export async function resetDb() {
  urls.forEach((u) => URL.revokeObjectURL(u));
  urls.clear();
  db = seed();
  try {
    await idbClear();
    await idbSet('db', db);
  } catch {
    /* ignore */
  }
}
