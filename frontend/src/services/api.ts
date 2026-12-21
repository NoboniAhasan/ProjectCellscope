import type {
  AnalysisParameters,
  AnalysisRun,
  ActivityEvent,
  AuthResponse,
  CellMeasurement,
  CollaboratorSummary,
  Contour,
  Experiment,
  ExperimentCollaborator,
  ExperimentFile,
  HealthStatus,
  ImageAssessment,
  QualityReport,
  QualityWarning,
  ReviewAnnotation,
  ReviewAssignment,
  ReviewComment,
  ReviewerSummary,
  Role,
  RunComparison,
  User,
} from '../types';
import { httpApi } from './http/httpApi';
import { mockApi } from './mock/mockApi';

export { DEMO_REVIEWER_EMAIL } from './demoAccounts';
export { TOKEN_KEY } from './token';
export {
  clearAiSettings,
  EMPTY_AI_SETTINGS,
  getAiSettings,
  saveAiSettings,
  type AiProvider,
  type AiSettings,
} from './aiSettings';

/** Single source of truth for data access. Mirrors docs/API_CONTRACT.md. */
export interface CellScopeApi {
  // auth
  register(p: { name: string; email: string; password: string; role: Role }): Promise<AuthResponse>;
  login(p: { email: string; password: string }): Promise<AuthResponse>;
  me(): Promise<User>;

  // experiments
  createExperiment(p: { title: string; description?: string; sampleReference?: string }): Promise<Experiment>;
  listExperiments(p?: { search?: string }): Promise<Experiment[]>;
  getExperiment(id: number): Promise<Experiment>;
  updateExperiment(
    id: number,
    p: Partial<Pick<Experiment, 'title' | 'description' | 'sampleReference'>>,
  ): Promise<Experiment>;
  deleteExperiment(id: number): Promise<void>;
  uploadImage(experimentId: number, file: File): Promise<ExperimentFile>;

  // collaboration
  listResearchers(): Promise<CollaboratorSummary[]>;
  listCollaborators(experimentId: number): Promise<ExperimentCollaborator[]>;
  addCollaborator(experimentId: number, email: string): Promise<ExperimentCollaborator>;
  removeCollaborator(experimentId: number, userId: number): Promise<void>;

  readImage(url: string): Promise<Blob>;

  // analysis
  runAnalysis(p: { experimentId: number; fileId: number; parameters: AnalysisParameters }): Promise<AnalysisRun>;
  getAnalysis(id: number): Promise<AnalysisRun>;
  listRuns(experimentId: number): Promise<AnalysisRun[]>;
  getMeasurements(runId: number): Promise<CellMeasurement[]>;
  getQuality(runId: number): Promise<QualityWarning[]>;
  assessQuality(p: { experimentId: number; fileId: number }): Promise<QualityWarning[]>;
  getQualityReport(p: { experimentId: number; fileId: number }): Promise<QualityReport>;
  saveCorrection(p: {
    parentRunId: number;
    deleteObjectIds: number[];
    addObjects: Array<{ contour: Contour }>;
    adjusted: Array<{ objectId: number; contour: Contour }>;
    changeNote?: string;
  }): Promise<AnalysisRun>;
  compareRuns(runIds: number[]): Promise<RunComparison>;
  exportCsv(runId: number): Promise<Blob>;
  exportAnnotatedImage(runId: number): Promise<Blob>;
  exportPdf(runId: number): Promise<Blob>;

  // reviews
  listReviewers(): Promise<ReviewerSummary[]>;
  sendForReview(p: { runId: number; reviewerEmail: string }): Promise<ReviewAssignment>;
  listAssignedReviews(): Promise<Array<ReviewAssignment & { experiment: Experiment }>>;
  listExperimentReviews(experimentId: number): Promise<ReviewAssignment[]>;
  getReview(id: number): Promise<{
    assignment: ReviewAssignment;
    comments: ReviewComment[];
    annotations: ReviewAnnotation[];
  }>;
  addAnnotation(
    reviewId: number,
    p: Pick<ReviewAnnotation, 'objectId' | 'region' | 'contour' | 'suggestion'>,
  ): Promise<ReviewAnnotation>;
  addComment(reviewId: number, text: string): Promise<ReviewComment>;
  decide(
    reviewId: number,
    p: { decision: 'approved' | 'changes_requested'; comment?: string },
  ): Promise<ReviewAssignment>;
  resolveAnnotation(annotationId: number, status: 'accepted' | 'rejected'): Promise<ReviewAnnotation>;

  measureWithAI(runId: number): Promise<AnalysisRun>;
  imageAssessment(runId: number): Promise<ImageAssessment>;

  // assistant
  explain(p: {
    analysisId: number;
    question: string;
    language: 'en' | 'bn';
  }): Promise<{ answer: string; language: 'en' | 'bn' }>;

  // activity & status
  getActivity(p?: { experimentId?: number }): Promise<ActivityEvent[]>;
  health(): Promise<HealthStatus>;

  // demo helpers (mock only)
  loadSampleData(): Promise<number>;
  resetDemoData(): Promise<void>;
}

/** VITE_USE_MOCK=false → talk to the FastAPI backend (VITE_API_URL). Anything else → in-browser demo layer. */
export const USE_MOCK = import.meta.env.VITE_USE_MOCK !== 'false';
export const api: CellScopeApi = USE_MOCK ? mockApi : httpApi;
