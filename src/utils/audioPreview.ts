import {
  ElectricPiano,
  Mellotron,
  Reverb,
  Smolken,
  Soundfont,
  SplendidGrandPiano,
  Versilian,
} from 'smplr';
import type { SkySheetDoc } from '../types';

const SKY_DIATONIC_OFFSETS = [0, 2, 4, 5, 7, 9, 11, 12, 14, 16, 17, 19, 21, 23, 24];
const SKY_KEY_RE = /(?:\d+)?Key(\d+)/;

export type PreviewInstrument =
  | 'piano'
  | 'grand_piano'
  | 'harp'
  | 'kalimba'
  | 'winter_piano'
  | 'lithophone'
  | 'guitar'
  | 'lute'
  | 'ukulele'
  | 'electric_guitar'
  | 'violin'
  | 'flute'
  | 'pan_flute'
  | 'vessel_flute'
  | 'harmonica'
  | 'saxophone'
  | 'horn'
  | 'bugle'
  | 'cello'
  | 'bass'
  | 'contrabass'
  | 'handpan'
  | 'aurora_voice'
  | 'bells';

export type PreviewPlayMode = 'quick_tap' | 'short_hold' | 'full_sustain';

export const PREVIEW_INSTRUMENTS: Array<{ id: PreviewInstrument; label: string; group: string }> = [
  { id: 'piano', label: 'Piano (C4–C6)', group: 'Keys' },
  { id: 'grand_piano', label: 'Grand Piano (C4–C6)', group: 'Keys' },
  { id: 'winter_piano', label: 'Winter Piano (C5–C7)', group: 'High' },
  { id: 'lithophone', label: 'Lithophone (C5–C7)', group: 'High' },
  { id: 'harp', label: 'Harp (C4–C6)', group: 'Plucked' },
  { id: 'guitar', label: 'Guitar (C3–C5)', group: 'Plucked' },
  { id: 'lute', label: 'Lute (C3–C5)', group: 'Plucked' },
  { id: 'ukulele', label: 'Ukulele (C3–C5)', group: 'Plucked' },
  { id: 'kalimba', label: 'Kalimba (C4–C6)', group: 'Plucked' },
  { id: 'electric_guitar', label: 'Electric Guitar (C3–C5 · Sustain)', group: 'Electric' },
  { id: 'violin', label: 'Violin (C4–C6 · Sustain)', group: 'Bowed' },
  { id: 'cello', label: 'Cello (C2–C4 · Sustain)', group: 'Bass' },
  { id: 'bass', label: 'Bass (C2–C4)', group: 'Bass' },
  { id: 'contrabass', label: 'Contrabass (C2–C4 · Sustain)', group: 'Bass' },
  { id: 'flute', label: 'Flute (C4–C6 · Sustain)', group: 'Wind' },
  { id: 'pan_flute', label: 'Pan Flute (C4–C6 · Sustain)', group: 'Wind' },
  { id: 'vessel_flute', label: 'Vessel Flute / Ocarina (C4–C6)', group: 'Wind' },
  { id: 'harmonica', label: 'Harmonica (C4–C6 · Sustain)', group: 'Wind' },
  { id: 'saxophone', label: 'Saxophone (C4–C6 · Sustain)', group: 'Wind' },
  { id: 'horn', label: 'Horn (C3–C5 · Sustain)', group: 'Wind' },
  { id: 'bugle', label: 'Bugle (C4–C6)', group: 'Wind' },
  { id: 'handpan', label: 'Handpan (8-Key)', group: 'Special' },
  { id: 'aurora_voice', label: 'AURORA Voice (Sustain)', group: 'Special' },
  { id: 'bells', label: 'Bells (Chime)', group: 'Special' },
];

type StudioSpec =
  | { engine: 'splendid' }
  | { engine: 'versilian'; name: string }
  | { engine: 'mellotron'; name: string }
  | { engine: 'smolken'; name: string }
  | { engine: 'epiano'; name: string }
  | { engine: 'soundfont'; name: string };

const STUDIO_INSTRUMENT_MAP: Record<PreviewInstrument, StudioSpec> = {
  piano: { engine: 'splendid' },
  grand_piano: { engine: 'versilian', name: 'Chordophones/Zithers/Grand Piano, Steinway B' },
  winter_piano: { engine: 'versilian', name: 'Chordophones/Zithers/Upright Piano, Yamaha' },
  lithophone: { engine: 'versilian', name: 'Idiophones/Struck Idiophones/Marimba' },
  harp: { engine: 'versilian', name: 'Chordophones/Composite Chordophones/Concert Harp' },
  guitar: { engine: 'soundfont', name: 'acoustic_guitar_nylon' },
  lute: { engine: 'versilian', name: 'Chordophones/Composite Chordophones/Folk Harp' },
  ukulele: { engine: 'soundfont', name: 'acoustic_guitar_nylon' },
  kalimba: { engine: 'versilian', name: 'Idiophones/Plucked Idiophones/Kalimba, Kenya' },
  electric_guitar: { engine: 'soundfont', name: 'electric_guitar_clean' },
  violin: { engine: 'mellotron', name: 'MKII VIOLINS' },
  cello: { engine: 'mellotron', name: 'TRON CELLO' },
  bass: { engine: 'smolken', name: 'Pizzicato' },
  contrabass: { engine: 'smolken', name: 'Arco' },
  flute: { engine: 'mellotron', name: 'TRON FLUTE' },
  pan_flute: { engine: 'versilian', name: 'Aerophones/Edge-blown Aerophones/Baroque Alto Recorder - SusVib' },
  vessel_flute: { engine: 'versilian', name: 'Aerophones/Edge-blown Aerophones/Ocarina, Typical - SusVib' },
  harmonica: { engine: 'versilian', name: 'Aerophones/Free Aerophones/Harmonica-Hohner-Special20-C - Normal' },
  saxophone: { engine: 'versilian', name: 'Aerophones/Reed Aerophones/Tenor Saxophone - Vibrato' },
  horn: { engine: 'soundfont', name: 'french_horn' },
  bugle: { engine: 'mellotron', name: 'CHMB TRUMPET' },
  handpan: { engine: 'versilian', name: 'Idiophones/Struck Idiophones/Vibraphone - Soft Mallets' },
  aurora_voice: { engine: 'mellotron', name: '8VOICE CHOIR' },
  bells: { engine: 'versilian', name: 'Idiophones/Struck Idiophones/Hand Bells, Nepalese' },
};

export function mapCatalogInstrumentToPreview(name: string): PreviewInstrument {
  const norm = name.trim().toLowerCase().replace(/\s+/g, '_');
  const valid = new Set<string>(PREVIEW_INSTRUMENTS.map((i) => i.id));
  if (valid.has(norm)) return norm as PreviewInstrument;
  return 'piano';
}

interface ParsedNote {
  timeMs: number;
  durationMs: number;
  slot: number;
}

const OCTAVE_SHIFT: Record<PreviewInstrument, number> = {
  piano: 0,
  grand_piano: 0,
  harp: 0,
  kalimba: 0,
  winter_piano: 12,
  lithophone: 12,
  guitar: -12,
  lute: -12,
  ukulele: -12,
  electric_guitar: -12,
  violin: 0,
  flute: 0,
  pan_flute: 0,
  vessel_flute: 0,
  harmonica: 0,
  saxophone: 0,
  horn: -12,
  bugle: 0,
  cello: -12,
  bass: 0,
  contrabass: 0,
  handpan: 0,
  aurora_voice: 0,
  bells: 0,
};

const SUSTAIN_CAPABLE = new Set<PreviewInstrument>([
  'electric_guitar',
  'violin',
  'cello',
  'contrabass',
  'flute',
  'pan_flute',
  'vessel_flute',
  'harmonica',
  'saxophone',
  'horn',
  'aurora_voice',
]);

interface PlayableInstrument {
  load: Promise<unknown>;
  start: (opts: { note: number; time?: number; duration?: number; velocity?: number }) => unknown;
  stop: () => void;
  output?: { addEffect?: (name: string, effect: unknown, mix: number) => void };
}

const SKY_NATIVE_WAV_INSTRUMENTS = new Set<PreviewInstrument>(['piano', 'harp', 'guitar', 'flute', 'violin']);

type NativeFamily = 'piano' | 'harp' | 'guitar' | 'flute' | 'violin';

const FAMILY_WAV_FALLBACK: Record<PreviewInstrument, { family: NativeFamily; semitones: number; lowpassHz?: number }> = {
  piano: { family: 'piano', semitones: 0 },
  grand_piano: { family: 'piano', semitones: 0 },
  winter_piano: { family: 'piano', semitones: 12 },
  lithophone: { family: 'piano', semitones: 12, lowpassHz: 3200 },
  harp: { family: 'harp', semitones: 0 },
  kalimba: { family: 'harp', semitones: 0, lowpassHz: 2600 },
  lute: { family: 'harp', semitones: -5 },
  handpan: { family: 'harp', semitones: -5, lowpassHz: 1800 },
  bells: { family: 'harp', semitones: 12 },
  guitar: { family: 'guitar', semitones: 0 },
  ukulele: { family: 'guitar', semitones: 5 },
  electric_guitar: { family: 'guitar', semitones: 0 },
  bass: { family: 'guitar', semitones: -12, lowpassHz: 650 },
  contrabass: { family: 'violin', semitones: -12, lowpassHz: 600 },
  violin: { family: 'violin', semitones: 0 },
  cello: { family: 'violin', semitones: -12, lowpassHz: 900 },
  flute: { family: 'flute', semitones: 0 },
  pan_flute: { family: 'flute', semitones: 0, lowpassHz: 2200 },
  vessel_flute: { family: 'flute', semitones: -5, lowpassHz: 1800 },
  harmonica: { family: 'flute', semitones: 0 },
  saxophone: { family: 'flute', semitones: -5, lowpassHz: 2000 },
  bugle: { family: 'flute', semitones: 0 },
  horn: { family: 'flute', semitones: -12, lowpassHz: 1100 },
  aurora_voice: { family: 'flute', semitones: 0, lowpassHz: 2400 },
};

export interface AudioAuthSession {
  baseUrl: string;
  token: string;
}

export class WebSkyAudioPlayer {
  private ctx: AudioContext | null = null;
  private reverb: Reverb | null = null;
  private session: AudioAuthSession | null = null;
  private notes: ParsedNote[] = [];
  private totalDurationMs = 0;
  private playing = false;
  private speed = 1.0;
  private pitchLevel = 0;
  private instrument: PreviewInstrument = 'piano';
  private playMode: PreviewPlayMode = 'short_hold';
  private positionMs = 0;
  private anchorPerfMs = 0;
  private nextIdx = 0;
  private playGen = 0;
  private timerId: number | null = null;
  private activeNodes = new Set<AudioScheduledSourceNode>();
  private loadingWav = new Map<PreviewInstrument, Promise<Array<AudioBuffer | null> | null>>();
  private readyWav = new Map<PreviewInstrument, Array<AudioBuffer | null>>();
  private loadingInst = new Map<PreviewInstrument, Promise<PlayableInstrument | null>>();
  private readyInst = new Map<PreviewInstrument, PlayableInstrument>();
  private onProgress: ((posMs: number, playing: boolean) => void) | null = null;

  setSession(session: AudioAuthSession | null): void {
    this.session = session;
  }

  load(doc: SkySheetDoc, onProgress: (posMs: number, playing: boolean) => void): { durationMs: number; pitchLevel: number } {
    this.stop();
    this.onProgress = onProgress;
    this.pitchLevel = typeof doc.pitchLevel === 'number' ? ((doc.pitchLevel % 12) + 12) % 12 : 0;
    const raw = doc.songNotes || doc.notes || [];
    const temp: Array<{ timeMs: number; slot: number; explicitDur: number | null }> = [];
    for (const item of raw) {
      const m = SKY_KEY_RE.exec(String(item.key || ''));
      const slot = m ? Number(m[1]) : -1;
      if (slot < 0 || slot > 14 || typeof item.time !== 'number') continue;
      const dur = typeof item.durationMs === 'number' && item.durationMs > 0 ? item.durationMs : null;
      temp.push({ timeMs: Math.max(0, item.time), slot, explicitDur: dur });
    }
    temp.sort((a, b) => a.timeMs - b.timeMs);

    // Estimate gap-based duration matching Android SheetParser.kt when durationMs is absent
    const uniqueTimes = Array.from(new Set(temp.map((n) => n.timeMs)));
    const gapByTime = new Map<number, number>();
    for (let i = 0; i < uniqueTimes.length; i++) {
      const t = uniqueTimes[i];
      const next = i + 1 < uniqueTimes.length ? uniqueTimes[i + 1] : t + 500;
      gapByTime.set(t, Math.max(80, Math.round((next - t) * 0.85)));
    }

    this.notes = temp.map((n) => ({
      timeMs: n.timeMs,
      slot: n.slot,
      durationMs: Math.min(n.explicitDur ?? gapByTime.get(n.timeMs) ?? 380, 5000),
    }));
    this.totalDurationMs = this.notes.length
      ? this.notes[this.notes.length - 1].timeMs + this.notes[this.notes.length - 1].durationMs
      : 0;
    this.positionMs = 0;
    this.nextIdx = 0;
    onProgress(0, false);
    return { durationMs: this.totalDurationMs, pitchLevel: this.pitchLevel };
  }

  private ensureSkyWavFamily(family: NativeFamily): Promise<Array<AudioBuffer | null> | null> {
    const ctx = this.ctx;
    const sess = this.session;
    if (!ctx || !sess) return Promise.resolve(null);
    const cached = this.readyWav.get(family);
    if (cached) return Promise.resolve(cached);
    const existing = this.loadingWav.get(family);
    if (existing) return existing;

    const promise = (async () => {
      try {
        const buffers = await Promise.all(
          Array.from({ length: 15 }, async (_, slot) => {
            const res = await fetch(`${sess.baseUrl}/files/instruments/${family}/${slot}.wav`, {
              headers: { Authorization: `Bearer ${sess.token}` },
            });
            if (!res.ok) return null;
            const arr = await res.arrayBuffer();
            return ctx.decodeAudioData(arr);
          }),
        );
        if (buffers.some(Boolean)) {
          this.readyWav.set(family, buffers);
          return buffers;
        }
        return null;
      } catch {
        return null;
      }
    })();
    this.loadingWav.set(family, promise);
    return promise;
  }

  private ensureStudioInstrument(inst: PreviewInstrument): Promise<PlayableInstrument | null> {
    const ctx = this.ctx;
    if (!ctx) return Promise.resolve(null);
    const cached = this.readyInst.get(inst);
    if (cached) return Promise.resolve(cached);
    const existing = this.loadingInst.get(inst);
    if (existing) return existing;

    const spec = STUDIO_INSTRUMENT_MAP[inst];
    const promise = (async () => {
      try {
        let player: PlayableInstrument;
        if (spec.engine === 'splendid') {
          player = new SplendidGrandPiano(ctx, { volume: 105 }) as unknown as PlayableInstrument;
        } else if (spec.engine === 'versilian') {
          player = new Versilian(ctx, { instrument: spec.name, volume: 105 }) as unknown as PlayableInstrument;
        } else if (spec.engine === 'mellotron') {
          player = new Mellotron(ctx, { instrument: spec.name, volume: 95 }) as unknown as PlayableInstrument;
        } else if (spec.engine === 'smolken') {
          player = new Smolken(ctx, { instrument: spec.name, volume: 110 }) as unknown as PlayableInstrument;
        } else if (spec.engine === 'epiano') {
          player = new ElectricPiano(ctx, { instrument: spec.name, volume: 100 }) as unknown as PlayableInstrument;
        } else {
          player = new Soundfont(ctx, { instrument: spec.name, kit: 'MusyngKite', volume: 105 }) as unknown as PlayableInstrument;
        }
        await player.load;
        if (!this.reverb) this.reverb = new Reverb(ctx);
        player.output?.addEffect?.('reverb', this.reverb, 0.22);
        this.readyInst.set(inst, player);
        return player;
      } catch {
        return null;
      }
    })();
    this.loadingInst.set(inst, promise);
    return promise;
  }

  setInstrument(inst: PreviewInstrument): void {
    this.instrument = inst;
    const fam = FAMILY_WAV_FALLBACK[inst].family;
    if (this.session) void this.ensureSkyWavFamily(fam);
    if (!SKY_NATIVE_WAV_INSTRUMENTS.has(inst)) {
      void this.ensureStudioInstrument(inst);
    }
  }

  setPitchLevel(pl: number): void {
    this.pitchLevel = ((pl % 12) + 12) % 12;
  }

  setPlayMode(mode: PreviewPlayMode): void {
    this.playMode = mode;
  }

  setSpeed(s: number): void {
    if (this.playing) {
      this.positionMs = this.currentPositionMs();
      this.anchorPerfMs = performance.now();
    }
    this.speed = Math.max(0.5, Math.min(2.0, s));
  }

  currentPositionMs(): number {
    if (!this.playing) return this.positionMs;
    return Math.min(this.totalDurationMs, this.positionMs + (performance.now() - this.anchorPerfMs) * this.speed);
  }

  warmup(): void {
    if (!this.ctx) this.ctx = new AudioContext();
    if (this.ctx.state === 'suspended') void this.ctx.resume();
    const fam = FAMILY_WAV_FALLBACK[this.instrument].family;
    if (this.session) void this.ensureSkyWavFamily(fam);
    if (!SKY_NATIVE_WAV_INSTRUMENTS.has(this.instrument)) {
      void this.ensureStudioInstrument(this.instrument);
    }
  }

  async play(): Promise<void> {
    if (!this.notes.length || this.playing) return;
    this.warmup();
    const myGen = ++this.playGen;
    const fam = FAMILY_WAV_FALLBACK[this.instrument].family;
    if (SKY_NATIVE_WAV_INSTRUMENTS.has(this.instrument) && this.session) {
      if (!this.readyWav.has(fam)) {
        await Promise.race([
          this.ensureSkyWavFamily(fam),
          new Promise<null>((resolve) => window.setTimeout(() => resolve(null), 10000)),
        ]);
      }
    } else {
      // Load fast R2 family WAVs in parallel as instant zero-tintin guarantee, and give studio sampler up to 3.5s
      const wavPromise = this.session ? this.ensureSkyWavFamily(fam) : Promise.resolve(null);
      const studioPromise = !this.readyInst.has(this.instrument)
        ? Promise.race([
            this.ensureStudioInstrument(this.instrument),
            new Promise<null>((resolve) => window.setTimeout(() => resolve(null), 3500)),
          ])
        : Promise.resolve(this.readyInst.get(this.instrument) ?? null);
      await Promise.all([wavPromise, studioPromise]);
    }
    if (myGen !== this.playGen) return;
    if (this.ctx && this.ctx.state === 'suspended') {
      await this.ctx.resume().catch(() => undefined);
    }
    if (myGen !== this.playGen) return;
    if (this.positionMs >= this.totalDurationMs) {
      this.positionMs = 0;
      this.nextIdx = 0;
    }
    this.nextIdx = this.notes.findIndex((n) => n.timeMs >= this.positionMs);
    if (this.nextIdx < 0) this.nextIdx = this.notes.length;
    this.playing = true;
    this.anchorPerfMs = performance.now();
    this.tick();
  }

  pause(): void {
    this.playGen += 1;
    if (!this.playing) return;
    this.positionMs = this.currentPositionMs();
    this.playing = false;
    this.clearTimer();
    this.silenceActive();
    this.onProgress?.(this.positionMs, false);
  }

  seek(ms: number): void {
    const wasPlaying = this.playing;
    if (wasPlaying) this.pause();
    this.positionMs = Math.max(0, Math.min(this.totalDurationMs, ms));
    this.nextIdx = this.notes.findIndex((n) => n.timeMs >= this.positionMs);
    if (this.nextIdx < 0) this.nextIdx = this.notes.length;
    this.onProgress?.(this.positionMs, false);
    if (wasPlaying) this.play();
  }

  stop(): void {
    this.playGen += 1;
    this.playing = false;
    this.clearTimer();
    this.silenceActive();
    this.positionMs = 0;
    this.nextIdx = 0;
    this.onProgress?.(0, false);
  }

  private clearTimer(): void {
    if (this.timerId !== null) {
      window.clearTimeout(this.timerId);
      this.timerId = null;
    }
  }

  private silenceActive(): void {
    for (const inst of this.readyInst.values()) {
      try {
        inst.stop();
      } catch {
        // ignore
      }
    }
    for (const node of this.activeNodes) {
      try {
        node.stop();
      } catch {
        // ignore
      }
    }
    this.activeNodes.clear();
  }

  private triggerNote(slot: number, delaySec: number, rawDurSec: number): void {
    const ctx = this.ctx;
    if (!ctx) return;

    const midi = 60 + this.pitchLevel + SKY_DIATONIC_OFFSETS[slot] + OCTAVE_SHIFT[this.instrument];
    const freq = 440 * Math.pow(2, (midi - 69) / 12);
    const startAt = ctx.currentTime + Math.max(0, delaySec);

    const isSustainInst = SUSTAIN_CAPABLE.has(this.instrument);
    let holdSec = rawDurSec;
    if (this.playMode === 'quick_tap') holdSec = Math.min(0.14, rawDurSec);
    else if (this.playMode === 'short_hold') holdSec = Math.min(0.45, Math.max(0.16, rawDurSec));
    else holdSec = Math.max(0.25, rawDurSec);

    const isNativeExact = SKY_NATIVE_WAV_INSTRUMENTS.has(this.instrument);
    const famSpec = FAMILY_WAV_FALLBACK[this.instrument];
    const studioInst = this.readyInst.get(this.instrument);

    // 1. Exact native Sky WAV for core 5 instruments (piano, harp, guitar, flute, violin)
    // 2. Studio sample for extended instruments when loaded
    // 3. Family Sky WAV fallback (never falls back to tinny oscillator when WAVs are available!)
    if (!isNativeExact && studioInst) {
      const sampleDur = isSustainInst || this.playMode === 'full_sustain'
        ? Math.max(0.28, holdSec + 0.18)
        : Math.max(0.24, Math.min(0.7, holdSec + 0.28));
      studioInst.start({ note: midi, time: startAt, duration: sampleDur, velocity: 96 });
      return;
    }

    const wavs = this.readyWav.get(famSpec.family);
    const wavBuf = wavs ? wavs[slot] : null;
    if (wavBuf) {
      const src = ctx.createBufferSource();
      const gain = ctx.createGain();
      src.buffer = wavBuf;
      const signedPitch = this.pitchLevel > 6 ? this.pitchLevel - 12 : this.pitchLevel;
      const totalSemis = signedPitch + (isNativeExact ? 0 : famSpec.semitones);
      src.playbackRate.setValueAtTime(Math.pow(2, totalSemis / 12), startAt);
      const dur = isSustainInst || this.playMode === 'full_sustain'
        ? Math.max(0.28, holdSec)
        : this.playMode === 'quick_tap'
          ? Math.min(0.24, Math.max(0.12, holdSec))
          : Math.min(0.8, Math.max(0.25, holdSec));
      const releaseTail = isSustainInst ? 0.22 : 0.45;
      gain.gain.setValueAtTime(0.95, startAt);
      gain.gain.setValueAtTime(0.95, startAt + dur);
      gain.gain.exponentialRampToValueAtTime(0.001, startAt + dur + releaseTail);
      src.connect(gain);
      if (famSpec.lowpassHz) {
        const lp = ctx.createBiquadFilter();
        lp.type = 'lowpass';
        lp.frequency.setValueAtTime(famSpec.lowpassHz, startAt);
        gain.connect(lp);
        lp.connect(ctx.destination);
      } else {
        gain.connect(ctx.destination);
      }
      src.start(startAt);
      src.stop(startAt + dur + releaseTail + 0.04);
      this.activeNodes.add(src);
      src.onended = () => this.activeNodes.delete(src);
      return;
    }

    const osc = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();

    let attack = 0.012;
    let peak = 0.16;
    let sustainLevel = peak * 0.4;
    let release = 0.22;

    if (this.instrument === 'violin' || this.instrument === 'cello') {
      osc.type = 'sawtooth';
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(this.instrument === 'cello' ? 950 : 2100, startAt);
      attack = 0.06;
      peak = 0.13;
      sustainLevel = peak * 0.85;
      release = 0.2;
    } else if (this.instrument === 'flute' || this.instrument === 'pan_flute' || this.instrument === 'aurora_voice') {
      osc.type = 'sine';
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(2400, startAt);
      attack = this.instrument === 'aurora_voice' ? 0.09 : 0.045;
      peak = 0.17;
      sustainLevel = peak * 0.88;
      release = 0.25;
    } else if (this.instrument === 'saxophone' || this.instrument === 'horn' || this.instrument === 'harmonica') {
      osc.type = 'sawtooth';
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(this.instrument === 'horn' ? 900 : 1500, startAt);
      attack = 0.035;
      peak = 0.12;
      sustainLevel = peak * 0.8;
      release = 0.18;
    } else if (this.instrument === 'electric_guitar') {
      osc.type = 'sawtooth';
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(1800, startAt);
      attack = 0.008;
      peak = 0.14;
      sustainLevel = peak * 0.65;
      release = 0.28;
    } else if (this.instrument === 'harp' || this.instrument === 'guitar' || this.instrument === 'lute' || this.instrument === 'ukulele') {
      osc.type = 'triangle';
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(this.instrument === 'guitar' ? 1600 : 2800, startAt);
      attack = 0.006;
      peak = 0.18;
      sustainLevel = peak * 0.18;
      release = 0.35;
    } else if (this.instrument === 'kalimba' || this.instrument === 'bells' || this.instrument === 'lithophone') {
      osc.type = 'triangle';
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(1900, startAt);
      attack = 0.006;
      peak = 0.16;
      sustainLevel = peak * 0.2;
      release = this.instrument === 'bells' ? 0.5 : 0.26;
    } else {
      // Warm fallback when offline
      osc.type = 'triangle';
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(this.instrument === 'bass' ? 750 : 1500, startAt);
      attack = 0.01;
      peak = 0.16;
      sustainLevel = peak * 0.35;
      release = this.instrument === 'grand_piano' ? 0.45 : 0.28;
    }

    osc.frequency.setValueAtTime(freq, startAt);
    gain.gain.setValueAtTime(0.0001, startAt);
    gain.gain.linearRampToValueAtTime(peak, startAt + attack);

    const endHold = startAt + attack + (isSustainInst || this.playMode === 'full_sustain' ? holdSec : Math.min(0.25, holdSec));
    gain.gain.linearRampToValueAtTime(sustainLevel, endHold);
    gain.gain.exponentialRampToValueAtTime(0.0001, endHold + release);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    osc.start(startAt);
    osc.stop(endHold + release + 0.03);
    this.activeNodes.add(osc);
    osc.onended = () => this.activeNodes.delete(osc);
  }

  private tick = (): void => {
    if (!this.playing) return;
    const nowPos = this.currentPositionMs();
    const lookaheadMs = 120 * this.speed;
    while (this.nextIdx < this.notes.length && this.notes[this.nextIdx].timeMs <= nowPos + lookaheadMs) {
      const n = this.notes[this.nextIdx];
      const delaySec = (n.timeMs - nowPos) / 1000 / this.speed;
      const durSec = n.durationMs / 1000 / this.speed;
      this.triggerNote(n.slot, delaySec, durSec);
      this.nextIdx += 1;
    }
    this.onProgress?.(nowPos, true);
    if (nowPos >= this.totalDurationMs) {
      this.playing = false;
      this.positionMs = this.totalDurationMs;
      this.onProgress?.(this.totalDurationMs, false);
      return;
    }
    this.timerId = window.setTimeout(this.tick, 40);
  };
}
