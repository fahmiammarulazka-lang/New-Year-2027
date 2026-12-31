import { useState, type FormEvent } from 'react';
import { Send, CheckCircle2, Trash2, Pin, Lock, ArrowUp } from 'lucide-react';
import type { CelebrationPhase, WishItem } from '../shared/types';
import { formatRelativeWishTime, sortWishesFeaturedFirst } from '../shared/countdown';
import { INDONESIA_REGIONS, formatLocationLabel } from '../data/indonesiaRegions';

interface WishesSectionProps {
  wishes: WishItem[];
  serverNow: number;
  phase: CelebrationPhase;
  celebrationYear: number;
  isClosed?: boolean;
  adminToken: string | null;
  onSubmitWish: (payload: {
    name: string;
    location: string;
    message: string;
  }) => Promise<{ ok: boolean; error?: string }>;
  onDeleteWish: (id: string) => Promise<void>;
}

export function WishesSection({
  wishes,
  serverNow,
  phase,
  celebrationYear,
  isClosed = false,
  adminToken,
  onSubmitWish,
  onDeleteWish,
}: WishesSectionProps) {
  const [name, setName] = useState('');
  const [province, setProvince] = useState('');
  const [regency, setRegency] = useState('');
  const [message, setMessage] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [submittedNotice, setSubmittedNotice] = useState(false);

  const isCelebrating = phase === 'finale' || phase === 'celebration';
  const wishesClosed = Boolean(isClosed || isCelebrating);
  const sortedWishes = sortWishesFeaturedFirst(wishes);
  const availableRegencies =
    INDONESIA_REGIONS.find((entry) => entry.province === province)?.regencies ?? [];

  const handleProvinceChange = (nextProvince: string) => {
    setProvince(nextProvince);
    setRegency('');
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmittedNotice(false);

    if (wishesClosed) {
      setError('Tulis harapan sudah ditutup karena waktu perayaan telah habis.');
      return;
    }

    const trimmedName = name.trim();
    const trimmedMessage = message.trim();

    if (trimmedName.length < 2) {
      setError('Mohon isi nama minimal 2 karakter.');
      return;
    }
    if (!province || !regency) {
      setError('Mohon pilih Provinsi serta Kabupaten/Kota asal dari daftar.');
      return;
    }
    if (trimmedMessage.length < 3) {
      setError('Mohon tuliskan ucapan atau harapan minimal 3 karakter.');
      return;
    }

    setSubmitting(true);
    const result = await onSubmitWish({
      name: trimmedName,
      location: formatLocationLabel(regency, province),
      message: trimmedMessage,
    });
    setSubmitting(false);

    if (!result.ok) {
      setError(result.error || 'Ucapan belum dapat dikirim. Silakan coba lagi.');
      return;
    }

    setName('');
    setProvince('');
    setRegency('');
    setMessage('');
    setSubmittedNotice(true);
    window.setTimeout(() => setSubmittedNotice(false), 3800);
  };

  return (
    <section
      id="ucapan"
      className={`relative z-10 mx-auto w-full max-w-6xl scroll-mt-16 px-5 py-20 sm:px-8 lg:py-28 ${
        isCelebrating ? 'pt-12' : ''
      }`}
    >
      <div className="mb-12 flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="mb-2 text-xs font-medium tracking-[0.22em] text-[#e6c667]/85 uppercase">
            {isCelebrating ? 'Sorotan Perayaan · Ucapan Dunia' : '02 · Dinding Harapan'}
          </p>
          <h2
            className="font-display text-balance font-semibold tracking-wide text-[#f8e7b2]"
            style={{ fontSize: 'clamp(1.75rem, 3.2vw, 2.5rem)', lineHeight: 1.18 }}
          >
            {isCelebrating ? 'Untaian Doa dari Seluruh Nusantara' : 'Kirim Ucapan Tahun Baru'}
          </h2>
        </div>
        <p className="text-sm text-slate-300/85 tabular-nums">
          {wishes.length} ucapan tersambung waktu nyata
        </p>
      </div>

      <div className="grid grid-cols-1 items-start gap-8 lg:grid-cols-12 lg:gap-10">
        {/* Form column (closes automatically when countdown reaches zero) */}
        {wishesClosed ? (
          <div
            data-testid="wishes-closed-notice"
            className="rounded-2xl border border-[#f7e29a]/40 bg-[#0a1026]/78 p-6 shadow-[0_18px_48px_rgba(4,7,20,0.62)] backdrop-blur-md sm:p-8 lg:col-span-5"
          >
            <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-xl border border-[#f7e29a]/45 bg-[#d4af37]/15 text-[#f7e29a]">
              <Lock className="h-5 w-5" aria-hidden="true" />
            </div>
            <h3 className="font-display mb-2 text-lg font-semibold text-[#f8e7b2]">
              Tulis Harapan Sudah Ditutup
            </h3>
            <p className="text-sm leading-relaxed text-slate-300/90">
              Waktu hitung mundur telah habis, sehingga Anda tidak dapat membuat harapan baru lagi. Seluruh ucapan yang telah masuk kini ditampilkan secara bergantian di layar utama atas selama{' '}
              <strong className="font-semibold text-[#f7e29a]">30 detik</strong> untuk setiap pesan.
            </p>
            <a
              href="#beranda"
              className="mt-6 inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-[#f7e29a]/50 bg-[#d4af37]/18 px-5 py-2.5 text-sm font-medium text-[#fff4d4] transition-colors hover:border-[#fff6d1] hover:bg-[#d4af37]/28"
            >
              <ArrowUp className="h-4 w-4 text-[#f7e29a]" aria-hidden="true" />
              <span>Lihat Pratinjau di Layar Utama</span>
            </a>
          </div>
        ) : (
        <form
          onSubmit={handleSubmit}
          noValidate
          className="rounded-2xl border border-[#d4af37]/35 bg-[#0a1026]/72 p-6 shadow-[0_18px_48px_rgba(4,7,20,0.62)] backdrop-blur-md sm:p-8 lg:col-span-5"
        >
          <h3 className="font-display mb-1 text-lg font-semibold text-[#f8e7b2]">
            Tulis Harapan Anda
          </h3>
          <p className="mb-6 text-xs leading-relaxed text-slate-300/80 sm:text-sm">
            Pilih asal daerah Anda dari seluruh 38 provinsi dan 514 kabupaten/kota di Indonesia.
          </p>

          <div className="space-y-4">
            <div>
              <label
                htmlFor="wish-name"
                className="mb-1.5 block text-xs font-medium tracking-wide text-[#e6c667]"
              >
                Nama Lengkap atau Panggilan
              </label>
              <input
                id="wish-name"
                type="text"
                value={name}
                maxLength={50}
                onChange={(e) => setName(e.target.value)}
                placeholder="Contoh: Bintang Pratama"
                className="w-full min-h-[44px] rounded-xl border border-slate-400/25 bg-[#040714]/70 px-4 py-2.5 text-sm text-slate-100 placeholder:text-slate-500 transition-all duration-200 focus:border-[#f7e29a] focus:shadow-[0_0_0_3px_rgba(212,175,55,0.22)] focus:outline-none"
              />
            </div>

            {/* Strict cascading dropdown selection: Provinsi -> Kabupaten / Kota */}
            <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="wish-province"
                  className="mb-1.5 block text-xs font-medium tracking-wide text-[#e6c667]"
                >
                  Provinsi Asal
                </label>
                <select
                  id="wish-province"
                  value={province}
                  onChange={(e) => handleProvinceChange(e.target.value)}
                  className="w-full min-h-[44px] rounded-xl border border-slate-400/25 bg-[#040714]/80 px-3 py-2.5 text-sm text-slate-100 transition-all duration-200 focus:border-[#f7e29a] focus:shadow-[0_0_0_3px_rgba(212,175,55,0.22)] focus:outline-none cursor-pointer"
                >
                  <option value="" className="bg-[#0a1026] text-slate-400">
                    Pilih Provinsi...
                  </option>
                  {INDONESIA_REGIONS.map((item) => (
                    <option
                      key={item.province}
                      value={item.province}
                      className="bg-[#0a1026] text-slate-100"
                    >
                      {item.province}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="wish-regency"
                  className="mb-1.5 block text-xs font-medium tracking-wide text-[#e6c667]"
                >
                  Kabupaten / Kota
                </label>
                <select
                  id="wish-regency"
                  value={regency}
                  disabled={!province}
                  onChange={(e) => setRegency(e.target.value)}
                  className="w-full min-h-[44px] rounded-xl border border-slate-400/25 bg-[#040714]/80 px-3 py-2.5 text-sm text-slate-100 transition-all duration-200 focus:border-[#f7e29a] focus:shadow-[0_0_0_3px_rgba(212,175,55,0.22)] focus:outline-none disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer"
                >
                  <option value="" className="bg-[#0a1026] text-slate-400">
                    {province ? 'Pilih Kab/Kota...' : 'Pilih provinsi dulu'}
                  </option>
                  {availableRegencies.map((reg) => (
                    <option key={reg} value={reg} className="bg-[#0a1026] text-slate-100">
                      {reg}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <div className="mb-1.5 flex items-center justify-between">
                <label
                  htmlFor="wish-message"
                  className="text-xs font-medium tracking-wide text-[#e6c667]"
                >
                  Ucapan & Doa Tahun Baru
                </label>
                <span className="text-xs text-slate-400 tabular-nums">{message.length}/320</span>
              </div>
              <textarea
                id="wish-message"
                rows={4}
                value={message}
                maxLength={320}
                onChange={(e) => setMessage(e.target.value)}
                placeholder={`Tuliskan doa, harapan, atau sapaan hangat untuk menyambut tahun ${celebrationYear}...`}
                className="w-full resize-none rounded-xl border border-slate-400/25 bg-[#040714]/70 px-4 py-3 text-sm leading-relaxed text-slate-100 placeholder:text-slate-500 transition-all duration-200 focus:border-[#f7e29a] focus:shadow-[0_0_0_3px_rgba(212,175,55,0.22)] focus:outline-none"
              />
            </div>

            {error && (
              <p
                role="alert"
                className="rounded-xl border border-rose-400/35 bg-rose-950/45 px-4 py-2.5 text-xs text-rose-200 sm:text-sm"
              >
                {error}
              </p>
            )}

            {submittedNotice && (
              <p
                role="status"
                className="flex items-center gap-2 rounded-xl border border-emerald-400/35 bg-emerald-950/40 px-4 py-2.5 text-xs text-emerald-200 sm:text-sm"
              >
                <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>Ucapan Anda telah dibagikan secara langsung.</span>
              </p>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-b from-[#f3d474] via-[#d4af37] to-[#a98123] px-6 py-3 text-sm font-semibold text-[#080d1d] shadow-[0_10px_28px_rgba(212,175,55,0.28)] transition-all duration-150 hover:brightness-105 active:translate-y-0.5 active:scale-[0.985] disabled:cursor-not-allowed disabled:opacity-65 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#fff6d1] focus-visible:ring-offset-2 focus-visible:ring-offset-[#0a1026] cursor-pointer"
            >
              <Send className="h-4 w-4" aria-hidden="true" />
              <span>{submitting ? 'Mengirim Ucapan...' : 'Kirim Ucapan'}</span>
            </button>
          </div>
        </form>
        )}

        {/* Live wishes feed column */}
        <div className="lg:col-span-7">
          {sortedWishes.length === 0 ? (
            <div className="rounded-2xl border border-[#d4af37]/25 bg-[#0a1026]/55 px-6 py-16 text-center">
              <p className="font-display text-lg font-medium text-[#f7e29a]">
                {wishesClosed ? 'Tidak Ada Harapan yang Masuk' : 'Dinding Harapan Masih Kosong'}
              </p>
              <p className="mx-auto mt-2 max-w-sm text-sm leading-relaxed text-slate-300/80">
                {wishesClosed
                  ? 'Pengiriman harapan telah ditutup karena waktu hitung mundur sudah habis.'
                  : `Belum ada pesan yang masuk. Jadilah pengunjung pertama yang mengirimkan doa dan harapan menyambut Tahun Baru ${celebrationYear}.`}
              </p>
            </div>
          ) : (
            <div
              className={`grid gap-4 ${
                isCelebrating ? 'grid-cols-1 sm:grid-cols-2' : 'grid-cols-1'
              } max-h-[540px] overflow-y-auto pr-1`}
              aria-label="Daftar ucapan pengunjung waktu nyata"
            >
              {sortedWishes.map((wish) => (
                <article
                  key={wish.id}
                  className={`animate-soft-reveal rounded-2xl border bg-[#0a1026]/74 p-5 transition-colors duration-200 ${
                    wish.featured
                      ? 'border-[#f7e29a]/65 shadow-[0_14px_38px_rgba(212,175,55,0.18)]'
                      : isCelebrating
                      ? 'border-[#d4af37]/42 shadow-[0_14px_34px_rgba(212,175,55,0.1)]'
                      : 'border-[#d4af37]/24 hover:border-[#d4af37]/45'
                  }`}
                >
                  {wish.featured && (
                    <p className="mb-2 flex items-center gap-1.5 text-xs font-medium tracking-wide text-[#f7e29a]">
                      <Pin className="h-3 w-3" aria-hidden="true" />
                      <span>Pesan Sorotan</span>
                    </p>
                  )}
                  <p className="text-sm leading-relaxed text-slate-100/95 sm:text-[15px]">
                    “{wish.message}”
                  </p>
                  <div className="mt-4 flex items-center justify-between gap-3 border-t border-slate-500/15 pt-3">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs">
                      <span className="font-semibold text-[#f7e29a]">{wish.name}</span>
                      {wish.location && (
                        <>
                          <span className="text-slate-500" aria-hidden="true">·</span>
                          <span className="text-slate-300/85">{wish.location}</span>
                        </>
                      )}
                      <span className="text-slate-500" aria-hidden="true">·</span>
                      <span className="text-slate-400 tabular-nums">
                        {formatRelativeWishTime(wish.createdAtMs, serverNow)}
                      </span>
                    </div>

                    {adminToken && (
                      <button
                        type="button"
                        onClick={() => onDeleteWish(wish.id)}
                        aria-label={`Hapus ucapan dari ${wish.name}`}
                        className="rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-rose-500/15 hover:text-rose-300 cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                </article>
              ))}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
