import React from 'react';
import { Check, Download, Eye, Play, Plus, Square } from 'lucide-react';
import type { IndexEntry } from '../types';
import { detectTitleLang } from '../utils/langDetect';
import { getKeyDisplay, scoreInstruments, suggestPlayMode } from '../utils/recommender';

interface Props {
  entry: IndexEntry;
  tags: string[];
  allInstruments: string[];
  selected: boolean;
  isPlaying: boolean;
  viewMode: 'grid' | 'list';
  lang: 'vi' | 'en';
  onToggleSelect: (entry: IndexEntry) => void;
  onPlayPreview: (entry: IndexEntry) => void;
  onOpenDetail: (entry: IndexEntry) => void;
  onDownloadOne: (entry: IndexEntry) => void;
}

function fmtDuration(sec: number): string {
  const s = Math.max(0, Math.round(sec));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${m}:${rem.toString().padStart(2, '0')}`;
}

export const SheetCard: React.FC<Props> = ({
  entry,
  tags,
  allInstruments,
  selected,
  isPlaying,
  viewMode,
  lang,
  onToggleSelect,
  onPlayPreview,
  onOpenDetail,
  onDownloadOne,
}) => {
  const playMode = suggestPlayMode(entry);
  const topInsts = scoreInstruments(entry, allInstruments).slice(0, 3);
  const titleLang = detectTitleLang(entry.t);
  const tagName = tags[entry.tg] || 'Uncategorized';

  const tierLabel = entry.g === 0 ? 'Free' : entry.g === 1 ? 'Premium' : 'Unknown';
  const tierColor =
    entry.g === 0
      ? 'bg-[#50FA7B]/15 text-[#50FA7B] border-[#50FA7B]/35'
      : entry.g === 1
        ? 'bg-[#FFB86C]/15 text-[#FFB86C] border-[#FFB86C]/35'
        : 'bg-[#44475A]/60 text-[#F8F8F2] border-[#6272A4]/40';

  const modeColor =
    playMode === 'Quick Tap'
      ? 'text-[#8BE9FD] bg-[#8BE9FD]/10 border-[#8BE9FD]/30'
      : playMode === 'Full Sustain'
        ? 'text-[#FF79C6] bg-[#FF79C6]/10 border-[#FF79C6]/30'
        : 'text-[#BD93F9] bg-[#BD93F9]/10 border-[#BD93F9]/30';

  const keyShort = getKeyDisplay(entry.k).split(' ')[0];

  if (viewMode === 'list') {
    return (
      <div
        className={`rounded-xl border transition-all px-2.5 py-2 flex items-center justify-between gap-2 bg-[#343746]/80 hover:bg-[#343746] ${
          selected ? 'border-[#BD93F9] ring-1 ring-[#BD93F9]/50' : 'border-[#44475A] hover:border-[#6272A4]'
        }`}
      >
        <div className="flex items-center gap-2 min-w-0 flex-1">
          <button
            onClick={() => onToggleSelect(entry)}
            title={lang === 'vi' ? 'Chọn vào giỏ tải ZIP' : 'Select for ZIP'}
            className={`shrink-0 h-7 w-7 rounded-lg border flex items-center justify-center transition cursor-pointer ${
              selected
                ? 'bg-[#BD93F9] border-[#BD93F9] text-[#282A36]'
                : 'border-[#44475A] bg-[#282A36] text-[#6272A4] hover:text-[#F8F8F2]'
            }`}
          >
            {selected ? <Check className="h-3.5 w-3.5" /> : <Plus className="h-3.5 w-3.5" />}
          </button>
          <button
            type="button"
            onClick={() => onOpenDetail(entry)}
            className="min-w-0 flex-1 text-left cursor-pointer"
          >
            <div className="font-semibold text-xs sm:text-sm text-[#F8F8F2] truncate" title={entry.t}>
              {entry.t}
            </div>
            <div className="flex items-center gap-1.5 text-[10px] sm:text-[11px] text-[#6272A4] truncate">
              <span className={entry.g === 0 ? 'text-[#50FA7B]' : 'text-[#FFB86C]'}>{tierLabel}</span>
              <span>·</span>
              <span className="text-[#8BE9FD]">{keyShort}</span>
              <span>·</span>
              <span className="text-[#F8F8F2]/80">{fmtDuration(entry.d)}</span>
              <span>·</span>
              <span className="text-[#F1FA8C]">{entry.n}n</span>
              <span className="hidden sm:inline text-[#BD93F9]">
                · {topInsts[0]?.instrument.replace(/_/g, ' ') || 'Piano'}
              </span>
            </div>
          </button>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          <button
            onClick={() => onPlayPreview(entry)}
            className={`h-8 px-2.5 rounded-lg text-[11px] font-bold flex items-center gap-1 transition cursor-pointer ${
              isPlaying
                ? 'bg-[#50FA7B] text-[#282A36] hover:bg-[#69FF94]'
                : 'bg-[#BD93F9] text-[#282A36] hover:bg-[#CAA9FA]'
            }`}
            title={isPlaying ? (lang === 'vi' ? 'Dừng' : 'Stop') : lang === 'vi' ? 'Nghe thử' : 'Preview'}
          >
            {isPlaying ? <Square className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
            <span className="hidden sm:inline">
              {isPlaying ? (lang === 'vi' ? 'Dừng' : 'Stop') : lang === 'vi' ? 'Nghe' : 'Play'}
            </span>
          </button>
          <button
            onClick={() => onOpenDetail(entry)}
            className="hidden sm:flex h-8 w-8 rounded-lg border border-[#44475A] bg-[#282A36] hover:border-[#8BE9FD] text-[#8BE9FD] items-center justify-center cursor-pointer"
            title={lang === 'vi' ? 'Chi tiết' : 'Details'}
          >
            <Eye className="h-3.5 w-3.5" />
          </button>
          <button
            onClick={() => onDownloadOne(entry)}
            className="h-8 w-8 rounded-lg border border-[#44475A] bg-[#282A36] hover:border-[#50FA7B] text-[#50FA7B] flex items-center justify-center cursor-pointer"
            title={lang === 'vi' ? 'Tải .txt' : 'Download .txt'}
          >
            <Download className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>
    );
  }

  return (
    <div
      className={`group rounded-xl sm:rounded-2xl border transition-all p-2.5 sm:p-4 flex flex-col justify-between bg-[#343746]/80 hover:bg-[#343746] ${
        selected ? 'border-[#BD93F9] ring-1 ring-[#BD93F9]/50' : 'border-[#44475A] hover:border-[#6272A4]'
      }`}
    >
      <div>
        <div className="flex items-start justify-between gap-1.5 mb-1.5 sm:mb-2">
          <button
            type="button"
            onClick={() => onOpenDetail(entry)}
            className="text-left min-w-0 flex-1 cursor-pointer"
          >
            <h3 className="font-semibold text-xs sm:text-sm text-[#F8F8F2] line-clamp-2 leading-snug" title={entry.t}>
              {entry.t}
            </h3>
          </button>
          <button
            onClick={() => onToggleSelect(entry)}
            title={lang === 'vi' ? 'Chọn vào giỏ tải ZIP' : 'Select for ZIP'}
            className={`shrink-0 h-7 w-7 sm:h-8 sm:w-8 rounded-lg border flex items-center justify-center transition cursor-pointer ${
              selected
                ? 'bg-[#BD93F9] border-[#BD93F9] text-[#282A36]'
                : 'border-[#44475A] bg-[#282A36] text-[#6272A4] hover:text-[#F8F8F2]'
            }`}
          >
            {selected ? <Check className="h-3.5 w-3.5 sm:h-4 sm:w-4" /> : <Plus className="h-3.5 w-3.5 sm:h-4 sm:w-4" />}
          </button>
        </div>

        <div className="flex flex-wrap gap-1 sm:gap-1.5 mb-2 sm:mb-3">
          <span className={`px-1.5 sm:px-2 py-0.5 text-[10px] sm:text-[11px] font-medium rounded-md border ${tierColor}`}>
            {tierLabel}
          </span>
          <span className="px-1.5 sm:px-2 py-0.5 text-[10px] sm:text-[11px] rounded-md border border-[#44475A] bg-[#282A36] text-[#F8F8F2]/85">
            {entry.nat === 1 ? (lang === 'vi' ? 'Gốc Sky' : 'Native') : 'MIDI'}
          </span>
          <span className="hidden sm:inline-flex px-2 py-0.5 text-[11px] rounded-md border border-[#44475A] bg-[#282A36] text-[#8BE9FD]/90">
            {tagName}
          </span>
          {titleLang === 'vi' && (
            <span className="px-1.5 sm:px-2 py-0.5 text-[10px] sm:text-[11px] rounded-md border border-[#FF79C6]/40 bg-[#FF79C6]/15 text-[#FF79C6]">
              VN
            </span>
          )}
        </div>

        {/* Compact mobile stats line */}
        <div className="sm:hidden flex items-center justify-between gap-1 rounded-lg bg-[#282A36]/90 border border-[#44475A] px-2 py-1 text-[10px] mb-2">
          <span className="text-[#F8F8F2] font-medium">{fmtDuration(entry.d)}</span>
          <span className="text-[#F1FA8C] font-medium">{entry.n}n</span>
          <span className="text-[#8BE9FD] font-medium">{keyShort}</span>
        </div>

        {/* Full stats grid on sm+ */}
        <div className="hidden sm:grid grid-cols-3 gap-1.5 rounded-xl bg-[#282A36]/90 border border-[#44475A] p-2.5 text-xs mb-3">
          <div>
            <div className="text-[10px] text-[#6272A4]">{lang === 'vi' ? 'Thời lượng' : 'Duration'}</div>
            <div className="font-semibold text-[#F8F8F2]">{fmtDuration(entry.d)}</div>
          </div>
          <div>
            <div className="text-[10px] text-[#6272A4]">{lang === 'vi' ? 'Nốt / NPS' : 'Notes / NPS'}</div>
            <div className="font-semibold text-[#F1FA8C]">
              {entry.n} · {entry.nps}
            </div>
          </div>
          <div>
            <div className="text-[10px] text-[#6272A4]">{lang === 'vi' ? 'Tông / Poly' : 'Key / Poly'}</div>
            <div className="font-semibold text-[#8BE9FD] truncate" title={getKeyDisplay(entry.k)}>
              {keyShort} · {entry.mp}p
            </div>
          </div>
        </div>

        <div className="hidden sm:flex items-center justify-between gap-2 mb-3">
          <span className={`px-2 py-0.5 text-[11px] font-medium rounded-md border ${modeColor}`}>{playMode}</span>
          <span className="text-[11px] text-[#6272A4]">
            {entry.sus !== undefined
              ? `${lang === 'vi' ? 'Ngân' : 'Sustain'} ${Math.round(entry.sus * 100)}%`
              : 'Onset-only'}
          </span>
        </div>

        <div className="hidden sm:block mb-3">
          <div className="text-[10px] uppercase tracking-wider text-[#6272A4] mb-1">
            {lang === 'vi' ? 'Nhạc cụ đề xuất' : 'Best Instruments'}
          </div>
          <div className="flex flex-wrap gap-1">
            {topInsts.map((rec) => (
              <span
                key={rec.instrument}
                title={`${rec.score}/100 — ${rec.reason}`}
                className="px-2 py-0.5 text-[11px] rounded-md bg-[#282A36] border border-[#BD93F9]/30 text-[#BD93F9]"
              >
                {rec.instrument.replace(/_/g, ' ')} {rec.score}
              </span>
            ))}
          </div>
        </div>
      </div>

      <div className="flex items-center gap-1 sm:gap-1.5 pt-2 sm:pt-2.5 border-t border-[#44475A]">
        <button
          onClick={() => onPlayPreview(entry)}
          className={`flex-1 min-h-[34px] sm:min-h-[38px] flex items-center justify-center gap-1 rounded-lg sm:rounded-xl text-[11px] sm:text-xs font-bold transition cursor-pointer ${
            isPlaying
              ? 'bg-[#50FA7B] text-[#282A36] hover:bg-[#69FF94]'
              : 'bg-[#BD93F9] text-[#282A36] hover:bg-[#CAA9FA]'
          }`}
        >
          {isPlaying ? <Square className="h-3 w-3 sm:h-3.5 sm:w-3.5" /> : <Play className="h-3 w-3 sm:h-3.5 sm:w-3.5" />}
          {isPlaying ? (lang === 'vi' ? 'Dừng' : 'Stop') : lang === 'vi' ? 'Nghe' : 'Play'}
        </button>
        <button
          onClick={() => onOpenDetail(entry)}
          className="min-h-[34px] sm:min-h-[38px] px-2 sm:px-3 rounded-lg sm:rounded-xl border border-[#44475A] bg-[#282A36] hover:border-[#8BE9FD] text-xs text-[#8BE9FD] flex items-center gap-1 transition cursor-pointer"
          title={lang === 'vi' ? 'Xem chi tiết & nơi chơi' : 'Details & locations'}
        >
          <Eye className="h-3.5 w-3.5" />
        </button>
        <button
          onClick={() => onDownloadOne(entry)}
          className="min-h-[34px] sm:min-h-[38px] px-2 sm:px-3 rounded-lg sm:rounded-xl border border-[#44475A] bg-[#282A36] hover:border-[#50FA7B] text-xs text-[#50FA7B] flex items-center gap-1 transition cursor-pointer"
          title={lang === 'vi' ? 'Tải .txt' : 'Download .txt'}
        >
          <Download className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  );
};
