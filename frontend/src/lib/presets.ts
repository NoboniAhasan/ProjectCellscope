import type { AnalysisParameters, PresetId, Polarity } from '../types';

export interface PresetInfo {
  id: PresetId;
  name: string;
  tagline: string;
  description: string;
  polarity: Polarity;
  blurSigma: number;
  minArea: number;
  maxArea: number;
  accent: string; // tailwind gradient classes
}

export const PRESETS: Record<PresetId, PresetInfo> = {
  fluorescence: {
    id: 'fluorescence',
    name: 'Fluorescence',
    tagline: 'Bright cells on a dark field',
    description: 'For DAPI/GFP-style images. Detects bright objects against a dark background.',
    polarity: 'bright_on_dark',
    blurSigma: 1.5,
    minArea: 80,
    maxArea: 20000,
    accent: 'from-cyan-400/80 to-sky-500/80',
  },
  dark_stained: {
    id: 'dark_stained',
    name: 'Dark-stained cells',
    tagline: 'Dark cells on a light field',
    description: 'For brightfield or stained slides. Detects dark objects against a light background.',
    polarity: 'dark_on_bright',
    blurSigma: 1.5,
    minArea: 80,
    maxArea: 20000,
    accent: 'from-violet-400/80 to-fuchsia-500/80',
  },
  low_contrast: {
    id: 'low_contrast',
    name: 'Low contrast',
    tagline: 'Faint, hard-to-see cells',
    description: 'Stretches contrast before detecting. Use when cells barely stand out from the background.',
    polarity: 'bright_on_dark',
    blurSigma: 2,
    minArea: 60,
    maxArea: 20000,
    accent: 'from-amber-300/80 to-rose-400/80',
  },
};

export const PRESET_LIST = Object.values(PRESETS);

export function defaultParameters(preset: PresetId): AnalysisParameters {
  const p = PRESETS[preset];
  return {
    preset,
    polarity: p.polarity,
    blurSigma: p.blurSigma,
    thresholdMethod: 'otsu',
    minArea: p.minArea,
    maxArea: p.maxArea,
    morphRadius: 1,
    splitTouching: true,
    splitSensitivity: 60,
  };
}

export const POLARITY_LABEL: Record<Polarity, string> = {
  bright_on_dark: 'Bright on dark',
  dark_on_bright: 'Dark on bright',
};
