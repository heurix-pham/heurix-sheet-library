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
  | 'harmonica'
  | 'saxophone'
  | 'horn'
  | 'cello'
  | 'bass'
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
  { id: 'ukulele', label: 'Ukulele (C4–C6)', group: 'Plucked' },
  { id: 'kalimba', label: 'Kalimba (C4–C6)', group: 'Plucked' },
  { id: 'electric_guitar', label: 'Electric Guitar (C3–C5 · Sustain)', group: 'Sustain' },
  { id: 'violin', label: 'Violin (C4–C6 · Sustain)', group: 'Bowed' },
  { id: 'cello', label: 'Cello (C2–C4 · Sustain)', group: 'Bass' },
  { id: 'bass', label: 'Bass / Contrabass (C2–C4)', group: 'Bass' },
  { id: 'flute', label: 'Flute (C4–C6 · Sustain)', group: 'Wind' },
  { id: 'pan_flute', label: 'Pan Flute (C4–C6 · Sustain)', group: 'Wind' },
  { id: 'harmonica', label: 'Harmonica (C4–C6 · Sustain)', group: 'Wind' },
  { id: 'saxophone', label: 'Saxophone (C4–C6 · Sustain)', group: 'Wind' },
  { id: 'horn', label: 'Horn (C3–C5 · Sustain)', group: 'Wind' },
  { id: 'aurora_voice', label: 'AURORA Voice (Sustain)', group: 'Special' },
  { id: 'bells', label: 'Bells (Chime)', group: 'Special' },
];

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
  ukulele: 0,
  electric_guitar: -12,
  violin: 0,
  flute: 0,
  pan_flute: 0,
  harmonica: 0,
  saxophone: 0,
  horn: -12,
  cello: -24,
  bass: -24,
  aurora_voice: 0,
  bells: 0,
};

const SUSTAIN_CAPABLE = new Set<PreviewInstrument>([
  'electric_guitar',
  'violin',
  'cello',
  'flute',
  'pan_flute',
  'harmonica',
  'saxophone',
  'horn',
  'aurora_voice',
]);

export class WebSkyAudioPlayer {
  private ctx: AudioContext | null = null;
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
  private timerId: number | null = null;
  private activeNodes = new Set<AudioScheduledSourceNode>();
  private onProgress: ((posMs: number, playing: boolean) => void) | null = null;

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

  setInstrument(inst: PreviewInstrument): void {
    this.instrument = inst;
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
  }

  play(): void {
    if (!this.notes.length || this.playing) return;
    this.warmup();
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
      osc.type = 'sine';
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(4200, startAt);
      attack = 0.004;
      peak = 0.2;
      sustainLevel = peak * 0.15;
      release = this.instrument === 'bells' ? 0.55 : 0.28;
    } else {
      // piano, grand_piano, winter_piano, bass
      osc.type = 'triangle';
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(this.instrument === 'bass' ? 850 : 2600, startAt);
      attack = 0.008;
      peak = 0.18;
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
