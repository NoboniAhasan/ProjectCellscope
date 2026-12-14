// Content taken from the CellScope project proposal slides (Team Pacifista, CSE 3422).

export const PROJECT = {
  title: 'CellScope: An Intelligent Microscopy Image Analysis and Research Collaboration Platform',
  course: 'CSE 3422 — Project Proposal',
  team: 'Team Pacifista',
  advisor: 'Mr. Ashraful Islam Paran',
  statement:
    'CellScope is a web-based platform that automatically analyses microscopy images, measures candidate cells, allows users to correct detection errors and organises their research results in one place.',
  capabilities: [
    'Automated microscopy image analysis',
    'Interactive inspection and correction',
    'Experiment management and comparison',
    'Researcher–reviewer collaboration',
    'Bilingual AI-assisted explanations',
  ],
  workflow: ['Upload', 'Analyse', 'Measure', 'Correct', 'Manage'],
};

export const PROBLEMS = [
  { title: 'Processing configuration', text: 'Selecting suitable preprocessing and segmentation settings' },
  { title: 'Segmentation errors', text: 'Objects may be merged, split or incorrectly outlined' },
  { title: 'Result inspection', text: 'Detection results need quality checks' },
  { title: 'Data management', text: 'Image metadata and analysis steps need to be documented' },
];

export const EVIDENCE = [
  {
    title: 'Cimini (2024)',
    text: 'Microscopy analysis challenges can occur during image handling, preprocessing, object finding and measurement. Objects can be incorrectly merged or split, and boundaries may be inaccurate.',
    cite: 'Journal of Microscopy, 295(2), 93–101',
  },
  {
    title: 'Flight et al. (2018)',
    text: 'Their cell-counting method, validated on nine images, averaged about 4% above the manual count (R² > 0.99). Parameters need to be adapted for different cell types and imaging setups.',
    cite: 'Journal of Microscopy, 271(3), 345–354',
  },
];

export const COMPARISON = [
  { capability: 'Image processing', existing: 'Yes', ours: 'Yes', focus: false },
  { capability: 'Segmentation', existing: 'Yes', ours: 'Yes', focus: false },
  { capability: 'Measurement', existing: 'Yes', ours: 'Yes', focus: false },
  { capability: 'Guided beginner workflow', existing: 'Tool-dependent', ours: 'Main focus', focus: true },
  { capability: 'Integrated experiment / reviewer workflow', existing: 'Tool-dependent', ours: 'Main focus', focus: true },
  { capability: 'English / Bangla assistant', existing: 'Not a common built-in focus', ours: 'Planned feature', focus: true },
];

export const DIFFERENTIATORS = [
  'Beginner-friendly presets',
  'Bright-cell / dark-cell polarity controls',
  'Interactive detection correction',
  'Integrated experiment history and comparison',
  'Researcher–reviewer collaboration with bilingual explanations',
];

export const TECH_STACK = [
  { layer: 'Frontend', tech: 'React, TypeScript, Tailwind CSS', purpose: 'User interface' },
  { layer: 'Interactive viewer', tech: 'Konva.js', purpose: 'Image inspection and correction' },
  { layer: 'Backend', tech: 'Python, FastAPI', purpose: 'API and application logic' },
  { layer: 'Image processing', tech: 'OpenCV, NumPy, SciPy, scikit-image', purpose: 'Image analysis' },
  { layer: 'Database', tech: 'SQLite / PostgreSQL', purpose: 'User, experiment and measurement data' },
  { layer: 'AI assistant', tech: 'Gemini or OpenRouter', purpose: 'English/Bangla explanations' },
  { layer: 'Reporting', tech: 'Pandas, ReportLab', purpose: 'CSV and PDF reports' },
];

export const IMPLEMENTATION = [
  { feature: 'Authentication', tech: 'FastAPI + JWT' },
  { feature: 'Experiment management', tech: 'SQLAlchemy' },
  { feature: 'User and experiment data', tech: 'SQLite / PostgreSQL' },
  { feature: 'Image and file storage', tech: 'Server file storage' },
  { feature: 'Analysis history', tech: 'Database records and versioning' },
  { feature: 'Experiment comparison', tech: 'NumPy + Recharts' },
  { feature: 'Reviewer access', tech: 'Backend permissions' },
  { feature: 'Comments and feedback', tech: 'FastAPI + database' },
  { feature: 'CSV export', tech: 'Python CSV / Pandas' },
  { feature: 'PDF reports', tech: 'ReportLab' },
  { feature: 'AI assistant', tech: 'Gemini or OpenRouter' },
];

export const PIPELINE_TECH = [
  ['Upload and validation', 'React + FastAPI'],
  ['Grayscale conversion', 'OpenCV'],
  ['Noise reduction', 'Gaussian blur'],
  ['Foreground/background separation', 'Thresholding'],
  ['Noise and small-region handling', 'Morphological operations'],
  ['Separating touching objects', 'Watershed'],
  ['Object filtering', 'OpenCV + NumPy'],
  ['Geometric measurements', 'OpenCV + NumPy'],
  ['Interactive image display', 'Konva.js'],
  ['Measurement charts', 'Recharts'],
];

export const ARCH_NODES = {
  frontend: {
    title: 'Frontend',
    sub: 'React + TypeScript',
    items: ['Dashboard', 'Upload', 'Image viewer', 'Charts', 'Reviewer UI'],
    status: 'built',
    note: 'Phase 1 complete against a mock data layer that mirrors the REST contract.',
  },
  backend: {
    title: 'Backend',
    sub: 'Python + FastAPI',
    items: ['Authentication', 'Experiment APIs', 'Processing', 'Permissions'],
    status: 'built',
    note: 'FastAPI stores experiments, runs analyses and enforces researcher and reviewer access.',
  },
  database: {
    title: 'Database',
    sub: 'SQLite',
    items: ['Users', 'Experiments', 'Runs & versions', 'Measurements', 'Reviews'],
    status: 'built',
    note: 'SQLAlchemy models. Versions are immutable: a correction always creates a new run.',
  },
  cv: {
    title: 'CV Engine',
    sub: 'OpenCV / NumPy',
    items: ['Validation', 'Grayscale → Blur', 'Threshold → Morphology', 'Watershed', 'Measurements'],
    status: 'built',
    note: 'Python processes full-resolution images. The Pipeline Lab provides a browser preview.',
  },
  ai: {
    title: 'AI Service',
    sub: 'Gemini or OpenRouter',
    items: ['English explanations', 'Bangla explanations', 'Context from the current run'],
    status: 'built',
    note: 'The Guide uses saved run data and requires a server-side Gemini or OpenRouter key.',
  },
} as const;

export const COLLAB_FLOW = [
  'Researcher creates experiment',
  'Backend saves experiment data (images · parameters · measurements · versions)',
  'Researcher shares experiment',
  'Reviewer inspects and provides feedback',
  'Feedback, approval or requested changes saved',
];

export interface Phase { id: string; label: string; start: string; end: string; color: string }
export const PHASES: Phase[] = [
  { id: 'p1', label: 'Phase 1 — Setup', start: '11-10', end: '11-17', color: 'from-cyan-400 to-sky-400' },
  { id: 'p2', label: 'Phase 2 — Core development', start: '11-24', end: '12-08', color: 'from-sky-400 to-violet-500' },
  { id: 'p3', label: 'Phase 3 — Advanced features', start: '12-15', end: '12-29', color: 'from-violet-500 to-fuchsia-500' },
  { id: 'p4', label: 'Phase 4 — Testing & delivery', start: '01-05', end: '01-12', color: 'from-fuchsia-500 to-pink-400' },
];
export const MILESTONES: Array<{ date: string; label: string; frontend?: boolean }> = [
  { date: '11-10', label: 'Proposal' },
  { date: '11-17', label: 'Foundation and setup' },
  { date: '11-24', label: 'Core analysis and frontend', frontend: true },
  { date: '12-01', label: 'Initial integration' },
  { date: '12-08', label: '30% progress update' },
  { date: '12-15', label: 'Presets, editor and experiment management', frontend: true },
  { date: '12-22', label: 'Reviewer workflow, comparison, reports and Gemini', frontend: true },
  { date: '12-29', label: '70% progress update' },
  { date: '01-05', label: 'Testing and deployment' },
  { date: '01-12', label: '100% completion and final demo' },
];
export const RISKS = [
  { risk: 'Segmentation errors', fix: 'manual correction and testing', ui: 'Segmentation Doctor + edit tools' },
  { risk: 'Poor-quality images', fix: 'quality warnings and presets', ui: 'Quality scorecard + presets' },
  { risk: 'Integration delays', fix: 'early API integration and continuous testing', ui: 'API contract + HTTP adapter + status chip' },
];

export const TEAM = [
  { name: 'Noboni Ahasan', id: '011221305', role: 'Frontend & UI/UX', text: 'Dashboard, upload, image viewer and charts', color: 'from-cyan-400 to-sky-500' },
  { name: 'Umme Qulsum Afifa', id: '011221582', role: 'Computer Vision', text: 'Segmentation, measurements, presets and correction', color: 'from-violet-400 to-fuchsia-500' },
  { name: 'Baijid Salah Monmoy', id: '011221596', role: 'Backend & API', text: 'FastAPI, application logic and Gemini integration', color: 'from-emerald-400 to-teal-500' },
  { name: 'Sabiha Akter', id: '0112410017', role: 'Database & Workflow', text: 'Experiments, history, reviewer permissions and reports', color: 'from-sky-400 to-blue-500' },
  { name: 'Shahriar Kabir', id: '0112410092', role: 'Testing, Integration & Deployment', text: 'Testing, integration, sample-image/demo workflow, deployment and documentation', color: 'from-fuchsia-400 to-pink-500' },
];

export const REFERENCES = [
  { text: 'Cimini, B. A. (2024). Creating and troubleshooting microscopy analysis workflows: Common challenges and common solutions. Journal of Microscopy, 295(2), 93–101.', url: 'https://doi.org/10.1111/jmi.13288' },
  { text: 'Flight, R., Landini, G., Styles, I. B., Shelton, R. M., Milward, M. R., & Cooper, P. R. (2018). Automated noninvasive epithelial cell counting in phase contrast microscopy images with automated parameter selection. Journal of Microscopy, 271(3), 345–354.', url: 'https://doi.org/10.1111/jmi.12726' },
  { text: 'Broad Bioimage Benchmark Collection. BBBC039: Nuclei of U2OS cells in a chemical screen.' },
  { text: 'Wellcome Collection. Human HeLa cancer cells, cytokinesis. Paul Andrews / University of Dundee (CC BY-NC 4.0).' },
  { text: 'CellProfiler. Examples and pipelines. Official website.' },
];

export const READINESS: Array<{ feature: string; ui: string; backend: string }> = [
  { feature: 'Authentication & roles', ui: 'Login, register, role-based routes', backend: 'JWT, password hashing, permission checks' },
  { feature: 'Experiments & images', ui: 'CRUD, drag-and-drop upload, validation', backend: 'SQLAlchemy models, file storage' },
  { feature: 'Nine-step pipeline', ui: 'Pipeline Lab with live stage images', backend: 'OpenCV, watershed and saved stage statistics' },
  { feature: 'Correction & versioning', ui: 'Edit tools, undo/redo, version history', backend: 'Immutable runs with parent links' },
  { feature: 'Reviewer workflow', ui: 'Assign, comment, suggest, approve', backend: 'Review tables + access control' },
  { feature: 'Compare & diff', ui: 'Charts, version diff curtain', backend: 'Run comparison endpoint' },
  { feature: 'CSV / PDF / PNG export', ui: 'Reports page, export menu', backend: 'CSV, OpenCV PNG and ReportLab PDF' },
  { feature: 'CellScope Guide', ui: 'EN/বাংলা panel, error states', backend: 'Server-side Gemini or OpenRouter integration' },
  { feature: 'Activity timeline', ui: 'Per-experiment and global feed', backend: 'Audit-log table' },
];
