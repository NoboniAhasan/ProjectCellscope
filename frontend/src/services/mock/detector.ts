import { AnalysisParameters, CellMeasurement, QualityWarning } from '../../types';

export interface GeneratedDetectionResult {
  measurements: CellMeasurement[];
  warnings: QualityWarning[];
  maskDataUrl: string;
}

import { calculateBoundingBox, calculateCentroid, calculateCircularity, calculatePerimeter, calculateShoelaceArea } from '../../lib/imaging/contourMetrics';
export { calculateBoundingBox, calculateCentroid, calculateCircularity, calculatePerimeter, calculateShoelaceArea };

/**
 * Generates an irregular elliptical contour polygon.
 */
function generateEllipseContour(
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  angleRad: number,
  roughness: number,
  numPoints = 16,
): Array<[number, number]> {
  const points: Array<[number, number]> = [];
  const cosAngle = Math.cos(angleRad);
  const sinAngle = Math.sin(angleRad);

  for (let i = 0; i < numPoints; i++) {
    const theta = (i * 2 * Math.PI) / numPoints;
    // Add controlled roughness jitter
    const jitter = 1 + (Math.sin(i * 3) * 0.15 + (Math.random() - 0.5) * 0.1) * roughness;
    const px = rx * jitter * Math.cos(theta);
    const py = ry * jitter * Math.sin(theta);

    // Rotate and translate
    const rotX = px * cosAngle - py * sinAngle + cx;
    const rotY = px * sinAngle + py * cosAngle + cy;
    points.push([Math.round(rotX * 10) / 10, Math.round(rotY * 10) / 10]);
  }

  return points;
}

/**
 * Generates mock candidate detections respecting parameters, image dimensions, and preset.
 */
export function generateMockDetections(
  width: number,
  height: number,
  params: AnalysisParameters,
  runId: number,
): GeneratedDetectionResult {
  const measurements: CellMeasurement[] = [];
  const warnings: QualityWarning[] = [];

  // Determine target count and base dimensions based on preset and polarity
  let targetCount = 28;
  let baseRadius = 22;
  let roughness = 0.5;

  if (params.preset === 'fluorescence') {
    targetCount = params.polarity === 'bright_on_dark' ? 24 : 14;
    baseRadius = 26;
    roughness = 0.3; // rounder nuclear contours
  } else if (params.preset === 'dark_stained') {
    targetCount = params.polarity === 'dark_on_bright' ? 36 : 18;
    baseRadius = 18;
    roughness = 0.6;
  } else if (params.preset === 'low_contrast') {
    targetCount = 16;
    baseRadius = 20;
    roughness = 0.85; // more jagged, lower contrast boundaries
  }

  // Sigma reduces small fragmented count
  if (params.blurSigma > 2.5) {
    targetCount = Math.round(targetCount * 0.7);
  }

  // Generate candidate objects distributed across the canvas
  const padding = 40;
  const usableWidth = Math.max(100, width - padding * 2);
  const usableHeight = Math.max(100, height - padding * 2);

  let objectId = 1;
  const attempts = targetCount * 2;

  for (let i = 0; i < attempts && measurements.length < targetCount; i++) {
    const cx = padding + Math.random() * usableWidth;
    const cy = padding + Math.random() * usableHeight;

    // Vary size
    const sizeScale = 0.6 + Math.random() * 0.9;
    const rx = baseRadius * sizeScale;
    const ry = rx * (0.7 + Math.random() * 0.5); // some elongation
    const angle = Math.random() * Math.PI;

    const contour = generateEllipseContour(cx, cy, rx, ry, angle, roughness);
    const area = Math.round(calculateShoelaceArea(contour));

    // Filter by min/max area parameters
    if (area < params.minArea || area > params.maxArea) {
      continue;
    }

    const perimeter = Math.round(calculatePerimeter(contour) * 10) / 10;
    const circularity = calculateCircularity(area, perimeter);
    const centroid = calculateCentroid(contour);
    const bbox = calculateBoundingBox(contour);

    measurements.push({
      id: objectId++,
      runId,
      area,
      perimeter,
      circularity,
      centroid,
      bbox,
      contour,
      source: 'automated',
    });
  }

  // Derivation of post-run Quality Warnings
  if (measurements.length === 0) {
    warnings.push({
      code: 'NO_OBJECTS',
      message: 'No candidate objects were identified with current area thresholds.',
      suggestion: 'Try lowering the Min Area threshold or switching Polarity.',
      severity: 'warning',
    });
  } else if (measurements.length > 50) {
    warnings.push({
      code: 'TOO_MANY_TINY_OBJECTS',
      message: `Detected ${measurements.length} candidate objects, indicating possible over-segmentation.`,
      suggestion: 'Increase Gaussian Blur sigma or raise the Min Area filter.',
      severity: 'warning',
    });
  }

  // Create simple 1x1 black/white mask placeholder data URL
  const maskDataUrl =
    'data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" width="10" height="10"><rect width="10" height="10" fill="black"/></svg>';

  return {
    measurements,
    warnings,
    maskDataUrl,
  };
}
