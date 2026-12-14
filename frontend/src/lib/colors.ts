export type RGB = [number, number, number];

export function hslToRgb(h: number, s: number, l: number): RGB {
  const c = (1 - Math.abs(2 * l - 1)) * s;
  const hp = (((h % 360) + 360) % 360) / 60;
  const x = c * (1 - Math.abs((hp % 2) - 1));
  const [r, g, b] = hp < 1 ? [c, x, 0] : hp < 2 ? [x, c, 0] : hp < 3 ? [0, c, x] : hp < 4 ? [0, x, c] : hp < 5 ? [x, 0, c] : [c, 0, x];
  const m = l - c / 2;
  return [Math.round((r + m) * 255), Math.round((g + m) * 255), Math.round((b + m) * 255)];
}

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

/** Piecewise colour ramp. t in 0..1 */
export function ramp(stops: RGB[], t: number): RGB {
  const x = Math.min(1, Math.max(0, t)) * (stops.length - 1);
  const i = Math.min(stops.length - 2, Math.floor(x));
  const f = x - i;
  return [lerp(stops[i][0], stops[i + 1][0], f), lerp(stops[i][1], stops[i + 1][1], f), lerp(stops[i][2], stops[i + 1][2], f)].map(Math.round) as RGB;
}

export const VIRIDIS: RGB[] = [[68, 1, 84], [59, 82, 139], [33, 145, 140], [94, 201, 98], [253, 231, 37]];
/** red → amber → green, used for confidence */
export const TRAFFIC: RGB[] = [[244, 63, 94], [251, 191, 36], [52, 211, 153]];
export const COOL: RGB[] = [[34, 211, 238], [139, 92, 246], [244, 114, 182]];

export const rgbCss = ([r, g, b]: RGB, a = 1) => `rgba(${r},${g},${b},${a})`;
export const rgbHex = ([r, g, b]: RGB) => '#' + [r, g, b].map((v) => v.toString(16).padStart(2, '0')).join('');

/** golden-angle hue per label so neighbouring regions get clearly different colours */
export const labelColor = (label: number): RGB => hslToRgb((label * 137.508) % 360, 0.72, 0.58);
