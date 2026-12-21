import axios from 'axios';
import { ApiException } from '../errors';
import type { CellScopeApi } from '../api';
import { TOKEN_KEY } from '../token';
import { getAiRequestHeaders } from '../aiSettings';
import type { AnalysisRun, Experiment } from '../../types';

/**
 * Real adapter: implements the same CellScopeApi contract (docs/API_CONTRACT.md) over REST.
 * Enabled with VITE_USE_MOCK=false. Set VITE_API_URL (default "/api/v1", proxied to :8000 by Vite in dev).
 */
const baseURL = import.meta.env.VITE_API_URL ?? '/api/v1';
export const http = axios.create({ baseURL, timeout: 60_000 });

http.interceptors.request.use((cfg) => {
  const t = localStorage.getItem(TOKEN_KEY);
  if (t) cfg.headers.set('Authorization', `Bearer ${t}`);
  return cfg;
});

const origin = /^https?:\/\//.test(baseURL) ? new URL(baseURL).origin : '';
const abs = (u?: string) => (!u ? '' : u.startsWith('/') ? origin + u : u);
const fixExperiment = (e: Experiment): Experiment => ({ ...e, files: (e.files ?? []).map((f) => ({ ...f, originalUrl: abs(f.originalUrl), sourceUrl: f.sourceUrl ? abs(f.sourceUrl) : undefined })) });
const fixRun = (r: AnalysisRun): AnalysisRun => ({ ...r, annotatedImageUrl: abs(r.annotatedImageUrl), maskUrl: abs(r.maskUrl) });

function toException(e: unknown): never {
  if (axios.isAxiosError(e)) {
    const status = e.response?.status ?? 0;
    const data = e.response?.data as { detail?: unknown; message?: string; code?: string } | undefined;
    const detail = typeof data?.detail === 'string' ? data.detail : Array.isArray(data?.detail) ? (data!.detail as Array<{ msg?: string }>).map((d) => d.msg).join('; ') : data?.message;
    throw new ApiException(status, data?.code ?? (status === 0 ? 'NETWORK_ERROR' : `HTTP_${status}`), detail ?? (status === 0 ? 'Cannot reach the server. Is the backend running?' : e.message));
  }
  throw e;
}
async function call<T>(p: Promise<{ data: T }>): Promise<T> {
  try {
    return (await p).data;
  } catch (e) {
    return toException(e);
  }
}
const blob = (url: string) => call(http.get<Blob>(url, { responseType: 'blob' }));

export const httpApi: CellScopeApi = {
  // auth
  register: (p) => call(http.post('/auth/register', p)),
  login: (p) => call(http.post('/auth/login', p)),
  me: () => call(http.get('/auth/me')),

  // experiments
  createExperiment: async (p) => fixExperiment(await call(http.post<Experiment>('/experiments', p))),
  listExperiments: async (p) => (await call(http.get<Experiment[]>('/experiments', { params: p?.search ? { search: p.search } : undefined }))).map(fixExperiment),
  getExperiment: async (id) => fixExperiment(await call(http.get<Experiment>(`/experiments/${id}`))),
  updateExperiment: async (id, p) => fixExperiment(await call(http.patch<Experiment>(`/experiments/${id}`, p))),
  deleteExperiment: async (id) => {
    await call(http.delete(`/experiments/${id}`));
  },
  uploadImage: async (experimentId, file) => {
    const fd = new FormData();
    fd.append('file', file);
    const f = await call<Awaited<ReturnType<CellScopeApi['uploadImage']>>>(http.post(`/experiments/${experimentId}/images`, fd));
    return { ...f, originalUrl: abs(f.originalUrl), sourceUrl: f.sourceUrl ? abs(f.sourceUrl) : undefined };
  },

  readImage: (url) => {
    const base = new URL(baseURL, window.location.href);
    const image = new URL(url, base);
    if (image.origin !== base.origin || !image.pathname.startsWith('/files/')) {
      throw new ApiException(400, 'INVALID_IMAGE_URL', 'Unexpected image location.');
    }
    return blob(image.href);
  },

  // collaboration
  listResearchers: () => call(http.get('/researchers')),
  listCollaborators: (experimentId) => call(http.get(`/experiments/${experimentId}/collaborators`)),
  addCollaborator: (experimentId, email) => call(http.post(`/experiments/${experimentId}/collaborators`, { email })),
  removeCollaborator: async (experimentId, userId) => {
    await call(http.delete(`/experiments/${experimentId}/collaborators/${userId}`));
  },

  // analysis
  runAnalysis: async (p) => fixRun(await call(http.post<AnalysisRun>('/analysis/run', p))),
  getAnalysis: async (id) => fixRun(await call(http.get<AnalysisRun>(`/analysis/${id}`))),
  listRuns: async (experimentId) => (await call(http.get<AnalysisRun[]>(`/experiments/${experimentId}/runs`))).map(fixRun),
  getMeasurements: (runId) => call(http.get(`/analysis/${runId}/measurements`)),
  getQuality: (runId) => call(http.get(`/analysis/${runId}/quality`)),
  assessQuality: (p) => call(http.post('/analysis/quality', p)),
  getQualityReport: (p) => call(http.post('/analysis/quality-report', p)),
  saveCorrection: async ({ parentRunId, ...body }) => fixRun(await call(http.post<AnalysisRun>(`/analysis/${parentRunId}/corrections`, body))),
  compareRuns: (runIds) => call(http.post('/analysis/compare', { runIds })),
  exportCsv: (runId) => blob(`/analysis/${runId}/export/csv`),
  exportAnnotatedImage: (runId) => blob(`/analysis/${runId}/export/annotated`),
  exportPdf: (runId) => blob(`/analysis/${runId}/report/pdf`),

  // reviews
  listReviewers: () => call(http.get('/reviewers')),
  sendForReview: ({ runId, reviewerEmail }) => call(http.post(`/analysis/${runId}/review`, { reviewerEmail })),
  listAssignedReviews: async () => {
    const list = await call<Array<Awaited<ReturnType<CellScopeApi['listAssignedReviews']>>[number]>>(http.get('/reviews/assigned'));
    return list.map((r) => ({ ...r, experiment: fixExperiment(r.experiment) }));
  },
  listExperimentReviews: (experimentId) => call(http.get(`/experiments/${experimentId}/reviews`)),
  getReview: (id) => call(http.get(`/reviews/${id}`)),
  addAnnotation: (reviewId, p) => call(http.post(`/reviews/${reviewId}/annotations`, p)),
  addComment: (reviewId, text) => call(http.post(`/reviews/${reviewId}/comments`, { text })),
  decide: (reviewId, p) => call(http.post(`/reviews/${reviewId}/decision`, p)),
  resolveAnnotation: (annotationId, status) => call(http.patch(`/annotations/${annotationId}`, { status })),

  // assistant
  measureWithAI: async (id) =>
    fixRun(await call(http.post<AnalysisRun>(`/analysis/${id}/ai-measurements`, undefined, { headers: getAiRequestHeaders() }))),
  imageAssessment: (runId) =>
    call(http.post(`/analysis/${runId}/image-assessment`, undefined, { headers: getAiRequestHeaders() })),
  explain: (p) => call(http.post('/assistant/explain', p, { headers: getAiRequestHeaders() })),

  // activity & status
  getActivity: (p) => call(http.get('/activity', { params: p?.experimentId ? { experimentId: p.experimentId } : undefined })),
  health: async () => {
    const h = await call<{ status?: string; version?: string }>(http.get('/health'));
    return { mode: 'live' as const, ok: h.status === 'ok', version: h.version, message: 'Connected to the CellScope backend' };
  },

  // demo helpers (optional on the backend)
  loadSampleData: async () => (await call<{ created: number }>(http.post('/demo/sample-data'))).created,
  resetDemoData: async () => {
    await call(http.post('/demo/reset'));
    localStorage.removeItem(TOKEN_KEY);
  },
};
