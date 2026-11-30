import React, { useEffect, useState } from 'react';
import { Check, Copy, Download, MapPin, Pause, Play, Sparkles, Volume2, X } from 'lucide-react';
import type { IndexEntry, SkySheetDoc } from '../types';
import { fetchSheetDoc, type AuthSession } from '../utils/api';
import {
  mapCatalogInstrumentToPreview,
  PREVIEW_INSTRUMENTS,
  type PreviewInstrument,
  type PreviewPlayMode,
  type WebSkyAudioPlayer,
} from '../utils/audioPreview';
import type { PreviewPreferences } from '../utils/previewSettings';
import {
  FREESTYLE_SPOTS,
  KEY_LOCATIONS,
  PITCH_NAMES,
  getKeyDisplay,
  scoreInstruments,
  suggestPlayMode,
} from '../utils/recommender';

interface Props {
  entry: IndexEntry;
  session: AuthSession;
  allInstruments: string[];
  player: WebSkyAudioPlayer;
  previewPrefs: PreviewPreferences;
  onUpdatePrefs: (next: PreviewPreferences) => void;
  lang: 'vi' | 'en';
  onClose: () => void;
  onDownload: (entry: IndexEntry, rawText?: string, filenameOverride?: string) => void;
}

export const SheetDetailModal: React.FC<Props> = ({
  entry,
  session,
  allInstruments,
  player,
  previewPrefs,
  onUpdatePrefs,
  lang,
  onClose,
  onDownload,
}) => {
  const [loading, setLoading] = useState(true);
  const [rawText, setRawText] = useState('');
  const [doc, setDoc] = useState<SkySheetDoc | null>(null);
  const [error, setError] = useState<string | null>(null);

  const ranked = scoreInstruments(entry, allInstruments).slice(0, 8);
  const locations = KEY_LOCATIONS[entry.k] || KEY_LOCATIONS[0];

  const [instrument, setInstrument] = useState<PreviewInstrument>(() =>
    previewPrefs.useCustom
      ? previewPrefs.instrument
      : mapCatalogInstrumentToPreview(ranked[0]?.instrument || 'Piano'),
  );
  const [playMode, setPlayMode] = useState<PreviewPlayMode>(() => {
    if (previewPrefs.useCustom) return previewPrefs.playMode;
    const suggested = suggestPlayMode(entry);
    return suggested === 'Quick Tap' ? 'quick_tap' : suggested === 'Full Sustain' ? 'full_sustain' : 'short_hold';
  });
  const [pitchLevel, setPitchLevel] = useState<number>(previewPrefs.pitchOverride ?? entry.k);
  const [speed, setSpeed] = useState(previewPrefs.speed);
  const [posMs, setPosMs] = useState(0);
  const [totalMs, setTotalMs] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    fetchSheetDoc(session, entry.p)
      .then(({ raw, doc: loadedDoc }) => {
        if (cancelled) return;
        setRawText(raw);
        setDoc(loadedDoc);
        const loaded = player.load(loadedDoc, (pos, playing) => {
          setPosMs(pos);
          setIsPlaying(playing);
        });
        const effPitch = previewPrefs.useCustom && previewPrefs.pitchOverride !== null
          ? previewPrefs.pitchOverride
          : loaded.pitchLevel;
        player.setInstrument(instrument);
        player.setPlayMode(playMode);
        player.setPitchLevel(effPitch);
        player.setSpeed(previewPrefs.useCustom ? previewPrefs.speed : 1.0);
        setTotalMs(loaded.durationMs);
        setPitchLevel(effPitch);
      })
      .catch((err) => {
        if (!cancelled) setError(err instanceof Error ? err.message : 'Failed to load');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
      player.stop();
    };
  }, [entry.p, session, player]);

  return (
    <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-end sm:items-center justify-center sm:p-4">
      <div className="w-full max-w-3xl max-h-[92vh] overflow-y-auto rounded-t-3xl sm:rounded-3xl border border-[#44475A] bg-[#282A36] shadow-2xl">
        <div className="sticky top-0 z-10 flex items-center justify-between gap-4 border-b border-[#44475A] bg-[#282A36]/95 backdrop-blur px-5 py-4">
          <div className="min-w-0">
            <h2 className="text-base sm:text-lg font-bold text-[#F8F8F2] truncate">{entry.t}</h2>
            <p className="text-xs text-[#8BE9FD]">
              {getKeyDisplay(entry.k)} · {suggestPlayMode(entry)} · {entry.n} notes · {entry.nps} NPS
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {rawText && (
              <button
                onClick={() => {
                  void navigator.clipboard.writeText(rawText);
                  setCopied(true);
                  window.setTimeout(() => setCopied(false), 1800);
                }}
                className="px-3 py-2 rounded-xl border border-[#44475A] bg-[#21222C] hover:border-[#8BE9FD] text-xs font-medium text-[#8BE9FD] flex items-center gap-1.5 cursor-pointer"
              >
                {copied ? <Check className="h-3.5 w-3.5 text-[#50FA7B]" /> : <Copy className="h-3.5 w-3.5" />}
                {copied ? (lang === 'vi' ? 'Đã copy' : 'Copied') : 'Copy'}
              </button>
            )}
            {doc && pitchLevel !== entry.k && (
              <button
                onClick={() => {
                  const modified = JSON.stringify({ ...doc, pitchLevel });
                  onDownload(entry, modified, `${entry.t} (${PITCH_NAMES[pitchLevel]}).txt`);
                }}
                className="px-3 py-2 rounded-xl bg-[#BD93F9] hover:bg-[#CAA9FA] text-xs font-bold text-[#282A36] flex items-center gap-1.5 cursor-pointer"
              >
                <Download className="h-3.5 w-3.5" />
                {lang === 'vi' ? `Tải .txt (${PITCH_NAMES[pitchLevel]})` : `Save (${PITCH_NAMES[pitchLevel]})`}
              </button>
            )}
            <button
              onClick={() => onDownload(entry, rawText)}
              className="px-3.5 py-2 rounded-xl bg-[#50FA7B] hover:bg-[#69FF94] text-xs font-bold text-[#282A36] flex items-center gap-1.5 cursor-pointer"
            >
              <Download className="h-3.5 w-3.5" />
              {lang === 'vi' ? 'Tải .txt' : 'Download'}
            </button>
            <button
              onClick={onClose}
              className="p-2 rounded-xl border border-[#44475A] text-[#6272A4] hover:text-[#F8F8F2] cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="p-5 space-y-5">
          <div className="rounded-2xl border border-[#BD93F9]/40 bg-[#343746]/80 p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2 text-sm font-semibold text-[#BD93F9]">
                <Volume2 className="h-4 w-4" />
                {lang === 'vi' ? 'Nghe thử trực tiếp (Web Audio)' : 'Web Audio Preview'}
              </div>
              <label className="flex items-center gap-2 text-xs text-[#F8F8F2]/90 cursor-pointer">
                <input
                  type="checkbox"
                  checked={previewPrefs.useCustom}
                  onChange={(e) =>
                    onUpdatePrefs({
                      ...previewPrefs,
                      useCustom: e.target.checked,
                      instrument,
                      playMode,
                      speed,
                    })
                  }
                  className="accent-[#BD93F9]"
                />
                {lang === 'vi' ? 'Giữ tùy chỉnh này cho mọi bài' : 'Keep custom for all sheets'}
              </label>
              <div className="flex flex-wrap items-center gap-2 w-full">
                <select
                  value={instrument}
                  onChange={(e) => {
                    const inst = e.target.value as PreviewInstrument;
                    setInstrument(inst);
                    player.setInstrument(inst);
                    if (previewPrefs.useCustom) onUpdatePrefs({ ...previewPrefs, instrument: inst });
                  }}
                  className="rounded-lg border border-[#44475A] bg-[#21222C] px-2.5 py-1.5 text-xs text-[#F8F8F2]"
                >
                  {PREVIEW_INSTRUMENTS.map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.label}
                    </option>
                  ))}
                </select>
                <select
                  value={pitchLevel}
                  onChange={(e) => {
                    const pl = Number(e.target.value);
                    setPitchLevel(pl);
                    player.setPitchLevel(pl);
                    if (previewPrefs.useCustom) onUpdatePrefs({ ...previewPrefs, pitchOverride: pl });
                  }}
                  className="rounded-lg border border-[#44475A] bg-[#21222C] px-2.5 py-1.5 text-xs text-[#8BE9FD]"
                >
                  {PITCH_NAMES.map((name, idx) => (
                    <option key={name} value={idx}>
                      {lang === 'vi' ? `Tông ${name}` : `Key ${name}`}
                    </option>
                  ))}
                </select>
                <select
                  value={playMode}
                  onChange={(e) => {
                    const m = e.target.value as PreviewPlayMode;
                    setPlayMode(m);
                    player.setPlayMode(m);
                    if (previewPrefs.useCustom) onUpdatePrefs({ ...previewPrefs, playMode: m });
                  }}
                  className="rounded-lg border border-[#44475A] bg-[#21222C] px-2.5 py-1.5 text-xs text-[#FF79C6]"
                >
                  <option value="quick_tap">Quick Tap</option>
                  <option value="short_hold">Short Hold</option>
                  <option value="full_sustain">Full Sustain</option>
                </select>
                <select
                  value={speed}
                  onChange={(e) => {
                    const s = Number(e.target.value);
                    setSpeed(s);
                    player.setSpeed(s);
                    if (previewPrefs.useCustom) onUpdatePrefs({ ...previewPrefs, speed: s });
                  }}
                  className="rounded-lg border border-[#44475A] bg-[#21222C] px-2.5 py-1.5 text-xs text-[#F8F8F2]"
                >
                  <option value={0.5}>0.5x</option>
                  <option value={0.75}>0.75x</option>
                  <option value={1.0}>1.0x</option>
                  <option value={1.25}>1.25x</option>
                  <option value={1.5}>1.5x</option>
                  <option value={2.0}>2.0x</option>
                </select>
              </div>
            </div>

            {loading ? (
              <div className="text-xs text-[#6272A4] py-2">
                {lang === 'vi' ? 'Đang tải file sheet từ R2...' : 'Loading sheet from R2...'}
              </div>
            ) : error ? (
              <div className="text-xs text-[#FF5555]">{error}</div>
            ) : (
              <div className="flex items-center gap-3">
                <button
                  onClick={() => (isPlaying ? player.pause() : player.play())}
                  className="h-10 w-10 shrink-0 rounded-xl bg-[#BD93F9] hover:bg-[#CAA9FA] text-[#282A36] flex items-center justify-center cursor-pointer"
                >
                  {isPlaying ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
                </button>
                <input
                  type="range"
                  min={0}
                  max={Math.max(1, totalMs)}
                  value={posMs}
                  onChange={(e) => player.seek(Number(e.target.value))}
                  className="flex-1 accent-[#BD93F9]"
                />
                <span className="text-xs text-[#F1FA8C] tabular-nums w-20 text-right">
                  {Math.floor(posMs / 1000)}s / {Math.floor(totalMs / 1000)}s
                </span>
              </div>
            )}
          </div>

          <div>
            <h3 className="text-sm font-semibold text-[#F8F8F2] flex items-center gap-2 mb-3">
              <Sparkles className="h-4 w-4 text-[#F1FA8C]" />
              {lang === 'vi' ? 'Đề xuất Nhạc cụ & Chế độ phát' : 'Recommended Instruments'}
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {ranked.map((r) => (
                <div key={r.instrument} className="rounded-xl border border-[#44475A] bg-[#21222C] p-3">
                  <div className="flex items-center justify-between mb-1">
                    <span className="font-semibold text-sm text-[#F8F8F2]">{r.instrument.replace(/_/g, ' ')}</span>
                    <span className="text-xs font-bold text-[#BD93F9]">{r.score}/100</span>
                  </div>
                  <div className="text-[11px] text-[#8BE9FD] mb-0.5">{r.playMode}</div>
                  <div className="text-xs text-[#6272A4]">{r.reason}</div>
                </div>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="rounded-2xl border border-[#44475A] bg-[#21222C] p-4">
              <h4 className="text-xs font-semibold uppercase tracking-wider text-[#50FA7B] flex items-center gap-1.5 mb-2.5">
                <MapPin className="h-3.5 w-3.5" />
                {lang === 'vi' ? `Nơi chơi đúng tông (${getKeyDisplay(entry.k)})` : 'Best Map Locations'}
              </h4>
              <ul className="space-y-2 text-xs">
                {locations.map((l) => (
                  <li key={l.area} className="text-[#F8F8F2]/85">
                    <span className="font-semibold text-[#F8F8F2]">{l.area}:</span> {l.note}
                  </li>
                ))}
              </ul>
            </div>

            <div className="rounded-2xl border border-[#44475A] bg-[#21222C] p-4">
              <h4 className="text-xs font-semibold uppercase tracking-wider text-[#FF79C6] mb-2.5">
                {lang === 'vi' ? 'Nơi chơi tự do (Freestyle)' : 'Freestyle Locations'}
              </h4>
              <ul className="space-y-1.5 text-xs">
                {FREESTYLE_SPOTS.slice(0, 4).map((f) => (
                  <li key={f.spot} className="text-[#F8F8F2]/85">
                    <span className="font-semibold text-[#F8F8F2]">{f.spot}:</span> {f.bestFor}
                  </li>
                ))}
              </ul>
            </div>
          </div>

          {doc && (
            <div>
              <h4 className="text-xs font-semibold uppercase tracking-wider text-[#6272A4] mb-2">
                {lang === 'vi' ? 'Nội dung Sheet (.txt preview)' : 'Sheet JSON Preview'}
              </h4>
              <pre className="rounded-xl border border-[#44475A] bg-[#21222C] p-3 text-[11px] text-[#8BE9FD] max-h-48 overflow-auto">
                {rawText.slice(0, 3000)}
                {rawText.length > 3000 ? '\n... (truncated preview)' : ''}
              </pre>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
