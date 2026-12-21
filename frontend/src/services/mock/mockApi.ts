import type {
  ActivityEvent,
  AnalysisRun,
  Experiment,
  ReviewAssignment,
  ReviewAnnotation,
  ReviewComment,
  User,
} from '../../types';
import { buildPdfReport, measurementsToCsv, renderAnnotatedPng } from '../../lib/export';
import { summarize } from '../../lib/geometry';
import { ApiException } from '../errors';
import type { CellScopeApi } from '../api';
import { TOKEN_KEY } from '../token';
import { mockExplain } from './assistant';
import {
  deleteImage,
  fileUrl,
  getDb,
  nextId,
  persist,
  resetDb,
  saveImageBlob,
  type DbExperiment,
  type DbUser,
} from './db';
import { createCorrectedRun, executeAnalysis, runOut } from './runs';
import { loadSampleData } from './sampleData';
import { assessImage, qualityReport } from './segmentation';
import { PRESETS } from '../../lib/presets';
import { loadHtmlImage } from '../../lib/imaging/imageStats';

const delay = (ms = 250 + Math.random() * 400) => new Promise<void>((r) => setTimeout(r, ms));
const now = () => new Date().toISOString();
const MAX_BYTES = 20 * 1024 * 1024;
const ALLOWED = ['image/png', 'image/jpeg', 'image/tiff'];

const pub = (u: DbUser): User => ({ id: u.id, name: u.name, email: u.email, role: u.role, createdAt: u.createdAt });

function authUser(): DbUser {
  const t = localStorage.getItem(TOKEN_KEY);
  const id = t?.startsWith('mock-') ? Number(t.slice(5)) : NaN;
  const u = getDb().users.find((x) => x.id === id);
  if (!u) throw new ApiException(401, 'UNAUTHENTICATED', 'Please sign in to continue.');
  return u;
}

function findExperiment(id: number): DbExperiment {
  const e = getDb().experiments.find((x) => x.id === id);
  if (!e) throw new ApiException(404, 'NOT_FOUND', 'Experiment not found.');
  return e;
}

function isCollab(user: DbUser, expId: number): boolean {
  return user.role === 'researcher' && (getDb().collaborators ?? []).some((c) => c.experimentId === expId && c.userId === user.id);
}

/** Researcher: owner or collaborator. Reviewer: only if assigned. */
function canView(user: DbUser, expId: number): DbExperiment {
  const e = findExperiment(expId);
  const ok =
    user.role === 'researcher'
      ? e.ownerId === user.id || isCollab(user, expId)
      : getDb().reviews.some((r) => r.experimentId === expId && r.reviewerId === user.id);
  if (!ok) throw new ApiException(403, 'FORBIDDEN', 'You do not have access to this experiment.');
  return e;
}

function canEdit(user: DbUser, expId: number): DbExperiment {
  const e = findExperiment(expId);
  if (user.role !== 'researcher' || (e.ownerId !== user.id && !isCollab(user, expId))) {
    throw new ApiException(403, 'FORBIDDEN', 'Only the experiment owner or a collaborator can do this.');
  }
  return e;
}

function findRun(id: number): AnalysisRun {
  const r = getDb().runs.find((x) => x.id === id);
  if (!r) throw new ApiException(404, 'NOT_FOUND', 'Analysis not found.');
  return r;
}

function hydrate(e: DbExperiment): Experiment {
  const d = getDb();
  const runs = d.runs.filter((r) => r.experimentId === e.id);
  const reviews = d.reviews.filter((r) => r.experimentId === e.id);
  return {
    ...e,
    files: d.files
      .filter((f) => f.experimentId === e.id)
      .map((f) => ({ ...f, originalUrl: fileUrl(f.id) })),
    latestRunId: runs.length ? Math.max(...runs.map((r) => r.id)) : undefined,
    reviewStatus: reviews.length ? reviews[reviews.length - 1].status : undefined,
    collaboratorCount: (d.collaborators ?? []).filter((c) => c.experimentId === e.id).length,
  };
}

function assignmentOut(a: ReviewAssignment): ReviewAssignment {
  const d = getDb();
  const reviewer = d.users.find((u) => u.id === a.reviewerId);
  const researcher = d.users.find((u) => u.id === a.researcherId);
  return {
    ...a,
    reviewerName: reviewer?.name,
    reviewerEmail: reviewer?.email,
    researcherName: researcher?.name,
    runVersion: d.runs.find((r) => r.id === a.runId)?.version,
    experimentTitle: d.experiments.find((e) => e.id === a.experimentId)?.title,
  };
}

function reviewAccess(user: DbUser, reviewId: number): ReviewAssignment {
  const a = getDb().reviews.find((r) => r.id === reviewId);
  if (!a) throw new ApiException(404, 'NOT_FOUND', 'Review not found.');
  if (a.researcherId !== user.id && a.reviewerId !== user.id && !isCollab(user, a.experimentId)) {
    throw new ApiException(403, 'FORBIDDEN', 'You do not have access to this review.');
  }
  return a;
}

function session(u: DbUser) {
  return { token: `mock-${u.id}`, user: pub(u) };
}

export const mockApi: CellScopeApi = {
  // ---------- auth ----------
  async register({ name, email, password, role }) {
    await delay();
    const d = getDb();
    if (d.users.some((u) => u.email.toLowerCase() === email.toLowerCase())) {
      throw new ApiException(409, 'EMAIL_TAKEN', 'An account with this email already exists.');
    }
    const u: DbUser = { id: nextId('user'), name, email, password, role, createdAt: now() };
    d.users.push(u);
    persist();
    return session(u);
  },
  async login({ email, password }) {
    await delay();
    const u = getDb().users.find((x) => x.email.toLowerCase() === email.toLowerCase());
    if (!u || u.password !== password) {
      throw new ApiException(401, 'INVALID_CREDENTIALS', 'Incorrect email or password.');
    }
    return session(u);
  },
  async me() {
    await delay(120);
    return pub(authUser());
  },

  // ---------- experiments ----------
  async createExperiment(p) {
    await delay();
    const u = authUser();
    if (u.role !== 'researcher') throw new ApiException(403, 'FORBIDDEN', 'Only researchers can create experiments.');
    const e: DbExperiment = {
      id: nextId('experiment'),
      ownerId: u.id,
      title: p.title,
      description: p.description || undefined,
      sampleReference: p.sampleReference || undefined,
      createdAt: now(),
      updatedAt: now(),
      isDemo: true,
    };
    getDb().experiments.push(e);
    persist();
    return hydrate(e);
  },
  async listExperiments(p) {
    await delay();
    const u = authUser();
    const d = getDb();
    let list = d.experiments.filter((e) =>
      u.role === 'researcher'
        ? e.ownerId === u.id || isCollab(u, e.id)
        : d.reviews.some((r) => r.experimentId === e.id && r.reviewerId === u.id),
    );
    const s = p?.search?.trim().toLowerCase();
    if (s) {
      list = list.filter((e) =>
        [e.title, e.description, e.sampleReference].some((x) => x?.toLowerCase().includes(s)),
      );
    }
    return list.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)).map(hydrate);
  },
  async getExperiment(id) {
    await delay(150);
    return hydrate(canView(authUser(), id));
  },
  async updateExperiment(id, p) {
    await delay();
    const e = canEdit(authUser(), id);
    Object.assign(e, p, { updatedAt: now() });
    persist();
    return hydrate(e);
  },
  async deleteExperiment(id) {
    await delay();
    const u = authUser();
    const e = findExperiment(id);
    if (u.role !== 'researcher' || e.ownerId !== u.id) {
      throw new ApiException(403, 'FORBIDDEN', 'Only the experiment owner can delete this experiment.');
    }
    const d = getDb();
    const fileIds = d.files.filter((f) => f.experimentId === id).map((f) => f.id);
    const runIds = d.runs.filter((r) => r.experimentId === id).map((r) => r.id);
    const reviewIds = d.reviews.filter((r) => r.experimentId === id).map((r) => r.id);
    await Promise.all(fileIds.map(deleteImage));
    d.files = d.files.filter((f) => f.experimentId !== id);
    d.runs = d.runs.filter((r) => r.experimentId !== id);
    runIds.forEach((r) => {
      delete d.measurements[r];
      delete d.quality[r];
    });
    d.reviews = d.reviews.filter((r) => r.experimentId !== id);
    d.comments = d.comments.filter((c) => !reviewIds.includes(c.reviewId));
    d.annotations = d.annotations.filter((a) => !reviewIds.includes(a.reviewId));
    d.experiments = d.experiments.filter((e) => e.id !== id);
    persist();
  },
  async uploadImage(experimentId, file) {
    await delay(500);
    canEdit(authUser(), experimentId);
    if (!ALLOWED.includes(file.type)) {
      throw new ApiException(415, 'UNSUPPORTED_TYPE', 'Unsupported file type. Please upload a PNG, JPG or TIFF image.');
    }
    if (file.size > MAX_BYTES) {
      throw new ApiException(413, 'FILE_TOO_LARGE', 'This file is larger than the 20 MB limit.');
    }
    if (file.size === 0) throw new ApiException(400, 'EMPTY_FILE', 'This file is empty.');
    const url = URL.createObjectURL(file);
    let w: number;
    let h: number;
    try {
      const img = await loadHtmlImage(url);
      w = img.naturalWidth;
      h = img.naturalHeight;
    } catch {
      URL.revokeObjectURL(url);
      throw new ApiException(
        422,
        'CORRUPT_IMAGE',
        file.type === 'image/tiff'
          ? 'This browser cannot preview TIFF files yet. Please convert the image to PNG or JPG for now.'
          : 'The image could not be read. It may be corrupted.',
      );
    }
    URL.revokeObjectURL(url);
    const id = nextId('file');
    const rec = {
      id,
      experimentId,
      filename: file.name,
      fileType: file.type,
      width: w,
      height: h,
      sizeBytes: file.size,
      originalUrl: '',
      uploadedAt: now(),
    };
    getDb().files.push(rec);
    await saveImageBlob(id, file);
    const e = findExperiment(experimentId);
    e.updatedAt = now();
    persist();
    return { ...rec, originalUrl: fileUrl(id) };
  },

  readImage: async (url) => (await fetch(url)).blob(),

  // ---------- analysis ----------
  async runAnalysis({ experimentId, fileId, parameters }) {
    const u = authUser();
    canEdit(u, experimentId);
    await delay(900);
    const run = await executeAnalysis(u.id, experimentId, fileId, parameters);
    await delay(900);
    return runOut(run);
  },
  async getAnalysis(id) {
    await delay(150);
    const r = findRun(id);
    canView(authUser(), r.experimentId);
    return runOut(r);
  },
  async listRuns(experimentId) {
    await delay(150);
    canView(authUser(), experimentId);
    return getDb()
      .runs.filter((r) => r.experimentId === experimentId)
      .sort((a, b) => a.version - b.version)
      .map(runOut);
  },
  async getMeasurements(runId) {
    await delay(200);
    const r = findRun(runId);
    canView(authUser(), r.experimentId);
    return getDb().measurements[runId] ?? [];
  },
  async getQuality(runId) {
    await delay(100);
    const r = findRun(runId);
    canView(authUser(), r.experimentId);
    return getDb().quality[runId] ?? [];
  },
  async assessQuality({ experimentId, fileId }) {
    canEdit(authUser(), experimentId);
    const f = getDb().files.find((x) => x.id === fileId && x.experimentId === experimentId);
    if (!f) throw new ApiException(404, 'NOT_FOUND', 'Image not found.');
    await delay(200);
    return assessImage(fileUrl(fileId), f.width, f.height);
  },
  async getQualityReport({ experimentId, fileId }) {
    canEdit(authUser(), experimentId);
    const f = getDb().files.find((x) => x.id === fileId && x.experimentId === experimentId);
    if (!f) throw new ApiException(404, 'NOT_FOUND', 'Image not found.');
    await delay(250);
    return qualityReport(fileUrl(fileId), f.width, f.height);
  },
  async saveCorrection(p) {
    await delay(600);
    const u = authUser();
    const parent = findRun(p.parentRunId);
    canEdit(u, parent.experimentId);
    return runOut(createCorrectedRun(u.id, p.parentRunId, p));
  },
  async compareRuns(runIds) {
    await delay(250);
    const u = authUser();
    const d = getDb();
    return {
      runs: runIds.map((id) => {
        const r = findRun(id);
        canView(u, r.experimentId);
        const s = summarize(d.measurements[id] ?? []);
        const title = d.experiments.find((e) => e.id === r.experimentId)?.title ?? 'Experiment';
        return {
          runId: id,
          label: `${title.length > 22 ? title.slice(0, 21) + '…' : title} · v${r.version}`,
          objectCount: s.count,
          meanArea: s.meanArea,
          meanPerimeter: s.meanPerimeter,
          meanCircularity: s.meanCircularity,
          sizeDistribution: (d.measurements[id] ?? []).map((m) => m.area),
          parameters: r.parameters,
          warnings: d.quality[id] ?? [],
        };
      }),
    };
  },
  async exportCsv(runId) {
    await delay(200);
    const r = findRun(runId);
    canView(authUser(), r.experimentId);
    return new Blob([measurementsToCsv(r, getDb().measurements[runId] ?? [])], { type: 'text/csv' });
  },
  async exportAnnotatedImage(runId) {
    await delay(200);
    const r = findRun(runId);
    canView(authUser(), r.experimentId);
    return renderAnnotatedPng(fileUrl(r.fileId), getDb().measurements[runId] ?? []);
  },
  async exportPdf(runId) {
    await delay(300);
    const r = findRun(runId);
    const e = canView(authUser(), r.experimentId);
    return buildPdfReport({
      experiment: hydrate(e),
      run: r,
      measurements: getDb().measurements[runId] ?? [],
      warnings: getDb().quality[runId] ?? [],
      imageUrl: fileUrl(r.fileId),
    });
  },

  // ---------- reviews ----------
  async sendForReview({ runId, reviewerEmail }) {
    await delay();
    const u = authUser();
    const run = findRun(runId);
    canEdit(u, run.experimentId);
    const d = getDb();
    const reviewer = d.users.find((x) => x.email.toLowerCase() === reviewerEmail.trim().toLowerCase());
    if (!reviewer || reviewer.role !== 'reviewer') {
      throw new ApiException(
        404,
        'REVIEWER_NOT_FOUND',
        'No reviewer account found with that email. Ask them to register as a Reviewer first.',
      );
    }
    const existing = d.reviews.find(
      (r) => r.runId === runId && r.reviewerId === reviewer.id && r.status === 'pending',
    );
    if (existing) return assignmentOut(existing);
    const a: ReviewAssignment = {
      id: nextId('review'),
      experimentId: run.experimentId,
      runId,
      researcherId: u.id,
      reviewerId: reviewer.id,
      status: 'pending',
      assignedAt: now(),
    };
    d.reviews.push(a);
    persist();
    return assignmentOut(a);
  },
  async listReviewers() {
    await delay(100);
    const u = authUser();
    if (u.role !== 'researcher') throw new ApiException(403, 'FORBIDDEN', 'Only researchers can list eligible reviewers.');
    return getDb()
      .users.filter((x) => x.role === 'reviewer')
      .map(({ id, name, email }) => ({ id, name, email }))
      .sort((a, b) => a.name.localeCompare(b.name));
  },
  async listResearchers() {
    await delay(100);
    const u = authUser();
    if (u.role !== 'researcher') throw new ApiException(403, 'FORBIDDEN', 'Only researchers can list collaborators.');
    return getDb()
      .users.filter((x) => x.role === 'researcher' && x.id !== u.id)
      .map(({ id, name, email, role }) => ({ id, name, email, role }))
      .sort((a, b) => a.name.localeCompare(b.name));
  },
  async listCollaborators(experimentId) {
    await delay(100);
    canView(authUser(), experimentId);
    return (getDb().collaborators ?? []).filter((c) => c.experimentId === experimentId);
  },
  async addCollaborator(experimentId, email) {
    await delay(150);
    const u = authUser();
    const e = findExperiment(experimentId);
    if (u.role !== 'researcher' || e.ownerId !== u.id) {
      throw new ApiException(403, 'FORBIDDEN', 'Only the experiment owner can manage collaborators.');
    }
    const target = getDb().users.find((x) => x.email.toLowerCase() === email.trim().toLowerCase() && x.role === 'researcher');
    if (!target) throw new ApiException(404, 'NOT_FOUND', 'No researcher account has that email.');
    if (target.id === u.id) throw new ApiException(422, 'INVALID', 'You already own this experiment.');
    const list = (getDb().collaborators ??= []);
    const existing = list.find((c) => c.experimentId === experimentId && c.userId === target.id);
    if (existing) return existing;
    const entry = {
      id: nextId('collaborator'),
      experimentId,
      userId: target.id,
      name: target.name,
      email: target.email,
      addedAt: now(),
    };
    list.push(entry);
    persist();
    return entry;
  },
  async removeCollaborator(experimentId, userId) {
    await delay(150);
    const u = authUser();
    const e = findExperiment(experimentId);
    if (u.role !== 'researcher' || e.ownerId !== u.id) {
      throw new ApiException(403, 'FORBIDDEN', 'Only the experiment owner can manage collaborators.');
    }
    const d = getDb();
    d.collaborators = (d.collaborators ?? []).filter((c) => !(c.experimentId === experimentId && c.userId === userId));
    persist();
  },
  async listAssignedReviews() {
    await delay();
    const u = authUser();
    const d = getDb();
    return d.reviews
      .filter((r) => (u.role === 'reviewer' ? r.reviewerId === u.id : r.researcherId === u.id))
      .sort((a, b) => b.assignedAt.localeCompare(a.assignedAt))
      .map((a) => ({ ...assignmentOut(a), experiment: hydrate(findExperiment(a.experimentId)) }));
  },
  async listExperimentReviews(experimentId) {
    await delay(150);
    canView(authUser(), experimentId);
    return getDb()
      .reviews.filter((r) => r.experimentId === experimentId)
      .sort((a, b) => b.assignedAt.localeCompare(a.assignedAt))
      .map(assignmentOut);
  },
  async getReview(id) {
    await delay(200);
    const a = reviewAccess(authUser(), id);
    const d = getDb();
    return {
      assignment: assignmentOut(a),
      comments: d.comments.filter((c) => c.reviewId === id),
      annotations: d.annotations.filter((x) => x.reviewId === id),
    };
  },
  async addAnnotation(reviewId, p) {
    await delay(300);
    const u = authUser();
    const a = reviewAccess(u, reviewId);
    if (a.reviewerId !== u.id) throw new ApiException(403, 'FORBIDDEN', 'Only the reviewer can add suggestions.');
    const ann: ReviewAnnotation = {
      id: nextId('annotation'),
      reviewId,
      objectId: p.objectId,
      region: p.region,
      contour: p.contour,
      suggestion: p.suggestion,
      status: 'open',
      authorId: u.id,
      createdAt: now(),
    };
    getDb().annotations.push(ann);
    persist();
    return ann;
  },
  async addComment(reviewId, text) {
    await delay(250);
    const u = authUser();
    reviewAccess(u, reviewId);
    const c: ReviewComment = {
      id: nextId('comment'),
      reviewId,
      authorId: u.id,
      authorName: u.name,
      text,
      createdAt: now(),
    };
    getDb().comments.push(c);
    persist();
    return c;
  },
  async decide(reviewId, { decision, comment }) {
    await delay(400);
    const u = authUser();
    const a = reviewAccess(u, reviewId);
    if (a.reviewerId !== u.id) throw new ApiException(403, 'FORBIDDEN', 'Only the reviewer can decide.');
    a.status = decision;
    a.decidedAt = now();
    if (comment?.trim()) {
      getDb().comments.push({
        id: nextId('comment'),
        reviewId,
        authorId: u.id,
        authorName: u.name,
        text: comment.trim(),
        createdAt: now(),
      });
    }
    persist();
    return assignmentOut(a);
  },
  async resolveAnnotation(annotationId, status) {
    await delay(250);
    const u = authUser();
    const ann = getDb().annotations.find((x) => x.id === annotationId);
    if (!ann) throw new ApiException(404, 'NOT_FOUND', 'Suggestion not found.');
    const a = reviewAccess(u, ann.reviewId);
    if (a.researcherId !== u.id) throw new ApiException(403, 'FORBIDDEN', 'Only the researcher can respond to suggestions.');
    ann.status = status;
    persist();
    return ann;
  },

  // ---------- assistant ----------
  async measureWithAI() {
    throw new ApiException(503, 'LIVE_API_REQUIRED', 'AI outline measurement requires the live backend.');
  },
  async imageAssessment(runId) {
    const run = findRun(runId);
    canView(authUser(), run.experimentId);
    const data = getDb();
    const file = data.files.find((f) => f.id === run.fileId);
    const ms = data.measurements[runId] ?? [];
    const { computeQuantitativeAnalytics } = await import('../../lib/geometry');
    const quantitative = computeQuantitativeAnalytics(ms, file?.width ?? 1024, file?.height ?? 1024);
    const density = quantitative.densityPer100kPx > 8 ? 'dense' : quantitative.densityPer100kPx > 2 ? 'moderate' : 'sparse';
    const roundPct = ms.length ? Math.round((quantitative.shapeBreakdown.round / ms.length) * 100) : 0;
    return {
      runId, provider: 'demo', createdAt: run.createdAt,
      answer: mockExplain('Summarise this analysis', 'en', run, ms, data.quality[runId] ?? []),
      analytics: {
        quantitative,
        visual: {
          fieldDensity: density,
          segmentationQuality: (data.quality[runId] ?? []).length ? 'moderate' : 'strong',
          morphologyProfile: `${roundPct}% of ${ms.length} candidates are highly circular (≥ 0.80); median area is ${quantitative.areaStats.median} px².`,
          backgroundAndLighting: 'Simulated demo field with uniform illumination.',
          clusteringAndBoundaries: 'Candidate boundaries follow simulated foreground regions.',
          artifactsDetected: [],
          recommendedActions: ['Inspect suspect objects in the right-hand panel before exporting.'],
        },
      },
    };
  },
  async explain({ analysisId, question, language }) {
    const sim = localStorage.getItem('cs_sim_assistant');
    await delay(900 + Math.random() * 700);
    if (sim === 'timeout') throw new ApiException(504, 'TIMEOUT', 'The guide took too long to respond.');
    if (sim === 'quota') throw new ApiException(429, 'QUOTA_EXCEEDED', 'The guide has reached its usage limit for now.');
    if (sim === 'error') throw new ApiException(500, 'ASSISTANT_ERROR', 'The guide is temporarily unavailable.');
    const r = findRun(analysisId);
    canView(authUser(), r.experimentId);
    const d = getDb();
    return {
      answer: mockExplain(question, language, r, d.measurements[analysisId] ?? [], d.quality[analysisId] ?? []),
      language,
    };
  },

  // ---------- activity & status ----------
  async getActivity(p) {
    await delay(200);
    const u = authUser();
    const d = getDb();
    const visible = d.experiments.filter((e) =>
      u.role === 'researcher' ? e.ownerId === u.id : d.reviews.some((r) => r.experimentId === e.id && r.reviewerId === u.id),
    );
    const exps = p?.experimentId ? visible.filter((e) => e.id === p.experimentId) : visible;
    const name = (id: number) => d.users.find((x) => x.id === id)?.name;
    const ev: ActivityEvent[] = [];
    for (const e of exps) {
      const base = { experimentId: e.id, experimentTitle: e.title };
      ev.push({ ...base, id: `exp-${e.id}`, type: 'created', at: e.createdAt, actor: name(e.ownerId), title: 'Experiment created' });
      d.files.filter((f) => f.experimentId === e.id).forEach((f) =>
        ev.push({ ...base, id: `file-${f.id}`, type: 'upload', at: f.uploadedAt, actor: name(e.ownerId), title: 'Image uploaded', detail: `${f.filename} · ${f.width}×${f.height}` }),
      );
      d.runs.filter((r) => r.experimentId === e.id).forEach((r) =>
        ev.push({
          ...base,
          id: `run-${r.id}`,
          type: r.kind === 'corrected' ? 'correction' : 'analysis',
          at: r.createdAt,
          actor: name(r.createdBy),
          runId: r.id,
          title: r.kind === 'corrected' ? `Corrected version v${r.version} saved` : `Analysis v${r.version} completed`,
          detail: r.kind === 'corrected' ? r.changeNote : `${PRESETS[r.parameters.preset].name} · ${r.objectCount} candidate objects`,
        }),
      );
      for (const rv of d.reviews.filter((x) => x.experimentId === e.id)) {
        const a = assignmentOut(rv);
        ev.push({ ...base, id: `rev-${rv.id}`, type: 'review_sent', at: rv.assignedAt, actor: a.researcherName, reviewId: rv.id, title: `v${a.runVersion} sent for review`, detail: `to ${a.reviewerName}` });
        if (rv.decidedAt && rv.status !== 'pending') {
          ev.push({ ...base, id: `dec-${rv.id}`, type: 'decision', at: rv.decidedAt, actor: a.reviewerName, reviewId: rv.id, title: rv.status === 'approved' ? 'Review approved' : 'Changes requested' });
        }
        d.comments.filter((c) => c.reviewId === rv.id).forEach((c) =>
          ev.push({ ...base, id: `com-${c.id}`, type: 'comment', at: c.createdAt, actor: c.authorName, reviewId: rv.id, title: 'Comment', detail: c.text.length > 90 ? c.text.slice(0, 89) + '…' : c.text }),
        );
        d.annotations.filter((x) => x.reviewId === rv.id).forEach((x) =>
          ev.push({ ...base, id: `ann-${x.id}`, type: 'suggestion', at: x.createdAt, actor: a.reviewerName, reviewId: rv.id, title: x.objectId != null ? `Suggestion on object #${x.objectId}` : 'Suggestion on a region', detail: x.suggestion }),
        );
      }
    }
    return ev.sort((a, b) => b.at.localeCompare(a.at)).slice(0, 60);
  },
  async health() {
    return { mode: 'demo' as const, ok: true, message: 'Running on the in-browser demo data layer' };
  },

  // ---------- demo helpers ----------
  async loadSampleData() {
    const u = authUser();
    if (u.role !== 'researcher') throw new ApiException(403, 'FORBIDDEN', 'Switch to a researcher account to load samples.');
    return loadSampleData(u);
  },
  async resetDemoData() {
    await resetDb();
    localStorage.removeItem(TOKEN_KEY);
  },
};
