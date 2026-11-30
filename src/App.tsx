import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { zipSync, strToU8 } from 'fflate';
import {
  ChevronLeft,
  ChevronRight,
  Download,
  Filter,
  Globe,
  LayoutGrid,
  List,
  LogOut,
  Music2,
  Package,
  Search,
  SlidersHorizontal,
  Square,
  X,
} from 'lucide-react';
import { LoginScreen } from './components/LoginScreen';
import { SheetCard } from './components/SheetCard';
import { SheetDetailModal } from './components/SheetDetailModal';
import type { FilterState, IndexEntry, WebManifest } from './types';
import {
  fetchChunk,
  fetchFreeIndex,
  fetchManifest,
  fetchSheetDoc,
  fetchSheetRawText,
  loadSavedSession,
  saveSession,
  type AuthSession,
} from './utils/api';
import { mapCatalogInstrumentToPreview, WebSkyAudioPlayer } from './utils/audioPreview';
import { triggerDownload } from './utils/download';
import {
  loadPreviewPrefs,
  resolveSheetPlayMode,
  savePreviewPrefs,
  type PreviewPreferences,
} from './utils/previewSettings';
import { detectTitleLang } from './utils/langDetect';
import { PITCH_NAMES, scoreInstruments } from './utils/recommender';

const PAGE_SIZE = 72;

const DEFAULT_FILTERS: FilterState = {
  query: '',
  tier: 'all',
  nativeOnly: 'all',
  titleLang: 'all',
  instrumentIdx: null,
  tagIdx: null,
  pitchLevel: null,
  difficulty: 'all',
  sustainMode: 'all',
  sortBy: 'relevance',
};

export default function App() {
  const [lang, setLang] = useState<'vi' | 'en'>('vi');
  const [session, setSession] = useState<AuthSession | null>(() => loadSavedSession());
  const [manifest, setManifest] = useState<WebManifest | null>(null);
  const [entries, setEntries] = useState<IndexEntry[]>([]);
  const [loadingStatus, setLoadingStatus] = useState<string>('');
  const [loadedChunks, setLoadedChunks] = useState(0);
  const [totalChunks, setTotalChunks] = useState(0);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [filters, setFilters] = useState<FilterState>(DEFAULT_FILTERS);
  const [page, setPage] = useState(0);
  const [filterDrawerOpen, setFilterDrawerOpen] = useState(false);
  const [viewMode, setViewMode] = useState<'grid' | 'list'>(() => {
    try {
      return localStorage.getItem('heurix_view_mode_v1') === 'list' ? 'list' : 'grid';
    } catch {
      return 'grid';
    }
  });

  const handleSetViewMode = useCallback((mode: 'grid' | 'list') => {
    setViewMode(mode);
    try {
      localStorage.setItem('heurix_view_mode_v1', mode);
    } catch {
      // ignore
    }
  }, []);

  const [selectedMap, setSelectedMap] = useState<Map<string, IndexEntry>>(new Map());
  const [zipping, setZipping] = useState(false);
  const [zipProgress, setZipProgress] = useState('');

  const [detailEntry, setDetailEntry] = useState<IndexEntry | null>(null);
  const [playingEntry, setPlayingEntry] = useState<IndexEntry | null>(null);
  const [playingPosMs, setPlayingPosMs] = useState(0);
  const [playingDurMs, setPlayingDurMs] = useState(0);
  const [previewPrefs, setPreviewPrefs] = useState<PreviewPreferences>(() => loadPreviewPrefs());
  const playerRef = useRef<WebSkyAudioPlayer | null>(null);
  if (!playerRef.current) playerRef.current = new WebSkyAudioPlayer();

  useEffect(() => {
    playerRef.current?.setSession(session);
  }, [session]);

  const updatePreviewPrefs = useCallback((next: PreviewPreferences) => {
    savePreviewPrefs(next);
    setPreviewPrefs(next);
  }, []);

  const handleLogout = useCallback(() => {
    playerRef.current?.stop();
    saveSession(null);
    setSession(null);
    setManifest(null);
    setEntries([]);
    setSelectedMap(new Map());
  }, []);

  useEffect(() => {
    if (!session) return;
    let cancelled = false;
    setLoadError(null);
    setLoadingStatus(lang === 'vi' ? 'Đang tải danh mục...' : 'Loading catalog...');

    (async () => {
      try {
        const mf = await fetchManifest(session);
        if (cancelled) return;
        setManifest(mf);
        setTotalChunks(mf.chunks.length);

        // Load Free index immediately for instant mobile responsiveness
        const freeList = await fetchFreeIndex(session);
        if (cancelled) return;
        setEntries(freeList);
        setLoadingStatus(
          lang === 'vi'
            ? `Đã nạp ${freeList.length.toLocaleString()} bài Free — đang tải thêm kho đầy đủ...`
            : `Loaded ${freeList.length.toLocaleString()} Free sheets — loading full archive...`,
        );

        // Progressively load all sharded chunks
        const all: IndexEntry[] = [];
        for (let i = 0; i < mf.chunks.length; i++) {
          if (cancelled) return;
          const chunk = await fetchChunk(session, mf.chunks[i].file);
          if (cancelled) return;
          all.push(...chunk);
          setLoadedChunks(i + 1);
          if (i === 0 || (i + 1) % 3 === 0 || i === mf.chunks.length - 1) {
            setEntries([...all]);
          }
        }
        setLoadingStatus('');
      } catch (err) {
        if (cancelled) return;
        if (err instanceof Error && err.message === 'SESSION_EXPIRED') {
          handleLogout();
        } else {
          setLoadError(err instanceof Error ? err.message : 'Load failed');
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [session, handleLogout, lang]);

  const filtered = useMemo(() => {
    const q = filters.query.trim().toLowerCase();
    const out: IndexEntry[] = [];
    for (let i = 0; i < entries.length; i++) {
      const e = entries[i];
      if (filters.tier !== 'all' && String(e.g) !== filters.tier) continue;
      if (filters.nativeOnly !== 'all' && String(e.nat) !== filters.nativeOnly) continue;
      if (filters.titleLang !== 'all' && detectTitleLang(e.t) !== filters.titleLang) continue;
      if (filters.instrumentIdx !== null && (e.i & (1 << filters.instrumentIdx)) === 0) continue;
      if (filters.tagIdx !== null && e.tg !== filters.tagIdx) continue;
      if (filters.pitchLevel !== null && e.k !== filters.pitchLevel) continue;
      if (filters.sustainMode === 'with_dur' && e.sus === undefined) continue;
      if (filters.sustainMode === 'onset_only' && e.sus !== undefined) continue;
      if (filters.difficulty === 'easy' && (e.nps > 5 || e.mp > 3)) continue;
      if (filters.difficulty === 'medium' && (e.nps <= 5 || e.nps > 10)) continue;
      if (filters.difficulty === 'hard' && e.nps <= 10 && e.mp <= 4) continue;
      if (q && !e.t.toLowerCase().includes(q)) continue;
      out.push(e);
    }

    if (filters.sortBy === 'notes_asc') out.sort((a, b) => a.n - b.n);
    else if (filters.sortBy === 'notes_desc') out.sort((a, b) => b.n - a.n);
    else if (filters.sortBy === 'dur_asc') out.sort((a, b) => a.d - b.d);
    else if (filters.sortBy === 'dur_desc') out.sort((a, b) => b.d - a.d);
    else if (filters.sortBy === 'nps_asc') out.sort((a, b) => a.nps - b.nps);

    return out;
  }, [entries, filters]);

  useEffect(() => {
    setPage(0);
  }, [filters]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const pageItems = useMemo(
    () => filtered.slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE),
    [filtered, page],
  );

  const activeFilterCount = useMemo(() => {
    let c = 0;
    if (filters.tier !== 'all') c++;
    if (filters.nativeOnly !== 'all') c++;
    if (filters.titleLang !== 'all') c++;
    if (filters.instrumentIdx !== null) c++;
    if (filters.tagIdx !== null) c++;
    if (filters.pitchLevel !== null) c++;
    if (filters.difficulty !== 'all') c++;
    if (filters.sustainMode !== 'all') c++;
    return c;
  }, [filters]);

  const instrumentCounts = useMemo(() => {
    const len = manifest?.instruments.length ?? 0;
    const counts = new Array<number>(len).fill(0);
    for (let i = 0; i < entries.length; i++) {
      const m = entries[i].i;
      for (let bit = 0; bit < len; bit++) {
        if (m & (1 << bit)) counts[bit] += 1;
      }
    }
    return counts;
  }, [entries, manifest]);

  const availableInstrumentCount = useMemo(
    () => instrumentCounts.filter((c) => c > 0).length,
    [instrumentCounts],
  );

  const handleToggleSelect = useCallback((entry: IndexEntry) => {
    setSelectedMap((prev) => {
      const next = new Map(prev);
      if (next.has(entry.h)) next.delete(entry.h);
      else next.set(entry.h, entry);
      return next;
    });
  }, []);

  const handlePlayPreview = useCallback(
    async (entry: IndexEntry) => {
      if (!session || !playerRef.current) return;
      if (playingEntry?.h === entry.h) {
        playerRef.current.stop();
        setPlayingEntry(null);
        return;
      }
      playerRef.current.warmup();
      setPlayingEntry(entry);
      try {
        const { doc } = await fetchSheetDoc(session, entry.p);
        let durMs = 0;
        const loaded = playerRef.current.load(doc, (pos, active) => {
          setPlayingPosMs(pos);
          if (!active && durMs > 0 && pos >= durMs) setPlayingEntry(null);
        });
        durMs = loaded.durationMs;
        if (durMs <= 0) {
          setPlayingEntry(null);
          setLoadError(lang === 'vi' ? 'Sheet này không có nốt hợp lệ để nghe thử.' : 'This sheet has no playable notes.');
          return;
        }
        const bestInst = scoreInstruments(entry, manifest?.instruments || [])[0]?.instrument || 'Piano';
        const resolvedInst = previewPrefs.useCustom
          ? previewPrefs.instrument
          : mapCatalogInstrumentToPreview(bestInst);
        playerRef.current.setInstrument(resolvedInst);
        playerRef.current.setPlayMode(resolveSheetPlayMode(entry, previewPrefs));
        playerRef.current.setPitchLevel(
          previewPrefs.useCustom && previewPrefs.pitchOverride !== null
            ? previewPrefs.pitchOverride
            : loaded.pitchLevel,
        );
        playerRef.current.setSpeed(previewPrefs.useCustom ? previewPrefs.speed : 1.0);
        setPlayingDurMs(durMs);
        await playerRef.current.play();
      } catch (err) {
        setPlayingEntry(null);
        if (err instanceof Error && err.message === 'SESSION_EXPIRED') {
          handleLogout();
        } else {
          setLoadError(err instanceof Error ? err.message : 'Preview failed');
        }
      }
    },
    [session, playingEntry, previewPrefs, manifest, lang, handleLogout],
  );

  const handleDownloadOne = useCallback(
    async (entry: IndexEntry, preloadedRaw?: string, filenameOverride?: string) => {
      if (!session) return;
      const raw = preloadedRaw || (await fetchSheetRawText(session, entry.p));
      const blob = new Blob([raw], { type: 'text/plain;charset=utf-8' });
      triggerDownload(blob, filenameOverride || `${entry.t}.txt`);
    },
    [session],
  );

  const downloadItemsAsZip = useCallback(
    async (itemsToPack: IndexEntry[], zipNamePrefix: string) => {
      if (!session || itemsToPack.length === 0 || zipping) return;
      setZipping(true);
      setZipProgress(`0/${itemsToPack.length}`);
      try {
        const zipInput: Record<string, Uint8Array> = {};
        const usedNames = new Set<string>();
        for (let i = 0; i < itemsToPack.length; i++) {
          const item = itemsToPack[i];
          const raw = await fetchSheetRawText(session, item.p);
          let fname = `${item.t}.txt`;
          let idx = 2;
          while (usedNames.has(fname.toLowerCase())) {
            fname = `${item.t} (${idx++}).txt`;
          }
          usedNames.add(fname.toLowerCase());
          zipInput[fname] = strToU8(raw);
          if ((i + 1) % 10 === 0 || i + 1 === itemsToPack.length) {
            setZipProgress(`${i + 1}/${itemsToPack.length}`);
          }
        }
        const zipped = zipSync(zipInput, { level: 6 });
        const blob = new Blob([new Uint8Array(zipped)], { type: 'application/zip' });
        triggerDownload(blob, `${zipNamePrefix}_${itemsToPack.length}.zip`);
      } finally {
        setZipping(false);
        setZipProgress('');
      }
    },
    [session, zipping],
  );

  const handleDownloadZip = useCallback(async () => {
    const items = Array.from(selectedMap.values()).slice(0, 500);
    await downloadItemsAsZip(items, 'heurix_sky_sheets');
  }, [selectedMap, downloadItemsAsZip]);

  const handleSelectPage = useCallback(() => {
    setSelectedMap((prev) => {
      const next = new Map(prev);
      for (const item of pageItems) next.set(item.h, item);
      return next;
    });
  }, [pageItems]);

  const handleDownloadFilteredTop = useCallback(async () => {
    const items = filtered.slice(0, 100);
    await downloadItemsAsZip(items, 'heurix_filtered_sheets');
  }, [filtered, downloadItemsAsZip]);

  if (!session) {
    return (
      <LoginScreen
        lang={lang}
        onSuccess={(s) => {
          saveSession(s);
          setSession(s);
        }}
      />
    );
  }

  const quickInstNames = ['Violin', 'Piano', 'Harp', 'Guitar', 'Flute', 'Handpan', 'Cello', 'Bells'];

  const renderFilterControls = () => (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
      <select
        value={filters.titleLang}
        onChange={(e) => setFilters((f) => ({ ...f, titleLang: e.target.value as FilterState['titleLang'] }))}
        className="min-h-[44px] rounded-xl border border-[#44475A] bg-[#21222C] px-3 text-sm text-[#F8F8F2]"
      >
        <option value="all">{lang === 'vi' ? '🌐 Ngôn ngữ tên: Tất cả' : '🌐 Title Language: All'}</option>
        <option value="vi">🇻🇳 {lang === 'vi' ? 'Tiếng Việt (có dấu)' : 'Vietnamese'}</option>
        <option value="en">🇺🇸 {lang === 'vi' ? 'English / Latin' : 'English / Latin'}</option>
        <option value="cjk">🌏 {lang === 'vi' ? 'Trung / Nhật / Hàn' : 'CJK (CN/JP/KR)'}</option>
      </select>

      <select
        value={filters.instrumentIdx === null ? '' : String(filters.instrumentIdx)}
        onChange={(e) =>
          setFilters((f) => ({ ...f, instrumentIdx: e.target.value === '' ? null : Number(e.target.value) }))
        }
        className="min-h-[44px] rounded-xl border border-[#44475A] bg-[#21222C] px-3 text-sm text-[#F8F8F2]"
      >
        <option value="">
          {lang === 'vi'
            ? `🎵 Nhạc cụ: Tất cả (${availableInstrumentCount})`
            : `🎵 Instrument: All (${availableInstrumentCount})`}
        </option>
        {(manifest?.instruments || []).map((inst, idx) => {
          const cnt = instrumentCounts[idx] ?? 0;
          if (cnt === 0) return null;
          return (
            <option key={inst} value={idx}>
              {inst.replace(/_/g, ' ')} ({cnt.toLocaleString()})
            </option>
          );
        })}
      </select>

      <select
        value={filters.tagIdx === null ? '' : String(filters.tagIdx)}
        onChange={(e) => setFilters((f) => ({ ...f, tagIdx: e.target.value === '' ? null : Number(e.target.value) }))}
        className="min-h-[44px] rounded-xl border border-[#44475A] bg-[#21222C] px-3 text-sm text-[#F8F8F2]"
      >
        <option value="">{lang === 'vi' ? '🏷️ Thể loại: Tất cả' : '🏷️ Category: All'}</option>
        {(manifest?.tags || []).map((tag, idx) => (
          <option key={tag} value={idx}>
            {tag}
          </option>
        ))}
      </select>

      <select
        value={filters.pitchLevel === null ? '' : String(filters.pitchLevel)}
        onChange={(e) =>
          setFilters((f) => ({ ...f, pitchLevel: e.target.value === '' ? null : Number(e.target.value) }))
        }
        className="min-h-[44px] rounded-xl border border-[#44475A] bg-[#21222C] px-3 text-sm text-[#F8F8F2]"
      >
        <option value="">{lang === 'vi' ? '🎹 Tông / Hợp âm: Tất cả' : '🎹 Key / Pitch: All'}</option>
        {PITCH_NAMES.map((name, idx) => (
          <option key={name} value={idx}>
            {name} Major (pitchLevel {idx})
          </option>
        ))}
      </select>

      <select
        value={filters.tier}
        onChange={(e) => setFilters((f) => ({ ...f, tier: e.target.value as FilterState['tier'] }))}
        className="min-h-[44px] rounded-xl border border-[#44475A] bg-[#21222C] px-3 text-sm text-[#F8F8F2]"
      >
        <option value="all">{lang === 'vi' ? '💎 Gói: Tất cả' : '💎 Tier: All'}</option>
        <option value="0">Free</option>
        <option value="1">Premium</option>
        <option value="2">Unknown</option>
      </select>

      <select
        value={filters.nativeOnly}
        onChange={(e) => setFilters((f) => ({ ...f, nativeOnly: e.target.value as FilterState['nativeOnly'] }))}
        className="min-h-[44px] rounded-xl border border-[#44475A] bg-[#21222C] px-3 text-sm text-[#F8F8F2]"
      >
        <option value="all">{lang === 'vi' ? '📂 Nguồn: Tất cả' : '📂 Source: All'}</option>
        <option value="1">{lang === 'vi' ? 'Gốc Sky COTL' : 'Native Sky COTL'}</option>
        <option value="0">{lang === 'vi' ? 'MIDI chuẩn hóa 15 phím' : 'MIDI 15-Key'}</option>
      </select>

      <select
        value={filters.difficulty}
        onChange={(e) => setFilters((f) => ({ ...f, difficulty: e.target.value as FilterState['difficulty'] }))}
        className="min-h-[44px] rounded-xl border border-[#44475A] bg-[#21222C] px-3 text-sm text-[#F8F8F2]"
      >
        <option value="all">{lang === 'vi' ? '⚡ Độ khó: Tất cả' : '⚡ Difficulty: All'}</option>
        <option value="easy">{lang === 'vi' ? 'Dễ (≤5 NPS, ≤3 poly)' : 'Easy'}</option>
        <option value="medium">{lang === 'vi' ? 'Trung bình (5–10 NPS)' : 'Medium'}</option>
        <option value="hard">{lang === 'vi' ? 'Khó (>10 NPS)' : 'Hard'}</option>
      </select>

      <select
        value={filters.sortBy}
        onChange={(e) => setFilters((f) => ({ ...f, sortBy: e.target.value as FilterState['sortBy'] }))}
        className="min-h-[44px] rounded-xl border border-[#44475A] bg-[#21222C] px-3 text-sm text-[#F8F8F2]"
      >
        <option value="relevance">{lang === 'vi' ? 'Sắp xếp: Mặc định' : 'Sort: Default'}</option>
        <option value="notes_asc">{lang === 'vi' ? 'Ít nốt nhất' : 'Fewest notes'}</option>
        <option value="notes_desc">{lang === 'vi' ? 'Nhiều nốt nhất' : 'Most notes'}</option>
        <option value="dur_asc">{lang === 'vi' ? 'Ngắn nhất' : 'Shortest'}</option>
        <option value="dur_desc">{lang === 'vi' ? 'Dài nhất' : 'Longest'}</option>
        <option value="nps_asc">{lang === 'vi' ? 'Chậm nhất (NPS)' : 'Slowest (NPS)'}</option>
      </select>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#282A36] text-[#F8F8F2] pb-28">
      {/* Mobile-first Sticky Top Header (Dracula) */}
      <header className="sticky top-0 z-30 border-b border-[#44475A] bg-[#282A36]/95 backdrop-blur-xl">
        <div className="max-w-7xl mx-auto px-3 sm:px-6 py-3 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="h-9 w-9 shrink-0 rounded-xl bg-[#BD93F9]/20 border border-[#BD93F9]/40 flex items-center justify-center text-[#BD93F9]">
                <Music2 className="h-5 w-5" />
              </div>
              <div className="min-w-0">
                <h1 className="text-sm sm:text-base font-bold text-[#F8F8F2] truncate">HEURIX Sheet Library</h1>
                <p className="text-[11px] text-[#6272A4] truncate">
                  {filtered.length.toLocaleString()} / {entries.length.toLocaleString()} sheets
                  {totalChunks > 0 && loadedChunks < totalChunks ? ` (${loadedChunks}/${totalChunks})` : ''}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1.5">
              <button
                onClick={() => setLang((l) => (l === 'vi' ? 'en' : 'vi'))}
                className="h-9 px-2.5 rounded-xl border border-[#44475A] bg-[#21222C] text-xs font-medium text-[#8BE9FD] flex items-center gap-1 cursor-pointer"
              >
                <Globe className="h-3.5 w-3.5" />
                {lang.toUpperCase()}
              </button>
              <button
                onClick={handleLogout}
                title={lang === 'vi' ? 'Đăng xuất' : 'Logout'}
                className="h-9 px-2.5 rounded-xl border border-[#44475A] bg-[#21222C] text-xs text-[#FF79C6] hover:text-[#F8F8F2] flex items-center gap-1 cursor-pointer"
              >
                <LogOut className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">{session.username}</span>
              </button>
            </div>
          </div>

          {/* Search + Mobile Filter Trigger */}
          <div className="flex items-center gap-2">
            <div className="relative flex-1">
              <Search className="absolute left-3.5 top-3 h-4 w-4 text-[#6272A4]" />
              <input
                type="search"
                placeholder={lang === 'vi' ? 'Tìm tên bài hát...' : 'Search sheet title...'}
                value={filters.query}
                onChange={(e) => setFilters((f) => ({ ...f, query: e.target.value }))}
                className="w-full min-h-[42px] rounded-xl border border-[#44475A] bg-[#21222C] pl-10 pr-4 text-sm text-[#F8F8F2] placeholder-[#6272A4] focus:border-[#BD93F9] focus:outline-none"
              />
            </div>
            <button
              onClick={() => setFilterDrawerOpen((v) => !v)}
              className={`min-h-[42px] px-3.5 rounded-xl border text-xs font-semibold flex items-center gap-1.5 shrink-0 cursor-pointer ${
                activeFilterCount > 0
                  ? 'border-[#BD93F9] bg-[#BD93F9]/20 text-[#BD93F9]'
                  : 'border-[#44475A] bg-[#21222C] text-[#F8F8F2]'
              }`}
            >
              <SlidersHorizontal className="h-4 w-4" />
              <span>{lang === 'vi' ? 'Lọc' : 'Filter'}</span>
              {activeFilterCount > 0 && (
                <span className="px-1.5 py-0.2 rounded-full bg-[#BD93F9] text-[#282A36] font-bold text-[10px]">
                  {activeFilterCount}
                </span>
              )}
            </button>
          </div>

          {/* Mobile 1-Thumb Quick Chips */}
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 no-scrollbar">
            <button
              onClick={() =>
                setFilters((f) => ({ ...f, titleLang: f.titleLang === 'vi' ? 'all' : 'vi' }))
              }
              className={`shrink-0 px-3 py-1.5 rounded-full text-xs font-medium border transition cursor-pointer ${
                filters.titleLang === 'vi'
                  ? 'bg-[#FF79C6] border-[#FF79C6] text-[#282A36] font-bold'
                  : 'bg-[#21222C] border-[#44475A] text-[#F8F8F2]/85'
              }`}
            >
              🇻🇳 {lang === 'vi' ? 'Nhạc Việt' : 'Vietnamese'}
            </button>
            <button
              onClick={() => setFilters((f) => ({ ...f, tier: f.tier === '0' ? 'all' : '0' }))}
              className={`shrink-0 px-3 py-1.5 rounded-full text-xs font-medium border transition cursor-pointer ${
                filters.tier === '0'
                  ? 'bg-[#50FA7B] border-[#50FA7B] text-[#282A36] font-bold'
                  : 'bg-[#21222C] border-[#44475A] text-[#F8F8F2]/85'
              }`}
            >
              Free
            </button>
            <button
              onClick={() => setFilters((f) => ({ ...f, nativeOnly: f.nativeOnly === '1' ? 'all' : '1' }))}
              className={`shrink-0 px-3 py-1.5 rounded-full text-xs font-medium border transition cursor-pointer ${
                filters.nativeOnly === '1'
                  ? 'bg-[#8BE9FD] border-[#8BE9FD] text-[#282A36] font-bold'
                  : 'bg-[#21222C] border-[#44475A] text-[#F8F8F2]/85'
              }`}
            >
              {lang === 'vi' ? 'Gốc Sky' : 'Sky Native'}
            </button>
            {quickInstNames.map((name) => {
              const idx = manifest?.instruments.indexOf(name) ?? -1;
              if (idx < 0 || (instrumentCounts[idx] ?? 0) === 0) return null;
              const active = filters.instrumentIdx === idx;
              return (
                <button
                  key={name}
                  onClick={() => setFilters((f) => ({ ...f, instrumentIdx: active ? null : idx }))}
                  className={`shrink-0 px-3 py-1.5 rounded-full text-xs font-medium border transition cursor-pointer ${
                    active
                      ? 'bg-[#BD93F9] border-[#BD93F9] text-[#282A36] font-bold'
                      : 'bg-[#21222C] border-[#44475A] text-[#F8F8F2]/85'
                  }`}
                >
                  {name}
                </button>
              );
            })}
            {activeFilterCount > 0 && (
              <button
                onClick={() => setFilters(DEFAULT_FILTERS)}
                className="shrink-0 px-3 py-1.5 rounded-full text-xs font-medium border border-[#FF5555]/40 bg-[#FF5555]/15 text-[#FF5555] cursor-pointer"
              >
                {lang === 'vi' ? 'Xóa lọc' : 'Reset'}
              </button>
            )}
          </div>
        </div>

        {/* Collapsible Desktop / Tablet Filter Bar */}
        {filterDrawerOpen && (
          <div className="border-t border-[#44475A] bg-[#282A36] px-3 sm:px-6 py-4">
            <div className="max-w-7xl mx-auto space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold uppercase tracking-wider text-[#BD93F9] flex items-center gap-1.5">
                  <Filter className="h-3.5 w-3.5" />
                  {lang === 'vi' ? 'Bộ lọc nâng cao' : 'Advanced Filters'}
                </span>
                <button
                  onClick={() => setFilterDrawerOpen(false)}
                  className="text-[#6272A4] hover:text-[#F8F8F2] p-1 cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              {renderFilterControls()}
            </div>
          </div>
        )}
      </header>

      <main className="max-w-7xl mx-auto px-2 sm:px-6 py-2.5 sm:py-4 space-y-2.5 sm:space-y-4">
        {loadingStatus && (
          <div className="rounded-xl border border-[#BD93F9]/40 bg-[#343746] px-4 py-2 text-xs text-[#BD93F9]">
            {loadingStatus}
          </div>
        )}
        {loadError && (
          <div className="rounded-xl border border-[#FF5555]/40 bg-[#FF5555]/15 px-4 py-2 text-xs text-[#FF5555]">
            {loadError}
          </div>
        )}

        {/* Batch action toolbar + View Mode Switcher */}
        {pageItems.length > 0 && (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#44475A] bg-[#21222C]/80 px-2.5 sm:px-3 py-2">
            <div className="flex items-center gap-2">
              <div className="inline-flex rounded-lg border border-[#44475A] bg-[#282A36] p-0.5">
                <button
                  onClick={() => handleSetViewMode('grid')}
                  title={lang === 'vi' ? 'Lưới 2 cột' : '2-column grid'}
                  className={`px-2 py-1 rounded-md text-xs flex items-center gap-1 cursor-pointer transition ${
                    viewMode === 'grid'
                      ? 'bg-[#BD93F9] text-[#282A36] font-bold'
                      : 'text-[#6272A4] hover:text-[#F8F8F2]'
                  }`}
                >
                  <LayoutGrid className="h-3.5 w-3.5" />
                  <span className="hidden xs:inline">2</span>
                </button>
                <button
                  onClick={() => handleSetViewMode('list')}
                  title={lang === 'vi' ? 'Danh sách gọn' : 'Compact list'}
                  className={`px-2 py-1 rounded-md text-xs flex items-center gap-1 cursor-pointer transition ${
                    viewMode === 'list'
                      ? 'bg-[#BD93F9] text-[#282A36] font-bold'
                      : 'text-[#6272A4] hover:text-[#F8F8F2]'
                  }`}
                >
                  <List className="h-3.5 w-3.5" />
                </button>
              </div>
              <span className="text-[11px] sm:text-xs text-[#6272A4]">
                {lang === 'vi'
                  ? `${pageItems.length} / ${filtered.length.toLocaleString()} bài`
                  : `${pageItems.length} / ${filtered.length.toLocaleString()}`}
              </span>
            </div>
            <div className="flex items-center gap-1.5 sm:gap-2">
              <button
                onClick={handleSelectPage}
                className="px-2.5 sm:px-3 py-1.5 rounded-lg border border-[#44475A] bg-[#282A36] hover:border-[#BD93F9] text-[11px] sm:text-xs text-[#F8F8F2] cursor-pointer"
              >
                {lang === 'vi' ? `Chọn (${pageItems.length})` : `Select (${pageItems.length})`}
              </button>
              <button
                disabled={zipping}
                onClick={() => void handleDownloadFilteredTop()}
                className="px-2.5 sm:px-3 py-1.5 rounded-lg border border-[#50FA7B]/40 bg-[#50FA7B]/15 hover:bg-[#50FA7B]/25 disabled:opacity-50 text-[11px] sm:text-xs font-medium text-[#50FA7B] flex items-center gap-1 cursor-pointer"
              >
                <Download className="h-3.5 w-3.5" />
                {zipping && zipProgress
                  ? `${zipProgress}`
                  : lang === 'vi'
                    ? `ZIP (${Math.min(100, filtered.length)})`
                    : `ZIP (${Math.min(100, filtered.length)})`}
              </button>
            </div>
          </div>
        )}

        {/* Cards Grid / Compact List */}
        <div
          className={
            viewMode === 'list'
              ? 'flex flex-col gap-1.5'
              : 'grid grid-cols-2 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-2 sm:gap-3.5'
          }
        >
          {pageItems.map((entry) => (
            <SheetCard
              key={entry.h}
              entry={entry}
              tags={manifest?.tags || []}
              allInstruments={manifest?.instruments || []}
              selected={selectedMap.has(entry.h)}
              isPlaying={playingEntry?.h === entry.h}
              viewMode={viewMode}
              lang={lang}
              onToggleSelect={handleToggleSelect}
              onPlayPreview={handlePlayPreview}
              onOpenDetail={setDetailEntry}
              onDownloadOne={(e) => void handleDownloadOne(e)}
            />
          ))}
        </div>

        {/* Pagination */}
        <div className="flex items-center justify-center gap-3 pt-4">
          <button
            disabled={page === 0}
            onClick={() => {
              setPage((p) => Math.max(0, p - 1));
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            className="min-h-[42px] px-4 rounded-xl border border-[#44475A] bg-[#21222C] disabled:opacity-40 text-xs font-medium text-[#F8F8F2] flex items-center gap-1 cursor-pointer"
          >
            <ChevronLeft className="h-4 w-4" />
            {lang === 'vi' ? 'Trước' : 'Prev'}
          </button>
          <span className="text-xs text-[#6272A4] tabular-nums">
            {page + 1} / {totalPages}
          </span>
          <button
            disabled={page + 1 >= totalPages}
            onClick={() => {
              setPage((p) => Math.min(totalPages - 1, p + 1));
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            className="min-h-[42px] px-4 rounded-xl border border-[#44475A] bg-[#21222C] disabled:opacity-40 text-xs font-medium text-[#F8F8F2] flex items-center gap-1 cursor-pointer"
          >
            {lang === 'vi' ? 'Sau' : 'Next'}
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      </main>

      {/* Bottom Floating Mini-Player + ZIP Cart Bar (Mobile-friendly) */}
      {(playingEntry || selectedMap.size > 0) && (
        <div className="fixed bottom-3 inset-x-3 z-40 max-w-3xl mx-auto space-y-2">
          {playingEntry && (
            <div className="rounded-2xl border border-[#50FA7B]/50 bg-[#21222C]/95 backdrop-blur-xl px-4 py-2.5 shadow-2xl flex items-center justify-between gap-3">
              <div className="min-w-0">
                <div className="text-xs font-semibold text-[#F8F8F2] truncate">{playingEntry.t}</div>
                <div className="text-[11px] text-[#50FA7B] tabular-nums">
                  {Math.floor(playingPosMs / 1000)}s / {Math.floor(playingDurMs / 1000)}s
                </div>
              </div>
              <button
                onClick={() => {
                  playerRef.current?.stop();
                  setPlayingEntry(null);
                }}
                className="h-9 px-3 rounded-xl bg-[#50FA7B] hover:bg-[#69FF94] text-xs font-bold text-[#282A36] flex items-center gap-1 cursor-pointer"
              >
                <Square className="h-3.5 w-3.5" />
                {lang === 'vi' ? 'Dừng' : 'Stop'}
              </button>
            </div>
          )}

          {selectedMap.size > 0 && (
            <div className="rounded-2xl border border-[#BD93F9]/50 bg-[#343746]/95 backdrop-blur-xl px-4 py-2.5 shadow-2xl flex items-center justify-between gap-3">
              <div className="flex items-center gap-2 text-xs font-semibold text-[#F8F8F2]">
                <Package className="h-4 w-4 text-[#BD93F9]" />
                <span>
                  {lang === 'vi' ? `Đã chọn ${selectedMap.size} bài` : `${selectedMap.size} selected`}
                </span>
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => setSelectedMap(new Map())}
                  className="px-3 py-1.5 rounded-xl border border-[#6272A4] text-xs text-[#F8F8F2]/80 cursor-pointer"
                >
                  {lang === 'vi' ? 'Bỏ chọn' : 'Clear'}
                </button>
                <button
                  disabled={zipping}
                  onClick={() => void handleDownloadZip()}
                  className="px-4 py-1.5 rounded-xl bg-[#BD93F9] hover:bg-[#CAA9FA] disabled:opacity-50 text-xs font-bold text-[#282A36] flex items-center gap-1.5 cursor-pointer"
                >
                  <Download className="h-3.5 w-3.5" />
                  {zipping ? (lang === 'vi' ? 'Đang nén...' : 'Zipping...') : 'ZIP'}
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {detailEntry && (
        <SheetDetailModal
          entry={detailEntry}
          session={session}
          allInstruments={manifest?.instruments || []}
          player={playerRef.current}
          previewPrefs={previewPrefs}
          onUpdatePrefs={updatePreviewPrefs}
          lang={lang}
          onClose={() => setDetailEntry(null)}
          onDownload={(e, raw, fname) => void handleDownloadOne(e, raw, fname)}
        />
      )}
    </div>
  );
}
