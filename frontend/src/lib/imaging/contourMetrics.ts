/**
 * Calculates polygon area using the Shoelace formula (px²).
 */
export function calculateShoelaceArea(contour: Array<[number, number]>): number {
  const n = contour.length;
  if (n < 3) return 0;
  let sum = 0;
  for (let i = 0; i < n; i++) {
    const [x1, y1] = contour[i];
    const [x2, y2] = contour[(i + 1) % n];
    sum += x1 * y2 - x2 * y1;
  }
  return Math.abs(sum) / 2;
}

/**
 * Calculates Euclidean polygon perimeter (px).
 */
export function calculatePerimeter(contour: Array<[number, number]>): number {
  const n = contour.length;
  if (n < 3) return 0;
  let perimeter = 0;
  for (let i = 0; i < n; i++) {
    const [x1, y1] = contour[i];
    const [x2, y2] = contour[(i + 1) % n];
    perimeter += Math.hypot(x2 - x1, y2 - y1);
  }
  return perimeter;
}

/**
 * Calculates isoperimetric circularity: C = 4π * Area / Perimeter².
 * Perfect circle is 1.0; elongated/irregular shapes approach 0.
 */
export function calculateCircularity(area: number, perimeter: number): number {
  if (perimeter <= 0 || area <= 0) return 0;
  const c = (4 * Math.PI * area) / (perimeter * perimeter);
  return Math.min(1.0, Math.round(c * 1000) / 1000);
}

/**
 * Calculates polygon centroid.
 */
export function calculateCentroid(contour: Array<[number, number]>): { x: number; y: number } {
  const n = contour.length;
  if (n < 3) return { x: 0, y: 0 };
  let signedArea = 0;
  let cx = 0;
  let cy = 0;

  for (let i = 0; i < n; i++) {
    const [x0, y0] = contour[i];
    const [x1, y1] = contour[(i + 1) % n];
    const a = x0 * y1 - x1 * y0;
    signedArea += a;
    cx += (x0 + x1) * a;
    cy += (y0 + y1) * a;
  }

  signedArea *= 0.5;
  if (Math.abs(signedArea) < 1e-5) {
    // Fallback to average vertex
    const sumX = contour.reduce((acc, p) => acc + p[0], 0);
    const sumY = contour.reduce((acc, p) => acc + p[1], 0);
    return { x: Math.round(sumX / n), y: Math.round(sumY / n) };
  }

  cx /= 6 * signedArea;
  cy /= 6 * signedArea;
  return { x: Math.round(cx), y: Math.round(cy) };
}

/**
 * Calculates Axis-Aligned Bounding Box.
 */
export function calculateBoundingBox(contour: Array<[number, number]>): {
  x: number;
  y: number;
  width: number;
  height: number;
} {
  if (contour.length === 0) return { x: 0, y: 0, width: 0, height: 0 };
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;

  for (const [x, y] of contour) {
    if (x < minX) minX = x;
    if (x > maxX) maxX = x;
    if (y < minY) minY = y;
    if (y > maxY) maxY = y;
  }

  return {
    x: Math.round(minX),
    y: Math.round(minY),
    width: Math.round(maxX - minX),
    height: Math.round(maxY - minY),
  };
}

