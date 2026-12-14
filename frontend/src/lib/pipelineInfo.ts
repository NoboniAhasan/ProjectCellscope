import type { PipelineStageId } from '../types';

export interface StageInfo {
  id: PipelineStageId;
  num: string;
  short: string;
  title: string;
  accent: string; // tailwind text/border colour pair used by the rail
  glow: string; // rgba glow
  tech: string; // technology column from the proposal
  opencv: string; // equivalent call in the Python/OpenCV backend
  what: string;
  why: string;
  how: string;
}

export const STAGES: StageInfo[] = [
  {
    id: 'input',
    num: '01',
    short: 'Input image',
    title: 'Input image',
    accent: 'cyan',
    glow: '34,211,238',
    tech: 'React + FastAPI',
    opencv: 'cv2.imdecode(buffer, cv2.IMREAD_COLOR)',
    what: 'The microscopy image exactly as the researcher uploaded it.',
    why: 'Everything downstream depends on this single source of truth, so the original is stored untouched and never overwritten.',
    how: 'The browser decodes the file; on the real backend OpenCV decodes the uploaded bytes into a pixel array.',
  },
  {
    id: 'validation',
    num: '02',
    short: 'Validation',
    title: 'Upload & validation',
    accent: 'violet',
    glow: '139,92,246',
    tech: 'React + FastAPI',
    opencv: 'FastAPI UploadFile + size / type / decode checks',
    what: 'Automatic checks that the file is a supported, readable image with enough information to analyse.',
    why: 'Catching a corrupted, tiny or blank image now is far kinder than producing a silently wrong analysis later.',
    how: 'Format, file size, dimensions, decode success and dynamic range are verified before any processing starts.',
  },
  {
    id: 'grayscale',
    num: '03',
    short: 'Grayscale',
    title: 'Grayscale conversion',
    accent: 'slate',
    glow: '148,163,184',
    tech: 'OpenCV',
    opencv: 'cv2.cvtColor(img, cv2.COLOR_BGR2GRAY)',
    what: 'Colour is collapsed into a single brightness value per pixel.',
    why: 'Segmentation only needs “how bright is this pixel?”. One channel is faster and removes colour noise.',
    how: 'Each pixel becomes 0.299·R + 0.587·G + 0.114·B — weights that match human brightness perception.',
  },
  {
    id: 'blur',
    num: '04',
    short: 'Gaussian blur',
    title: 'Noise reduction — Gaussian blur',
    accent: 'pink',
    glow: '244,114,182',
    tech: 'Gaussian blur',
    opencv: 'cv2.GaussianBlur(gray, (k, k), sigma)',
    what: 'A gentle smoothing that averages each pixel with its neighbours using a bell-shaped weight.',
    why: 'Sensor noise and texture inside cells create tiny bright and dark specks that would fragment the mask.',
    how: 'A separable Gaussian kernel of radius ≈ 3σ is applied horizontally and then vertically.',
  },
  {
    id: 'threshold',
    num: '05',
    short: 'Thresholding',
    title: 'Foreground / background separation',
    accent: 'slate',
    glow: '148,163,184',
    tech: 'Thresholding',
    opencv: 'cv2.threshold(blur, 0, 255, cv2.THRESH_BINARY + cv2.THRESH_OTSU)',
    what: 'Every pixel is declared “object” or “background”, producing a black-and-white mask.',
    why: 'Otsu’s method picks the intensity that best separates the two populations in the histogram, with no manual tuning.',
    how: 'The threshold maximises between-class variance. Polarity decides whether bright or dark pixels count as cells.',
  },
  {
    id: 'morphology',
    num: '06',
    short: 'Morphology',
    title: 'Noise and small-region handling',
    accent: 'violet',
    glow: '139,92,246',
    tech: 'Morphological operations',
    opencv: 'cv2.morphologyEx(mask, cv2.MORPH_OPEN, kernel)',
    what: 'The mask is tidied: stray specks are erased and holes inside cells are filled.',
    why: 'A perfect cell should be one solid blob. Speckle becomes false objects; holes distort area and perimeter.',
    how: 'Opening (erosion then dilation) removes thin noise; flood-filling from the border fills enclosed background.',
  },
  {
    id: 'watershed',
    num: '07',
    short: 'Watershed',
    title: 'Separating touching objects',
    accent: 'slate',
    glow: '148,163,184',
    tech: 'Watershed',
    opencv: 'cv2.distanceTransform + skimage.segmentation.watershed',
    what: 'Blobs made of several touching cells are cut apart along thin “necks”.',
    why: 'Touching cells are the classic segmentation error — counted as one, they bias every measurement.',
    how: 'Distance from the background forms “mountains” at cell centres. Flooding from the peaks builds a dividing line where basins meet.',
  },
  {
    id: 'filtering',
    num: '08',
    short: 'Object filtering',
    title: 'Object filtering',
    accent: 'lime',
    glow: '163,230,53',
    tech: 'OpenCV + NumPy',
    opencv: 'np.bincount(labels) → keep min_area ≤ A ≤ max_area',
    what: 'Regions that are implausibly small (debris) or large (merged clumps) are rejected.',
    why: 'The area limits encode what a real cell looks like for this experiment, keeping dust and artefacts out of the results.',
    how: 'Each region’s pixel count is compared with the configured minimum and maximum area.',
  },
  {
    id: 'measurements',
    num: '09',
    short: 'Measurements',
    title: 'Geometric measurements',
    accent: 'slate',
    glow: '148,163,184',
    tech: 'OpenCV + NumPy',
    opencv: 'cv2.contourArea · cv2.arcLength · cv2.moments',
    what: 'Every surviving object is outlined and measured: area, perimeter, circularity and centroid.',
    why: 'These numbers are the scientific output — a table a researcher can export, compare and review.',
    how: 'Boundaries are traced pixel-by-pixel, simplified to polygons, and the formulas below are applied.',
  },
];

export const STAGE_BY_ID = Object.fromEntries(STAGES.map((s) => [s.id, s])) as Record<PipelineStageId, StageInfo>;

export const MEASUREMENT_FORMULAS = [
  { name: 'Area', formula: 'A = number of pixels inside the object', note: 'reported in px² unless calibrated' },
  { name: 'Perimeter', formula: 'P = length of the detected boundary', note: 'sum of polygon edge lengths' },
  { name: 'Circularity', formula: 'C = 4πA / P²', note: '1 = perfect circle, lower = elongated/irregular' },
  { name: 'Centroid', formula: '(x̄, ȳ) = geometric centre', note: 'mean pixel position' },
];

export const ACCENT_CLASSES: Record<string, { text: string; border: string; bg: string; ring: string }> = {
  cyan: { text: 'text-emerald-900', border: 'border-emerald-800/25', bg: 'bg-[var(--sage)]', ring: 'ring-1 ring-emerald-800/20' },
  violet: { text: 'text-violet-900', border: 'border-violet-800/25', bg: 'bg-[var(--lilac)]', ring: 'ring-1 ring-violet-800/20' },
  pink: { text: 'text-rose-900', border: 'border-rose-800/25', bg: 'bg-[var(--clay)]', ring: 'ring-1 ring-rose-800/20' },
  lime: { text: 'text-lime-900', border: 'border-lime-800/25', bg: 'bg-[var(--sage)]', ring: 'ring-1 ring-lime-800/20' },
  slate: { text: 'text-foreground', border: 'border-border', bg: 'bg-[var(--sand)]', ring: 'ring-1 ring-primary/20' },
};
