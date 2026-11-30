export interface IndexEntry {
  h: string;        // content hash
  t: string;        // title
  g: number;        // tier code: 0=Free, 1=Premium, 2=Unknown, 3=Other
  nat: number;      // 1=native Sky COTL, 0=MIDI 15-key
  tg: number;       // tag index in manifest.tags
  k: number;        // pitchLevel 0..11
  n: number;        // notes_count
  d: number;        // duration_sec
  nps: number;      // notes per second
  mp: number;       // max_poly
  ap: number;       // avg_poly
  lil: number;      // LIL violation ratio
  sus?: number;     // explicit sustain ratio (omitted if onset-only)
  i: number;        // 24-bit instrument mask
  p: string;        // relative path on R2
}

export interface WebManifest {
  version: number;
  baseUrl: string;
  totalSongs: number;
  tierCounts: Record<string, number>;
  tierCodes: Record<string, number>;
  tags: string[];
  instruments: string[];
  freeIndex: string;
  chunks: Array<{ file: string; count: number }>;
}

export interface SkySheetNote {
  key: string;
  time: number;
  durationMs?: number;
}

export interface SkySheetDoc {
  name?: string;
  author?: string;
  arrangedBy?: string;
  bpm?: number;
  pitchLevel?: number;
  bitsPerPage?: number;
  isComposed?: boolean;
  songNotes?: SkySheetNote[];
  notes?: SkySheetNote[];
}

export type TitleLang = 'all' | 'vi' | 'en' | 'cjk';

export interface FilterState {
  query: string;
  tier: 'all' | '0' | '1' | '2';
  nativeOnly: 'all' | '1' | '0';
  titleLang: TitleLang;
  instrumentIdx: number | null;
  tagIdx: number | null;
  pitchLevel: number | null;
  difficulty: 'all' | 'easy' | 'medium' | 'hard';
  sustainMode: 'all' | 'with_dur' | 'onset_only';
  sortBy: 'relevance' | 'notes_asc' | 'notes_desc' | 'dur_asc' | 'dur_desc' | 'nps_asc';
}
