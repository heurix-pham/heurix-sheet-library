import type { IndexEntry } from '../types';
import type { PreviewInstrument, PreviewPlayMode } from './audioPreview';
import { suggestPlayMode } from './recommender';

export interface PreviewPreferences {
  useCustom: boolean;          // false = follow sheet defaults; true = apply user custom overrides
  instrument: PreviewInstrument;
  playMode: PreviewPlayMode;
  pitchOverride: number | null; // null = use sheet's pitchLevel; 0..11 = force key
  speed: number;
}

const KEY = 'heurix_preview_prefs_v1';

export const DEFAULT_PREVIEW_PREFS: PreviewPreferences = {
  useCustom: false,
  instrument: 'piano',
  playMode: 'short_hold',
  pitchOverride: null,
  speed: 1.0,
};

export function loadPreviewPrefs(): PreviewPreferences {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return DEFAULT_PREVIEW_PREFS;
    return { ...DEFAULT_PREVIEW_PREFS, ...(JSON.parse(raw) as Partial<PreviewPreferences>) };
  } catch {
    return DEFAULT_PREVIEW_PREFS;
  }
}

export function savePreviewPrefs(prefs: PreviewPreferences): void {
  localStorage.setItem(KEY, JSON.stringify(prefs));
}

export function resolveSheetPlayMode(entry: IndexEntry, prefs: PreviewPreferences): PreviewPlayMode {
  if (prefs.useCustom) return prefs.playMode;
  const suggested = suggestPlayMode(entry);
  if (suggested === 'Quick Tap') return 'quick_tap';
  if (suggested === 'Full Sustain') return 'full_sustain';
  return 'short_hold';
}
