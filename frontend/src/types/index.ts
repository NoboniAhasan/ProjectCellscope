// Mirrors docs/API_CONTRACT.md — keep both in sync.
export type Role = 'researcher' | 'reviewer';
export type Polarity = 'bright_on_dark' | 'dark_on_bright';
export type PresetId = 'fluorescence' | 'dark_stained' | 'low_contrast';
export type RunStatus = 'pending' | 'running' | 'completed' | 'failed';
export type ReviewStatus = 'pending' | 'approved' | 'changes_requested';

export interface User {
  id: number;
  name: string;
  email: string;
  role: Role;
  createdAt: string;
}

export interface ReviewerSummary {
  id: number;
  name: string;
  email: string;
}

export interface CollaboratorSummary {
  id: number;
  name: string;
  email: string;
  role: Role;
}

export interface ExperimentCollaborator {
  id: number;
  experimentId: number;
  userId: number;
  name: string;
  email: string;
  addedAt: string;
}

export interface AuthResponse {
  token: string;
  user: User;
}

export interface ExperimentFile {
  id: number;
  experimentId: number;
  filename: string;
  fileType: string;
  width: number;
  height: number;
  sizeBytes: number;
  originalUrl: string;
  /** Uploaded bytes for provenance when the display image is a PNG preview. */
  sourceUrl?: string;
  uploadedAt: string;
}

export interface Experiment {
  id: number;
  ownerId: number;
  title: string;
  description?: string;
  sampleReference?: string;
  createdAt: string;
  updatedAt: string;
  files: ExperimentFile[];
  latestRunId?: number;
  reviewStatus?: ReviewStatus;
  collaboratorCount?: number;
  isDemo: boolean;
}

export type ThresholdMethod = 'otsu' | 'manual';

export interface AnalysisParameters {
  preset: PresetId;
  polarity: Polarity;
  blurSigma: number;
  thresholdMethod: ThresholdMethod;
  /** 0–255, only used when thresholdMethod === 'manual' */
  thresholdValue?: number;
  minArea: number;
  maxArea: number;
  /** morphological opening radius in px (0 = off). Default 1 */
  morphRadius?: number;
  /** split touching objects with watershed. Default true */
  splitTouching?: boolean;
  /** 0–100, higher splits more aggressively. Default 60 */
  splitSensitivity?: number;
}

export type PipelineStageId =
  | 'input'
  | 'validation'
  | 'grayscale'
  | 'blur'
  | 'threshold'
  | 'morphology'
  | 'watershed'
  | 'filtering'
  | 'measurements';

export interface ValidationCheck {
  label: string;
  status: 'pass' | 'warn' | 'fail';
  detail: string;
}

export interface PipelineStageSummary {
  id: PipelineStageId;
  ms: number;
  stats: Record<string, string | number>;
}

export interface PipelineSummary {
  totalMs: number;
  threshold: number;
  fgFraction: number;
  analysedWidth: number;
  analysedHeight: number;
  scale: number;
  components: number;
  regions: number;
  kept: number;
  rejectedSmall: number;
  rejectedLarge: number;
  stages: PipelineStageSummary[];
  validation: ValidationCheck[];
}

export interface QualityMetric {
  key: 'contrast' | 'sharpness' | 'noise' | 'exposure';
  label: string;
  value: number; // 0–100, higher is better
  detail: string;
}

export interface QualityReport {
  score: number; // 0–100
  metrics: QualityMetric[];
  warnings: QualityWarning[];
}

export interface ActivityEvent {
  id: string;
  type: 'created' | 'upload' | 'analysis' | 'correction' | 'collaborator' | 'review_sent' | 'comment' | 'suggestion' | 'decision';
  at: string;
  actor?: string;
  title: string;
  detail?: string;
  experimentId: number;
  experimentTitle?: string;
  runId?: number;
  reviewId?: number;
}

export interface HealthStatus {
  mode: 'demo' | 'live';
  ok: boolean;
  version?: string;
  message?: string;
}

export interface ImageQuantitativeAnalytics {
  objectCount: number;
  densityPer100kPx: number;
  coveragePercent: number;
  areaStats: {
    min: number;
    max: number;
    median: number;
    mean: number;
    stdDev: number;
  };
  circularityStats: {
    min: number;
    max: number;
    median: number;
    mean: number;
  };
  shapeBreakdown: {
    round: number;
    oval: number;
    irregular: number;
  };
  imageQualityScore: number;
  imageMetrics: QualityMetric[];
}

export interface ImageVisualAnalytics {
  fieldDensity?: string;
  segmentationQuality?: 'strong' | 'moderate' | 'needs_review';
  morphologyProfile?: string;
  backgroundAndLighting?: string;
  clusteringAndBoundaries?: string;
  artifactsDetected?: string[];
  recommendedActions?: string[];
}

export interface ImageAnalytics {
  quantitative: ImageQuantitativeAnalytics;
  visual?: ImageVisualAnalytics;
}

export interface ImageAssessment {
  runId: number;
  answer: string;
  provider: 'gemini' | 'openrouter' | 'demo';
  createdAt: string;
  analytics?: ImageAnalytics;
}

export interface AnalysisRun {
  id: number;
  experimentId: number;
  fileId: number;
  version: number;
  parentRunId?: number;
  kind: 'automated' | 'corrected' | 'ai-assisted';
  outlineProcessing?: { provider: string; model: string; imageMs: number; outlineMs: number; geometryMs: number };
  status: RunStatus;
  parameters: AnalysisParameters;
  algorithmVersion: string;
  objectCount: number;
  annotatedImageUrl: string;
  maskUrl: string;
  createdAt: string;
  createdBy: number;
  changeNote?: string;
  isDemo: boolean;
  /** summary of the 9-step processing pipeline (automated runs) */
  pipeline?: PipelineSummary;
}

export type Contour = Array<[number, number]>;

export interface CellMeasurement {
  id: number;
  runId: number;
  area: number;
  perimeter: number;
  circularity: number;
  centroid: { x: number; y: number };
  bbox: { x: number; y: number; width: number; height: number };
  contour: Contour;
  source: 'automated' | 'added' | 'adjusted' | 'ai';
}

export type WarningCode =
  | 'LOW_CONTRAST'
  | 'NO_OBJECTS'
  | 'TOO_MANY_TINY_OBJECTS'
  | 'EXCESSIVE_BLUR'
  | 'VERY_LARGE_IMAGE'
  | 'POSSIBLE_INCOMPLETE_SEGMENTATION';

export interface QualityWarning {
  code: WarningCode;
  message: string;
  suggestion: string;
  severity: 'info' | 'warning';
}

export interface ReviewAssignment {
  id: number;
  experimentId: number;
  runId: number;
  researcherId: number;
  reviewerId: number;
  status: ReviewStatus;
  assignedAt: string;
  decidedAt?: string;
  // convenience fields filled by the service layer
  reviewerName?: string;
  reviewerEmail?: string;
  researcherName?: string;
  runVersion?: number;
  experimentTitle?: string;
}

export interface ReviewComment {
  id: number;
  reviewId: number;
  authorId: number;
  authorName: string;
  text: string;
  createdAt: string;
}

export interface ReviewAnnotation {
  id: number;
  reviewId: number;
  objectId?: number;
  region?: { x: number; y: number; width: number; height: number };
  contour?: Contour;
  suggestion: string;
  status: 'open' | 'accepted' | 'rejected';
  authorId: number;
  createdAt: string;
}

export interface ApiError {
  status: number;
  code: string;
  message: string;
}

export interface RunComparison {
  runs: Array<{
    runId: number;
    label: string;
    objectCount: number;
    meanArea: number;
    meanPerimeter: number;
    meanCircularity: number;
    /** Original-resolution areas (px²) for the selected version. */
    sizeDistribution: number[];
    parameters: AnalysisParameters;
    warnings: QualityWarning[];
  }>;
}
