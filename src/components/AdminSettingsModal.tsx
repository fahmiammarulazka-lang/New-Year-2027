import { useState, useEffect, type FormEvent } from 'react';
import {
  X,
  Lock,
  Zap,
  RotateCcw,
  CalendarClock,
  CheckCircle2,
  LogOut,
  MessageSquare,
  Type,
  Pencil,
  Trash2,
  Pin,
  Music2,
  Play,
  Square,
} from 'lucide-react';
import type {
  CelebrationPhase,
  MusicConfig,
  MusicTrackId,
  SeparateDateTimeParts,
  SiteContentConfig,
  TimezoneOffsetOption,
  WishItem,
} from '../shared/types';
import {
  DEFAULT_SITE_CONTENT,
  MUSIC_TRACKS,
  applyYearToSiteContent,
  buildNewYearTargetMs,
  formatIndonesianDateTime,
  parseSeparateDateTimeFields,
  sortWishesFeaturedFirst,
  timestampToSeparateFields,
  validateCelebrationYear,
} from '../shared/countdown';
import { INDONESIA_REGIONS, formatLocationLabel } from '../data/indonesiaRegions';
import { audioEngine } from '../utils/audioEngine';
import type { ResolvedTimezoneInfo } from '../shared/timezone';

type AdminTab = 'waktu' | 'pesan' | 'teks';

interface AdminSettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  adminToken: string | null;
  celebrationYear: number;
  targetTimeMs: number;
  serverNow: number;
  phase: CelebrationPhase;
  wishes: WishItem[];
  siteContent: SiteContentConfig;
  musicConfig: MusicConfig;
  timezoneInfo: ResolvedTimezoneInfo;
  onVerifyPin: (pin: string) => Promise<{ ok: boolean; error?: string }>;
  onLogout: () => void;
  onUpdateYear: (year: number, offset: string) => Promise<{ ok: boolean; error?: string }>;
  onUpdateTargetTime: (targetTimeMs: number) => Promise<{ ok: boolean; error?: string }>;
  onTriggerNow: () => Promise<{ ok: boolean; error?: string }>;
  onResetDefault: () => Promise<{ ok: boolean; error?: string }>;
  onUpdateMusic: (config: MusicConfig) => Promise<{ ok: boolean; error?: string }>;
  onEditWish: (
    id: string,
    payload: { name?: string; location?: string; message?: string; featured?: boolean }
  ) => Promise<{ ok: boolean; error?: string }>;
  onDeleteWish: (id: string) => Promise<void>;
  onClearAllWishes: () => Promise<{ ok: boolean; error?: string }>;
  onUpdateContent: (content: SiteContentConfig) => Promise<{ ok: boolean; error?: string }>;
  onResetContent: () => Promise<{ ok: boolean; error?: string }>;
}

const TIMEZONE_OPTIONS: Array<{ value: TimezoneOffsetOption; label: string }> = [
  { value: '+07:00', label: 'WIB (UTC+7)' },
  { value: '+08:00', label: 'WITA (UTC+8)' },
  { value: '+09:00', label: 'WIT (UTC+9)' },
  { value: 'Z', label: 'UTC (GMT+0)' },
  { value: 'local', label: 'Zona Waktu Perangkat' },
];

export function AdminSettingsModal({
  isOpen,
  onClose,
  adminToken,
  celebrationYear,
  targetTimeMs,
  serverNow,
  phase,
  wishes,
  siteContent,
  musicConfig,
  timezoneInfo,
  onVerifyPin,
  onLogout,
  onUpdateYear,
  onUpdateTargetTime,
  onTriggerNow,
  onResetDefault,
  onUpdateMusic,
  onEditWish,
  onDeleteWish,
  onClearAllWishes,
  onUpdateContent,
  onResetContent,
}: AdminSettingsModalProps) {
  const [activeTab, setActiveTab] = useState<AdminTab>('waktu');
  const [pin, setPin] = useState('');
  const [pinError, setPinError] = useState<string | null>(null);
  const [verifying, setVerifying] = useState(false);

  // Schedule tab state — separate numeric fields
  const [offset, setOffset] = useState<TimezoneOffsetOption>(timezoneInfo.offsetOption);
  const [timeFields, setTimeFields] = useState<SeparateDateTimeParts>({
    day: '01',
    month: '01',
    year: '2027',
    hour: '00',
    minute: '00',
    second: '00',
  });

  // Music selection state (below time controls)
  const [draftMusic, setDraftMusic] = useState<MusicConfig>(musicConfig);
  const [previewingId, setPreviewingId] = useState<MusicTrackId | null>(null);

  // Messages tab state
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState('');
  const [editProvince, setEditProvince] = useState('');
  const [editRegency, setEditRegency] = useState('');
  const [editMessage, setEditMessage] = useState('');
  const [confirmClearAll, setConfirmClearAll] = useState(false);

  // Texts tab state
  const [draftContent, setDraftContent] = useState<SiteContentConfig>(siteContent);
  const [yearDraft, setYearDraft] = useState<string>(String(celebrationYear));

  // Feedback
  const [actionError, setActionError] = useState<string | null>(null);
  const [actionSuccess, setActionSuccess] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    setOffset(timezoneInfo.offsetOption);
  }, [timezoneInfo.offsetOption]);

  useEffect(() => {
    setYearDraft(String(celebrationYear));
  }, [celebrationYear]);

  useEffect(() => {
    if (!isOpen) {
      audioEngine.stopPreview();
      setPreviewingId(null);
      return;
    }
    setTimeFields(timestampToSeparateFields(targetTimeMs, offset));
    setDraftContent(siteContent);
    setDraftMusic(musicConfig);
    setYearDraft(String(celebrationYear));
    setActionError(null);
    setActionSuccess(null);
    setConfirmClearAll(false);
    setEditingId(null);
  }, [isOpen, targetTimeMs, offset, siteContent, musicConfig, celebrationYear]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        audioEngine.stopPreview();
        setPreviewingId(null);
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const sortedWishes = sortWishesFeaturedFirst(wishes);
  const editRegencies =
    INDONESIA_REGIONS.find((entry) => entry.province === editProvince)?.regencies ?? [];

  const showNotice = (msg: string) => {
    setActionError(null);
    setActionSuccess(msg);
  };

  const handlePinSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setPinError(null);
    if (!pin.trim()) {
      setPinError('Silakan masukkan PIN terlebih dahulu.');
      return;
    }
    setVerifying(true);
    const result = await onVerifyPin(pin.trim());
    setVerifying(false);
    if (!result.ok) {
      setPinError(result.error || 'PIN yang dimasukkan salah. Silakan periksa kembali.');
      return;
    }
    setPin('');
    setPinError(null);
  };

  const handleSaveCustomTime = async (e: FormEvent) => {
    e.preventDefault();
    setActionError(null);
    setActionSuccess(null);
    const parsed = parseSeparateDateTimeFields(timeFields, offset);
    if (!parsed.ok) {
      setActionError(parsed.error);
      return;
    }
    setBusy(true);
    const result = await onUpdateTargetTime(parsed.timestampMs);
    setBusy(false);
    if (!result.ok) {
      setActionError(result.error || 'Gagal menyimpan waktu ledakan.');
      return;
    }
    showNotice('Waktu ledakan diperbarui & disinkronkan ke seluruh pengunjung.');
  };

  const applyQuickOffset = async (msFromNow: number, label: string) => {
    setActionError(null);
    setActionSuccess(null);
    setBusy(true);
    const result = await onUpdateTargetTime(serverNow + msFromNow);
    setBusy(false);
    if (!result.ok) {
      setActionError(result.error || 'Gagal mengatur jadwal cepat.');
      return;
    }
    showNotice(`Jadwal disetel ke ${label} & langsung tersinkron.`);
  };

  const handleTriggerNow = async () => {
    setActionError(null);
    setActionSuccess(null);
    setBusy(true);
    const result = await onTriggerNow();
    setBusy(false);
    if (!result.ok) {
      setActionError(result.error || 'Gagal memicu ledakan kembang api.');
      return;
    }
    audioEngine.stopPreview();
    setPreviewingId(null);
    onClose();
  };

  const handleApplyYear = async () => {
    setActionError(null);
    setActionSuccess(null);
    const check = validateCelebrationYear(yearDraft);
    if (!check.ok) {
      setActionError(check.error);
      return;
    }
    setBusy(true);
    const tzOffset = offset === 'local' ? '+07:00' : offset;
    const result = await onUpdateYear(check.year, tzOffset);
    setBusy(false);
    if (!result.ok) {
      setActionError(result.error || 'Gagal mengganti tahun perayaan.');
      return;
    }
    showNotice(
      `Tahun perayaan diganti ke ${check.year}. Semua teks tahun & target hitung mundur (1 Jan ${check.year}) telah disinkronkan.`
    );
  };

  const handleReset = async () => {
    setActionError(null);
    setActionSuccess(null);
    setBusy(true);
    const result = await onResetDefault();
    setBusy(false);
    if (!result.ok) {
      setActionError(result.error || 'Gagal mengembalikan hitung mundur.');
      return;
    }
    setTimeFields(timestampToSeparateFields(buildNewYearTargetMs(celebrationYear, '+07:00'), offset));
    showNotice(`Hitung mundur dikembalikan ke 1 Januari ${celebrationYear} pukul 00:00:00 WIB.`);
  };

  const handleTogglePreview = async (trackId: MusicTrackId) => {
    const playing = await audioEngine.previewTrack(trackId);
    setPreviewingId(playing ? trackId : null);
  };

  const handleSaveMusic = async () => {
    setActionError(null);
    setActionSuccess(null);
    setBusy(true);
    const result = await onUpdateMusic(draftMusic);
    setBusy(false);
    if (!result.ok) {
      setActionError(result.error || 'Gagal menyimpan pengaturan lagu.');
      return;
    }
    const selectedTitle =
      MUSIC_TRACKS.find((t) => t.id === draftMusic.trackId)?.title || 'Backsound Perayaan Kosmik';
    showNotice(
      draftMusic.enabled
        ? `Lagu "${selectedTitle}" diaktifkan & disinkronkan ke seluruh pengunjung.`
        : 'Lagu latar dinonaktifkan (tanpa lagu) untuk seluruh pengunjung.'
    );
  };

  const updateTimeField = (key: keyof SeparateDateTimeParts, raw: string, maxLen: number) => {
    const digitsOnly = raw.replace(/\D/g, '').slice(0, maxLen);
    setTimeFields((prev) => ({ ...prev, [key]: digitsOnly }));
  };

  const livePreviewParsed = parseSeparateDateTimeFields(timeFields, offset);

  const startEditWish = (wish: WishItem) => {
    setEditingId(wish.id);
    setEditName(wish.name);
    setEditMessage(wish.message);
    if (wish.location && wish.location.includes(',')) {
      const [reg, prov] = wish.location.split(',').map((s) => s.trim());
      setEditProvince(prov || '');
      setEditRegency(reg || '');
    } else {
      setEditProvince('');
      setEditRegency('');
    }
    setActionError(null);
    setActionSuccess(null);
  };

  const handleSaveWishEdit = async (e: FormEvent) => {
    e.preventDefault();
    if (!editingId) return;
    setBusy(true);
    const loc =
      editProvince && editRegency ? formatLocationLabel(editRegency, editProvince) : undefined;
    const result = await onEditWish(editingId, {
      name: editName.trim(),
      location: loc,
      message: editMessage.trim(),
    });
    setBusy(false);
    if (!result.ok) {
      setActionError(result.error || 'Gagal menyimpan perubahan pesan.');
      return;
    }
    setEditingId(null);
    showNotice('Pesan berhasil diperbarui secara langsung.');
  };

  const handleToggleFeatured = async (wish: WishItem) => {
    setBusy(true);
    const result = await onEditWish(wish.id, { featured: !wish.featured });
    setBusy(false);
    if (!result.ok) {
      setActionError(result.error || 'Gagal mengubah sorotan pesan.');
      return;
    }
    showNotice(wish.featured ? 'Sorotan pesan dilepas.' : 'Pesan disorot di urutan teratas.');
  };

  const handleClearAll = async () => {
    setBusy(true);
    const result = await onClearAllWishes();
    setBusy(false);
    setConfirmClearAll(false);
    if (!result.ok) {
      setActionError(result.error || 'Gagal menghapus semua pesan.');
      return;
    }
    showNotice('Seluruh pesan ucapan telah dihapus.');
  };

  const handleSaveContent = async (e: FormEvent) => {
    e.preventDefault();
    setActionError(null);
    setActionSuccess(null);
    setBusy(true);
    const result = await onUpdateContent(draftContent);
    setBusy(false);
    if (!result.ok) {
      setActionError(result.error || 'Gagal menyimpan perubahan teks.');
      return;
    }
    showNotice('Teks tampilan berhasil diperbarui ke semua pengunjung.');
  };

  const handleResetContent = async () => {
    setBusy(true);
    const result = await onResetContent();
    setBusy(false);
    if (!result.ok) {
      setActionError(result.error || 'Gagal mengembalikan teks asli.');
      return;
    }
    setDraftContent(applyYearToSiteContent(DEFAULT_SITE_CONTENT, celebrationYear));
    showNotice(`Seluruh teks tampilan dikembalikan ke bawaan tahun ${celebrationYear}.`);
  };

  const renderYearSwitcherCard = (idPrefix: string) => (
    <div className="rounded-xl border border-[#f7e29a]/40 bg-[#040714]/70 p-4">
      <div className="mb-2 flex items-center justify-between gap-2">
        <label
          htmlFor={`${idPrefix}-celebration-year`}
          className="text-xs font-semibold tracking-wider text-[#f7e29a] uppercase"
        >
          Tahun Perayaan
        </label>
        <span className="text-[11px] tabular-nums text-slate-400">
          Aktif: <strong className="font-semibold text-[#fff4d4]">{celebrationYear}</strong>
        </span>
      </div>
      <div className="flex items-center gap-2">
        <input
          id={`${idPrefix}-celebration-year`}
          data-testid={`admin-year-input-${idPrefix}`}
          type="text"
          inputMode="numeric"
          maxLength={4}
          placeholder={String(celebrationYear)}
          value={yearDraft}
          onChange={(e) => setYearDraft(e.target.value.replace(/\D/g, '').slice(0, 4))}
          className="w-28 min-h-[40px] rounded-xl border border-slate-400/30 bg-[#0a1026]/90 px-3 py-2 text-center text-sm font-semibold text-[#fff4d4] tabular-nums focus:border-[#f7e29a] focus:outline-none"
        />
        <button
          type="button"
          data-testid={`admin-year-apply-${idPrefix}`}
          disabled={busy}
          onClick={() => void handleApplyYear()}
          className="inline-flex min-h-[40px] flex-1 items-center justify-center rounded-xl bg-gradient-to-b from-[#f3d474] via-[#d4af37] to-[#a98123] px-4 py-2 text-xs font-semibold text-[#080d1d] transition-all hover:brightness-105 active:scale-[0.985] disabled:opacity-60 cursor-pointer"
        >
          Terapkan Tahun
        </button>
      </div>
      <p className="mt-2 text-[11px] leading-relaxed text-slate-300/80">
        Mengganti semua angka tahun di judul, ucapan, galeri, footer & pratinjau sekaligus menggeser target ke 1 Januari tahun tersebut untuk semua pengunjung.
      </p>
    </div>
  );

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#040714]/84 p-4 backdrop-blur-md"
      role="dialog"
      aria-modal="true"
      aria-label={adminToken ? 'Panel Pengaturan Perayaan' : 'Verifikasi PIN Pengaturan'}
      onClick={onClose}
    >
      <div
        className={`animate-soft-reveal relative w-full overflow-hidden rounded-2xl border border-[#d4af37]/48 bg-[#0a1026]/96 shadow-[0_28px_80px_rgba(0,0,0,0.85)] ${
          adminToken ? 'max-w-xl' : 'max-w-md'
        }`}
        onClick={(e) => e.stopPropagation()}
      >
        <div
          className="pointer-events-none h-px w-full bg-gradient-to-r from-transparent via-[#fff6d1]/75 to-transparent"
          aria-hidden="true"
        />

        {/* Modal header */}
        <div className="flex items-center justify-between border-b border-[#d4af37]/20 px-6 py-4">
          <div className="flex items-center gap-2.5">
            {adminToken ? (
              <CalendarClock className="h-5 w-5 text-[#f7e29a]" aria-hidden="true" />
            ) : (
              <Lock className="h-4 w-4 text-[#f7e29a]" aria-hidden="true" />
            )}
            <h2 className="font-display text-base font-semibold tracking-wide text-[#f8e7b2]">
              {adminToken ? 'Pengaturan Perayaan' : 'Akses Terkunci'}
            </h2>
          </div>

          <div className="flex items-center gap-2">
            {adminToken && (
              <button
                type="button"
                onClick={onLogout}
                aria-label="Kunci kembali pengaturan"
                title="Kunci Pengaturan"
                className="flex h-8 w-8 items-center justify-center rounded-full text-slate-400 transition-colors hover:bg-slate-400/10 hover:text-slate-100 cursor-pointer"
              >
                <LogOut className="h-4 w-4" />
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Tutup jendela pengaturan"
              className="flex h-8 w-8 items-center justify-center rounded-full text-slate-400 transition-colors hover:bg-slate-400/10 hover:text-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#f7e29a] cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {!adminToken ? (
          <form onSubmit={handlePinSubmit} className="space-y-4 p-6">
            <p className="text-sm leading-relaxed text-slate-300">
              Masukkan PIN pengelola untuk membuka kontrol waktu ledakan, kelola pesan ucapan, dan atur teks perayaan.
            </p>

            <div>
              <label
                htmlFor="admin-pin-input"
                className="mb-1.5 block text-xs font-medium tracking-wide text-[#e6c667]"
              >
                PIN Pengaturan
              </label>
              <input
                id="admin-pin-input"
                type="password"
                inputMode="numeric"
                autoComplete="off"
                autoFocus
                value={pin}
                onChange={(e) => {
                  setPin(e.target.value);
                  if (pinError) setPinError(null);
                }}
                placeholder="Masukkan PIN"
                className="w-full min-h-[44px] rounded-xl border border-slate-400/30 bg-[#040714]/80 px-4 py-2.5 text-sm tracking-[0.22em] text-slate-100 placeholder:tracking-normal placeholder:text-slate-500 transition-all focus:border-[#f7e29a] focus:shadow-[0_0_0_3px_rgba(212,175,55,0.22)] focus:outline-none"
              />
            </div>

            {pinError && (
              <p
                role="alert"
                className="rounded-xl border border-amber-400/35 bg-amber-950/35 px-3.5 py-2.5 text-xs text-amber-200"
              >
                {pinError}
              </p>
            )}

            <button
              type="submit"
              disabled={verifying}
              className="inline-flex min-h-[44px] w-full items-center justify-center rounded-xl bg-gradient-to-b from-[#f3d474] via-[#d4af37] to-[#a98123] px-5 py-2.5 text-sm font-semibold text-[#080d1d] shadow-[0_8px_24px_rgba(212,175,55,0.26)] transition-all hover:brightness-105 active:scale-[0.985] disabled:opacity-60 cursor-pointer"
            >
              {verifying ? 'Memverifikasi...' : 'Buka Pengaturan'}
            </button>
          </form>
        ) : (
          <div>
            {/* Clean Segmented Tabs */}
            <div className="flex gap-1 border-b border-[#d4af37]/20 bg-[#040714]/50 px-4 py-2">
              <button
                type="button"
                onClick={() => {
                  setActiveTab('waktu');
                  setActionError(null);
                  setActionSuccess(null);
                }}
                className={`inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-xs font-medium transition-colors cursor-pointer ${
                  activeTab === 'waktu'
                    ? 'bg-[#d4af37]/20 text-[#fff4d4] border border-[#d4af37]/45'
                    : 'text-slate-400 hover:text-slate-100 border border-transparent'
                }`}
              >
                <CalendarClock className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Waktu</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setActiveTab('pesan');
                  setActionError(null);
                  setActionSuccess(null);
                }}
                className={`inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-xs font-medium transition-colors cursor-pointer ${
                  activeTab === 'pesan'
                    ? 'bg-[#d4af37]/20 text-[#fff4d4] border border-[#d4af37]/45'
                    : 'text-slate-400 hover:text-slate-100 border border-transparent'
                }`}
              >
                <MessageSquare className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Pesan ({wishes.length})</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setActiveTab('teks');
                  setActionError(null);
                  setActionSuccess(null);
                }}
                className={`inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-xs font-medium transition-colors cursor-pointer ${
                  activeTab === 'teks'
                    ? 'bg-[#d4af37]/20 text-[#fff4d4] border border-[#d4af37]/45'
                    : 'text-slate-400 hover:text-slate-100 border border-transparent'
                }`}
              >
                <Type className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Teks</span>
              </button>
            </div>

            <div className="max-h-[72vh] overflow-y-auto p-6">
              {actionError && (
                <p
                  role="alert"
                  className="mb-4 rounded-xl border border-rose-400/35 bg-rose-950/45 px-3.5 py-2.5 text-xs text-rose-200"
                >
                  {actionError}
                </p>
              )}

              {actionSuccess && (
                <p
                  role="status"
                  className="mb-4 flex items-center gap-2 rounded-xl border border-emerald-400/35 bg-emerald-950/40 px-3.5 py-2.5 text-xs text-emerald-200"
                >
                  <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>{actionSuccess}</span>
                </p>
              )}

              {/* TAB 1: WAKTU & PEMICU */}
              {activeTab === 'waktu' && (
                <div className="space-y-5">
                  <div className="rounded-xl border border-[#d4af37]/22 bg-[#040714]/65 px-4 py-3 text-xs text-slate-300">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-slate-400">Status saat ini</span>
                      <span className="font-medium text-[#f7e29a]">
                        {phase === 'countdown'
                          ? 'Hitung Mundur Aktif'
                          : phase === 'finale'
                          ? 'Ledakan Kembang Api'
                          : 'Mode Perayaan'}
                      </span>
                    </div>
                    <div className="mt-1.5 flex items-center justify-between gap-2">
                      <span className="text-slate-400">Jadwal ledakan</span>
                      <span className="tabular-nums text-slate-200">
                        {formatIndonesianDateTime(targetTimeMs, timezoneInfo.timeZone)}{' '}
                        {timezoneInfo.shortLabel}
                      </span>
                    </div>
                  </div>

                  {renderYearSwitcherCard('waktu')}

                  <div>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={handleTriggerNow}
                      className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#d946ef] via-[#e11d48] to-[#f59e0b] px-5 py-3 text-sm font-bold tracking-[0.12em] text-white shadow-[0_12px_32px_rgba(225,29,72,0.34)] transition-all hover:brightness-110 active:scale-[0.98] disabled:opacity-60 cursor-pointer"
                    >
                      <Zap className="h-4 w-4" aria-hidden="true" />
                      <span>PERCEPATAN</span>
                    </button>
                    <p className="mt-1.5 text-center text-xs text-slate-400">
                      Memicu ledakan BOOM & kembang api serentak sekarang untuk semua pengunjung.
                    </p>
                  </div>

                  <form
                    onSubmit={handleSaveCustomTime}
                    className="space-y-3.5 border-t border-slate-500/20 pt-4"
                  >
                    <h3 className="text-xs font-semibold tracking-wider text-[#e6c667] uppercase">
                      Atur Tanggal & Waktu (Ketik Terpisah)
                    </h3>

                    {/* Row 1: Tanggal / Bulan / Tahun */}
                    <div className="grid grid-cols-3 gap-2.5">
                      <div>
                        <label htmlFor="target-day" className="mb-1 block text-xs text-slate-300">
                          Tanggal
                        </label>
                        <input
                          id="target-day"
                          type="text"
                          inputMode="numeric"
                          placeholder="01"
                          value={timeFields.day}
                          onChange={(e) => updateTimeField('day', e.target.value, 2)}
                          className="w-full min-h-[42px] rounded-xl border border-slate-400/25 bg-[#040714]/75 px-3 py-2 text-center text-sm font-medium text-slate-100 tabular-nums focus:border-[#f7e29a] focus:outline-none"
                        />
                      </div>
                      <div>
                        <label htmlFor="target-month" className="mb-1 block text-xs text-slate-300">
                          Bulan
                        </label>
                        <input
                          id="target-month"
                          type="text"
                          inputMode="numeric"
                          placeholder="01"
                          value={timeFields.month}
                          onChange={(e) => updateTimeField('month', e.target.value, 2)}
                          className="w-full min-h-[42px] rounded-xl border border-slate-400/25 bg-[#040714]/75 px-3 py-2 text-center text-sm font-medium text-slate-100 tabular-nums focus:border-[#f7e29a] focus:outline-none"
                        />
                      </div>
                      <div>
                        <label htmlFor="target-year" className="mb-1 block text-xs text-slate-300">
                          Tahun
                        </label>
                        <input
                          id="target-year"
                          type="text"
                          inputMode="numeric"
                          placeholder="2027"
                          value={timeFields.year}
                          onChange={(e) => updateTimeField('year', e.target.value, 4)}
                          className="w-full min-h-[42px] rounded-xl border border-slate-400/25 bg-[#040714]/75 px-3 py-2 text-center text-sm font-medium text-slate-100 tabular-nums focus:border-[#f7e29a] focus:outline-none"
                        />
                      </div>
                    </div>

                    {/* Row 2: Jam / Menit / Detik */}
                    <div className="grid grid-cols-3 gap-2.5">
                      <div>
                        <label htmlFor="target-hour" className="mb-1 block text-xs text-slate-300">
                          Jam
                        </label>
                        <input
                          id="target-hour"
                          type="text"
                          inputMode="numeric"
                          placeholder="00"
                          value={timeFields.hour}
                          onChange={(e) => updateTimeField('hour', e.target.value, 2)}
                          className="w-full min-h-[42px] rounded-xl border border-slate-400/25 bg-[#040714]/75 px-3 py-2 text-center text-sm font-medium text-slate-100 tabular-nums focus:border-[#f7e29a] focus:outline-none"
                        />
                      </div>
                      <div>
                        <label htmlFor="target-minute" className="mb-1 block text-xs text-slate-300">
                          Menit
                        </label>
                        <input
                          id="target-minute"
                          type="text"
                          inputMode="numeric"
                          placeholder="00"
                          value={timeFields.minute}
                          onChange={(e) => updateTimeField('minute', e.target.value, 2)}
                          className="w-full min-h-[42px] rounded-xl border border-slate-400/25 bg-[#040714]/75 px-3 py-2 text-center text-sm font-medium text-slate-100 tabular-nums focus:border-[#f7e29a] focus:outline-none"
                        />
                      </div>
                      <div>
                        <label htmlFor="target-second" className="mb-1 block text-xs text-slate-300">
                          Detik
                        </label>
                        <input
                          id="target-second"
                          type="text"
                          inputMode="numeric"
                          placeholder="00"
                          value={timeFields.second}
                          onChange={(e) => updateTimeField('second', e.target.value, 2)}
                          className="w-full min-h-[42px] rounded-xl border border-slate-400/25 bg-[#040714]/75 px-3 py-2 text-center text-sm font-medium text-slate-100 tabular-nums focus:border-[#f7e29a] focus:outline-none"
                        />
                      </div>
                    </div>

                    <p className="text-[11px] text-slate-400">
                      {livePreviewParsed.ok ? (
                        <>
                          Pratinjau:{' '}
                          <span className="tabular-nums text-[#f7e29a]">
                            {formatIndonesianDateTime(livePreviewParsed.timestampMs, timezoneInfo.timeZone)}{' '}
                            {timezoneInfo.shortLabel}
                          </span>
                        </>
                      ) : (
                        <span className="text-amber-300">{livePreviewParsed.error}</span>
                      )}
                    </p>

                    <div>
                      <label htmlFor="target-timezone" className="mb-1 block text-xs text-slate-300">
                        Zona Waktu
                      </label>
                      <select
                        id="target-timezone"
                        value={offset}
                        onChange={(e) => setOffset(e.target.value as TimezoneOffsetOption)}
                        className="w-full min-h-[42px] rounded-xl border border-slate-400/25 bg-[#040714]/75 px-3 py-2 text-sm text-slate-100 focus:border-[#f7e29a] focus:outline-none"
                      >
                        {TIMEZONE_OPTIONS.map((tz) => (
                          <option key={tz.value} value={tz.value} className="bg-[#0a1026]">
                            {tz.label}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => applyQuickOffset(10_000, '+10 detik dari sekarang')}
                        className="rounded-lg border border-[#d4af37]/30 bg-[#040714]/55 px-3 py-1.5 text-xs text-[#f7e29a] transition-colors hover:border-[#f7e29a] cursor-pointer"
                      >
                        +10 Detik (Uji Bola Cahaya)
                      </button>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => applyQuickOffset(60_000, '+1 menit dari sekarang')}
                        className="rounded-lg border border-[#d4af37]/30 bg-[#040714]/55 px-3 py-1.5 text-xs text-[#f7e29a] transition-colors hover:border-[#f7e29a] cursor-pointer"
                      >
                        +1 Menit
                      </button>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={handleReset}
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-400/30 bg-[#040714]/55 px-3 py-1.5 text-xs text-slate-200 transition-colors hover:border-slate-300 cursor-pointer"
                      >
                        <RotateCcw className="h-3 w-3" aria-hidden="true" />
                        <span>1 Jan {celebrationYear}</span>
                      </button>
                    </div>

                    <button
                      type="submit"
                      disabled={busy}
                      className="inline-flex min-h-[42px] w-full items-center justify-center rounded-xl bg-gradient-to-b from-[#f3d474] via-[#d4af37] to-[#a98123] px-4 py-2 text-sm font-semibold text-[#080d1d] transition-all hover:brightness-105 active:scale-[0.985] disabled:opacity-60 cursor-pointer"
                    >
                      Simpan Waktu Ledakan
                    </button>
                  </form>

                  {/* PILIHAN LAGU (tepat di bawah pengaturan waktu) */}
                  <div className="space-y-3.5 border-t border-slate-500/20 pt-5">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <Music2 className="h-4 w-4 text-[#f7e29a]" aria-hidden="true" />
                        <h3 className="text-xs font-semibold tracking-wider text-[#e6c667] uppercase">
                          Pilihan Lagu
                        </h3>
                      </div>
                      <span className="text-[11px] text-slate-400">
                        {draftMusic.enabled ? 'Aktif' : 'Tanpa Lagu'}
                      </span>
                    </div>

                    {/* Tombol Pilih Lagu atau Tidak */}
                    <div
                      className="grid grid-cols-2 gap-2"
                      role="group"
                      aria-label="Aktifkan atau nonaktifkan lagu perayaan"
                    >
                      <button
                        type="button"
                        aria-pressed={draftMusic.enabled}
                        onClick={() => setDraftMusic((prev) => ({ ...prev, enabled: true }))}
                        className={`min-h-[40px] rounded-xl border px-3 py-2 text-xs font-semibold transition-all cursor-pointer ${
                          draftMusic.enabled
                            ? 'border-[#f7e29a]/70 bg-[#d4af37]/20 text-[#fff4d4] shadow-[0_0_16px_rgba(212,175,55,0.2)]'
                            : 'border-slate-500/30 bg-[#040714]/55 text-slate-400 hover:border-slate-400/50 hover:text-slate-200'
                        }`}
                      >
                        Pilih Lagu
                      </button>
                      <button
                        type="button"
                        aria-pressed={!draftMusic.enabled}
                        onClick={() => {
                          audioEngine.stopPreview();
                          setPreviewingId(null);
                          setDraftMusic((prev) => ({ ...prev, enabled: false }));
                        }}
                        className={`min-h-[40px] rounded-xl border px-3 py-2 text-xs font-semibold transition-all cursor-pointer ${
                          !draftMusic.enabled
                            ? 'border-[#f7e29a]/60 bg-slate-500/20 text-slate-100'
                            : 'border-slate-500/30 bg-[#040714]/55 text-slate-400 hover:border-slate-400/50 hover:text-slate-200'
                        }`}
                      >
                        Tidak (Tanpa Lagu)
                      </button>
                    </div>

                    {draftMusic.enabled && (
                      <div className="space-y-2">
                        {MUSIC_TRACKS.map((track, index) => {
                          const selected = draftMusic.trackId === track.id;
                          const isPreviewing = previewingId === track.id;
                          return (
                            <div
                              key={track.id}
                              onClick={() =>
                                setDraftMusic((prev) => ({ ...prev, trackId: track.id }))
                              }
                              role="radio"
                              aria-checked={selected}
                              tabIndex={0}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter' || e.key === ' ') {
                                  e.preventDefault();
                                  setDraftMusic((prev) => ({ ...prev, trackId: track.id }));
                                }
                              }}
                              className={`flex items-center justify-between gap-3 rounded-xl border p-3.5 transition-colors cursor-pointer ${
                                selected
                                  ? 'border-[#f7e29a]/60 bg-[#d4af37]/12'
                                  : 'border-slate-500/25 bg-[#040714]/55 hover:border-slate-400/45'
                              }`}
                            >
                              <div className="min-w-0 flex-1">
                                <p className="text-sm font-semibold text-[#fff4d4]">
                                  {index + 1}. {track.title}
                                </p>
                                <p className="mt-0.5 text-[11px] leading-relaxed text-slate-300/85">
                                  {track.subtitle}
                                </p>
                              </div>
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  void handleTogglePreview(track.id);
                                }}
                                aria-label={
                                  isPreviewing
                                    ? `Hentikan cuplikan ${track.title}`
                                    : `Dengar cuplikan ${track.title}`
                                }
                                className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-[#d4af37]/45 bg-[#040714]/75 px-2.5 py-1.5 text-xs font-medium text-[#f7e29a] transition-colors hover:border-[#f7e29a] hover:bg-[#d4af37]/15 cursor-pointer"
                              >
                                {isPreviewing ? (
                                  <>
                                    <Square className="h-3 w-3 fill-current" aria-hidden="true" />
                                    <span>Stop</span>
                                  </>
                                ) : (
                                  <>
                                    <Play className="h-3 w-3 fill-current" aria-hidden="true" />
                                    <span>Dengar</span>
                                  </>
                                )}
                              </button>
                            </div>
                          );
                        })}
                      </div>
                    )}

                    {/* Soundback Perayaan preview info */}
                    <div className="flex items-center justify-between gap-3 rounded-xl border border-[#d4af37]/25 bg-[#040714]/55 p-3">
                      <div className="min-w-0 flex-1">
                        <p className="text-xs font-semibold text-[#f7e29a]">
                          Soundback Perayaan (Otomatis saat BOOM)
                        </p>
                        <p className="mt-0.5 text-[11px] leading-relaxed text-slate-300/80">
                          Sorak tepuk tangan, fanfare terompet megah, dan denting lonceng tahun baru menyertai ledakan.
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setPreviewingId(null);
                          void audioEngine.previewSoundback();
                        }}
                        aria-label="Uji soundback perayaan"
                        className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-[#d4af37]/40 bg-[#040714]/75 px-2.5 py-1.5 text-xs font-medium text-[#f7e29a] transition-colors hover:border-[#f7e29a] hover:bg-[#d4af37]/15 cursor-pointer"
                      >
                        <Play className="h-3 w-3 fill-current" aria-hidden="true" />
                        <span>Uji</span>
                      </button>
                    </div>

                    <button
                      type="button"
                      disabled={busy}
                      onClick={handleSaveMusic}
                      className="inline-flex min-h-[42px] w-full items-center justify-center rounded-xl border border-[#d4af37]/50 bg-[#d4af37]/18 px-4 py-2 text-sm font-semibold text-[#fff4d4] transition-all hover:border-[#f7e29a] hover:bg-[#d4af37]/28 active:scale-[0.985] disabled:opacity-60 cursor-pointer"
                    >
                      Simpan Pilihan Lagu
                    </button>
                  </div>
                </div>
              )}

              {/* TAB 2: KELOLA PESAN (EDIT / SOROT / HAPUS / HAPUS SEMUA) */}
              {activeTab === 'pesan' && (
                <div className="space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-xs text-slate-300">
                      Edit, sorot di urutan teratas, atau hapus pesan pengunjung secara langsung.
                    </p>
                    {wishes.length > 0 && !confirmClearAll && (
                      <button
                        type="button"
                        onClick={() => setConfirmClearAll(true)}
                        className="inline-flex items-center gap-1 rounded-lg border border-rose-400/35 bg-rose-950/30 px-2.5 py-1.5 text-xs text-rose-200 transition-colors hover:bg-rose-900/45 cursor-pointer"
                      >
                        <Trash2 className="h-3 w-3" />
                        <span>Hapus Semua</span>
                      </button>
                    )}
                    {confirmClearAll && (
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          disabled={busy}
                          onClick={handleClearAll}
                          className="rounded-lg bg-rose-600 px-2.5 py-1 text-xs font-medium text-white hover:bg-rose-500 cursor-pointer"
                        >
                          Ya, Hapus ({wishes.length})
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmClearAll(false)}
                          className="rounded-lg border border-slate-500/40 px-2.5 py-1 text-xs text-slate-300 hover:text-white cursor-pointer"
                        >
                          Batal
                        </button>
                      </div>
                    )}
                  </div>

                  {editingId && (
                    <form
                      onSubmit={handleSaveWishEdit}
                      className="space-y-3 rounded-xl border border-[#f7e29a]/45 bg-[#040714]/80 p-4"
                    >
                      <p className="text-xs font-semibold text-[#f7e29a]">Edit Pesan</p>
                      <input
                        type="text"
                        value={editName}
                        onChange={(e) => setEditName(e.target.value)}
                        placeholder="Nama"
                        className="w-full min-h-[38px] rounded-lg border border-slate-500/35 bg-[#0a1026] px-3 text-sm text-slate-100 focus:border-[#f7e29a] focus:outline-none"
                      />
                      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                        <select
                          value={editProvince}
                          onChange={(e) => {
                            setEditProvince(e.target.value);
                            setEditRegency('');
                          }}
                          className="w-full min-h-[38px] rounded-lg border border-slate-500/35 bg-[#0a1026] px-2.5 text-xs text-slate-100 focus:border-[#f7e29a] focus:outline-none"
                        >
                          <option value="">Provinsi...</option>
                          {INDONESIA_REGIONS.map((item) => (
                            <option key={item.province} value={item.province}>
                              {item.province}
                            </option>
                          ))}
                        </select>
                        <select
                          value={editRegency}
                          disabled={!editProvince}
                          onChange={(e) => setEditRegency(e.target.value)}
                          className="w-full min-h-[38px] rounded-lg border border-slate-500/35 bg-[#0a1026] px-2.5 text-xs text-slate-100 focus:border-[#f7e29a] focus:outline-none disabled:opacity-50"
                        >
                          <option value="">Kabupaten/Kota...</option>
                          {editRegencies.map((reg) => (
                            <option key={reg} value={reg}>
                              {reg}
                            </option>
                          ))}
                        </select>
                      </div>
                      <textarea
                        rows={3}
                        value={editMessage}
                        onChange={(e) => setEditMessage(e.target.value)}
                        className="w-full resize-none rounded-lg border border-slate-500/35 bg-[#0a1026] px-3 py-2 text-sm text-slate-100 focus:border-[#f7e29a] focus:outline-none"
                      />
                      <div className="flex gap-2">
                        <button
                          type="submit"
                          disabled={busy}
                          className="rounded-lg bg-[#d4af37] px-3.5 py-1.5 text-xs font-semibold text-[#080d1d] hover:brightness-105 cursor-pointer"
                        >
                          Simpan Perubahan
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingId(null)}
                          className="rounded-lg border border-slate-500/40 px-3.5 py-1.5 text-xs text-slate-300 hover:text-white cursor-pointer"
                        >
                          Batal
                        </button>
                      </div>
                    </form>
                  )}

                  {sortedWishes.length === 0 ? (
                    <div className="rounded-xl border border-slate-500/20 bg-[#040714]/45 px-4 py-10 text-center text-xs text-slate-400">
                      Belum ada pesan ucapan dari pengunjung.
                    </div>
                  ) : (
                    <div className="space-y-2.5">
                      {sortedWishes.map((wish) => (
                        <div
                          key={wish.id}
                          className="rounded-xl border border-[#d4af37]/22 bg-[#040714]/65 p-3.5"
                        >
                          <div className="flex items-start justify-between gap-3">
                            <div className="min-w-0 flex-1">
                              <p className="text-xs font-semibold text-[#f7e29a]">
                                {wish.name}
                                {wish.location ? ` · ${wish.location}` : ''}
                                {wish.featured ? ' · Disorot' : ''}
                              </p>
                              <p className="mt-1 text-xs leading-relaxed text-slate-200">
                                {wish.message}
                              </p>
                            </div>
                            <div className="flex shrink-0 items-center gap-1">
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() => handleToggleFeatured(wish)}
                                title={wish.featured ? 'Lepas sorotan' : 'Sorot pesan'}
                                aria-label={wish.featured ? `Lepas sorotan ${wish.name}` : `Sorot pesan ${wish.name}`}
                                className={`rounded-lg p-1.5 transition-colors cursor-pointer ${
                                  wish.featured
                                    ? 'bg-[#d4af37]/25 text-[#fff2c2]'
                                    : 'text-slate-400 hover:bg-slate-400/15 hover:text-[#f7e29a]'
                                }`}
                              >
                                <Pin className="h-3.5 w-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => startEditWish(wish)}
                                title="Edit pesan"
                                aria-label={`Edit pesan ${wish.name}`}
                                className="rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-slate-400/15 hover:text-slate-100 cursor-pointer"
                              >
                                <Pencil className="h-3.5 w-3.5" />
                              </button>
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() => onDeleteWish(wish.id)}
                                title="Hapus pesan"
                                aria-label={`Hapus pesan ${wish.name}`}
                                className="rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-rose-500/15 hover:text-rose-300 cursor-pointer"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* TAB 3: ATUR TEKS & PESAN PERAYAAN */}
              {activeTab === 'teks' && (
                <div className="space-y-4">
                  {renderYearSwitcherCard('teks')}
                  <form onSubmit={handleSaveContent} className="space-y-3.5">
                    <p className="text-xs text-slate-300">
                      Perubahan teks di sini langsung tampil di layar semua pengunjung secara waktu nyata.
                    </p>
                  <div>
                    <label htmlFor="cfg-hero-title" className="mb-1 block text-xs text-[#e6c667]">
                      Judul Utama (Sebelum Ledakan)
                    </label>
                    <input
                      id="cfg-hero-title"
                      type="text"
                      value={draftContent.heroTitle}
                      onChange={(e) =>
                        setDraftContent((prev) => ({ ...prev, heroTitle: e.target.value }))
                      }
                      className="w-full min-h-[40px] rounded-xl border border-slate-400/25 bg-[#040714]/75 px-3 text-sm text-slate-100 focus:border-[#f7e29a] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label htmlFor="cfg-hero-sub" className="mb-1 block text-xs text-slate-300">
                      Subjudul Utama
                    </label>
                    <textarea
                      id="cfg-hero-sub"
                      rows={2}
                      value={draftContent.heroSubtitle}
                      onChange={(e) =>
                        setDraftContent((prev) => ({ ...prev, heroSubtitle: e.target.value }))
                      }
                      className="w-full resize-none rounded-xl border border-slate-400/25 bg-[#040714]/75 px-3 py-2 text-xs leading-relaxed text-slate-100 focus:border-[#f7e29a] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label htmlFor="cfg-cel-title" className="mb-1 block text-xs text-[#e6c667]">
                      Judul Besar Perayaan (Setelah Ledakan)
                    </label>
                    <input
                      id="cfg-cel-title"
                      type="text"
                      value={draftContent.celebrationTitle}
                      onChange={(e) =>
                        setDraftContent((prev) => ({ ...prev, celebrationTitle: e.target.value }))
                      }
                      className="w-full min-h-[40px] rounded-xl border border-slate-400/25 bg-[#040714]/75 px-3 text-sm text-slate-100 focus:border-[#f7e29a] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label htmlFor="cfg-cel-msg" className="mb-1 block text-xs text-slate-300">
                      Pesan Utama Perayaan
                    </label>
                    <textarea
                      id="cfg-cel-msg"
                      rows={2}
                      value={draftContent.celebrationMessage}
                      onChange={(e) =>
                        setDraftContent((prev) => ({ ...prev, celebrationMessage: e.target.value }))
                      }
                      className="w-full resize-none rounded-xl border border-slate-400/25 bg-[#040714]/75 px-3 py-2 text-xs leading-relaxed text-slate-100 focus:border-[#f7e29a] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label htmlFor="cfg-footer-title" className="mb-1 block text-xs text-slate-300">
                      Judul Footer
                    </label>
                    <input
                      id="cfg-footer-title"
                      type="text"
                      value={draftContent.footerTitle}
                      onChange={(e) =>
                        setDraftContent((prev) => ({ ...prev, footerTitle: e.target.value }))
                      }
                      className="w-full min-h-[40px] rounded-xl border border-slate-400/25 bg-[#040714]/75 px-3 text-sm text-slate-100 focus:border-[#f7e29a] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label htmlFor="cfg-footer-msg" className="mb-1 block text-xs text-slate-300">
                      Pesan Doa & Harapan Footer
                    </label>
                    <textarea
                      id="cfg-footer-msg"
                      rows={3}
                      value={draftContent.footerMessage}
                      onChange={(e) =>
                        setDraftContent((prev) => ({ ...prev, footerMessage: e.target.value }))
                      }
                      className="w-full resize-none rounded-xl border border-slate-400/25 bg-[#040714]/75 px-3 py-2 text-xs leading-relaxed text-slate-100 focus:border-[#f7e29a] focus:outline-none"
                    />
                  </div>
                  <div className="flex flex-wrap gap-2 pt-1">
                    <button
                      type="submit"
                      disabled={busy}
                      className="inline-flex min-h-[42px] flex-1 items-center justify-center rounded-xl bg-gradient-to-b from-[#f3d474] via-[#d4af37] to-[#a98123] px-4 py-2 text-sm font-semibold text-[#080d1d] hover:brightness-105 cursor-pointer"
                    >
                      Simpan Teks
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={handleResetContent}
                      className="inline-flex min-h-[42px] items-center justify-center gap-1 rounded-xl border border-slate-400/30 bg-[#040714]/65 px-3.5 text-xs text-slate-200 hover:border-slate-300 cursor-pointer"
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                      <span>Bawaan</span>
                    </button>
                  </div>
                </form>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
