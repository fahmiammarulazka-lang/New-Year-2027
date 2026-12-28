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
} from 'lucide-react';
import type {
  CelebrationPhase,
  SiteContentConfig,
  TimezoneOffsetOption,
  WishItem,
} from '../shared/types';
import {
  DEFAULT_SITE_CONTENT,
  DEFAULT_TARGET_MS,
  formatIndonesianDateTime,
  parseCustomDateTimeToMs,
  sortWishesFeaturedFirst,
  timestampToInputParts,
} from '../shared/countdown';
import { INDONESIA_REGIONS, formatLocationLabel } from '../data/indonesiaRegions';

type AdminTab = 'waktu' | 'pesan' | 'teks';

interface AdminSettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  adminToken: string | null;
  targetTimeMs: number;
  serverNow: number;
  phase: CelebrationPhase;
  wishes: WishItem[];
  siteContent: SiteContentConfig;
  onVerifyPin: (pin: string) => Promise<{ ok: boolean; error?: string }>;
  onLogout: () => void;
  onUpdateTargetTime: (targetTimeMs: number) => Promise<{ ok: boolean; error?: string }>;
  onTriggerNow: () => Promise<{ ok: boolean; error?: string }>;
  onResetDefault: () => Promise<{ ok: boolean; error?: string }>;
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
  targetTimeMs,
  serverNow,
  phase,
  wishes,
  siteContent,
  onVerifyPin,
  onLogout,
  onUpdateTargetTime,
  onTriggerNow,
  onResetDefault,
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

  // Schedule tab state
  const [offset, setOffset] = useState<TimezoneOffsetOption>('+07:00');
  const [dateValue, setDateValue] = useState('2027-01-01');
  const [timeValue, setTimeValue] = useState('00:00:00');

  // Messages tab state
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState('');
  const [editProvince, setEditProvince] = useState('');
  const [editRegency, setEditRegency] = useState('');
  const [editMessage, setEditMessage] = useState('');
  const [confirmClearAll, setConfirmClearAll] = useState(false);

  // Texts tab state
  const [draftContent, setDraftContent] = useState<SiteContentConfig>(siteContent);

  // Feedback
  const [actionError, setActionError] = useState<string | null>(null);
  const [actionSuccess, setActionSuccess] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    const parts = timestampToInputParts(targetTimeMs, offset);
    setDateValue(parts.date);
    setTimeValue(parts.time);
    setDraftContent(siteContent);
    setActionError(null);
    setActionSuccess(null);
    setConfirmClearAll(false);
    setEditingId(null);
  }, [isOpen, targetTimeMs, offset, siteContent]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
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
    const parsedMs = parseCustomDateTimeToMs(dateValue, timeValue, offset);
    if (parsedMs === null) {
      setActionError('Format tanggal atau jam tidak valid. Pastikan jam lengkap (JJ:MM:DD).');
      return;
    }
    setBusy(true);
    const result = await onUpdateTargetTime(parsedMs);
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
    onClose();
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
    const parts = timestampToInputParts(DEFAULT_TARGET_MS, offset);
    setDateValue(parts.date);
    setTimeValue(parts.time);
    showNotice('Hitung mundur dikembalikan ke 1 Januari 2027 pukul 00:00:00 WIB.');
  };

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
    setDraftContent(DEFAULT_SITE_CONTENT);
    showNotice('Seluruh teks tampilan dikembalikan ke bawaan.');
  };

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
                        {formatIndonesianDateTime(targetTimeMs, 'Asia/Jakarta')} WIB
                      </span>
                    </div>
                  </div>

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
                      Atur Tanggal & Waktu Bebas
                    </h3>

                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      <div>
                        <label htmlFor="target-date" className="mb-1 block text-xs text-slate-300">
                          Tanggal
                        </label>
                        <input
                          id="target-date"
                          type="date"
                          value={dateValue}
                          onChange={(e) => setDateValue(e.target.value)}
                          className="w-full min-h-[42px] rounded-xl border border-slate-400/25 bg-[#040714]/75 px-3 py-2 text-sm text-slate-100 tabular-nums focus:border-[#f7e29a] focus:outline-none"
                        />
                      </div>
                      <div>
                        <label htmlFor="target-time" className="mb-1 block text-xs text-slate-300">
                          Jam : Menit : Detik
                        </label>
                        <input
                          id="target-time"
                          type="time"
                          step={1}
                          value={timeValue}
                          onChange={(e) => setTimeValue(e.target.value)}
                          className="w-full min-h-[42px] rounded-xl border border-slate-400/25 bg-[#040714]/75 px-3 py-2 text-sm text-slate-100 tabular-nums focus:border-[#f7e29a] focus:outline-none"
                        />
                      </div>
                    </div>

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
                        <span>1 Jan 2027</span>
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
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
