import type { CSSProperties } from 'react';
import { Volume2, VolumeX, ArrowDown, MapPin } from 'lucide-react';
import type {
  CelebrationPhase,
  CountdownParts,
  MusicConfig,
  SiteContentConfig,
} from '../shared/types';
import {
  MUSIC_TRACKS,
  calculateOrbIntensity,
  formatIndonesianDateTime,
  padTwo,
} from '../shared/countdown';
import type { ResolvedTimezoneInfo } from '../shared/timezone';

interface HeroSectionProps {
  phase: CelebrationPhase;
  countdown: CountdownParts;
  targetTimeMs: number;
  audioEnabled: boolean;
  musicConfig: MusicConfig;
  onToggleAudio: () => void;
  tickPulseKey: number;
  siteContent: SiteContentConfig;
  boomKey: number;
  timezoneInfo: ResolvedTimezoneInfo;
  locationBusy: boolean;
  locationNotice: string | null;
  onRequestLocation: () => void;
}

const SPARKS: Array<{
  left: string;
  top: string;
  dx: string;
  dy: string;
  dur: string;
  delay: string;
  size: number;
}> = [
  { left: '6%', top: '34%', dx: '-18px', dy: '-54px', dur: '4.4s', delay: '0.2s', size: 4 },
  { left: '19%', top: '18%', dx: '12px', dy: '-46px', dur: '5.1s', delay: '1.1s', size: 3 },
  { left: '34%', top: '68%', dx: '-10px', dy: '-38px', dur: '4.7s', delay: '0.8s', size: 3 },
  { left: '50%', top: '14%', dx: '16px', dy: '-58px', dur: '5.0s', delay: '1.6s', size: 4 },
  { left: '68%', top: '64%', dx: '20px', dy: '-46px', dur: '4.2s', delay: '0.4s', size: 3 },
  { left: '82%', top: '24%', dx: '22px', dy: '-58px', dur: '4.9s', delay: '1.5s', size: 4 },
  { left: '92%', top: '52%', dx: '16px', dy: '-40px', dur: '4.6s', delay: '2.3s', size: 3 },
  { left: '12%', top: '74%', dx: '-14px', dy: '-42px', dur: '5.2s', delay: '2.7s', size: 3 },
  { left: '28%', top: '28%', dx: '-22px', dy: '-60px', dur: '4.0s', delay: '0.6s', size: 3 },
  { left: '74%', top: '30%', dx: '18px', dy: '-62px', dur: '4.5s', delay: '1.9s', size: 4 },
];

export function HeroSection({
  phase,
  countdown,
  targetTimeMs,
  audioEnabled,
  musicConfig,
  onToggleAudio,
  tickPulseKey,
  siteContent,
  boomKey,
  timezoneInfo,
  locationBusy,
  locationNotice,
  onRequestLocation,
}: HeroSectionProps) {
  const isCelebrating = phase === 'finale' || phase === 'celebration';
  const activeTrackTitle =
    MUSIC_TRACKS.find((t) => t.id === musicConfig.trackId)?.title || 'Backsound Perayaan Kosmik';
  const leftUnits = [
    { key: 'days', value: padTwo(countdown.days), label: 'H', fullLabel: 'Hari' },
    { key: 'hours', value: padTwo(countdown.hours), label: 'J', fullLabel: 'Jam' },
  ];
  const rightUnits = [
    { key: 'minutes', value: padTwo(countdown.minutes), label: 'M', fullLabel: 'Menit' },
    { key: 'seconds', value: padTwo(countdown.seconds), label: 'D', fullLabel: 'Detik' },
  ];

  // Calculate central glowing energy orb growth (0.14 far -> 1.0 imminent BOOM)
  const orbIntensity = calculateOrbIntensity(countdown.totalMs);
  const orbCorePx = Math.round(14 + orbIntensity * 44); // 14px -> 58px solid radiant core
  const orbGlowPx = Math.round(42 + orbIntensity * 140); // outer corona radius
  const orbPulseDuration = Math.max(0.42, 2.8 - orbIntensity * 2.3);
  const isImminent = !isCelebrating && countdown.totalMs > 0 && countdown.totalMs <= 10_000;

  const targetFormatted = formatIndonesianDateTime(targetTimeMs, timezoneInfo.timeZone);

  const renderBox = (unit: { key: string; value: string; label: string; fullLabel: string }) => (
    <div key={unit.key} className="flex flex-col items-center">
      <div
        key={unit.key === 'seconds' ? `sec-box-${tickPulseKey}` : unit.key}
        className={`relative flex h-24 w-full flex-col items-center justify-center rounded-2xl border border-[#d4af37]/48 bg-[#0a1026]/58 backdrop-blur-md transition-transform duration-300 sm:h-32 md:h-36 ${
          unit.key === 'seconds'
            ? 'animate-tick-flash'
            : 'shadow-[0_14px_38px_rgba(4,7,20,0.58),inset_0_1px_0_rgba(255,246,209,0.18)]'
        }`}
      >
        <div
          className="pointer-events-none absolute inset-x-4 top-0 h-px bg-gradient-to-r from-transparent via-[#fff6d1]/65 to-transparent"
          aria-hidden="true"
        />
        <span
          key={`${unit.key}-${unit.value}`}
          data-testid={`countdown-${unit.key}`}
          className="animate-digit-arrive font-display tabular-nums text-3xl font-semibold tracking-wider text-[#fff4d4] drop-shadow-[0_2px_16px_rgba(212,175,55,0.3)] sm:text-5xl md:text-6xl"
        >
          {unit.value}
        </span>
      </div>
      <span
        className="mt-2.5 text-xs font-semibold tracking-[0.28em] text-[#e6c667]/95 sm:mt-3 sm:text-sm"
        title={unit.fullLabel}
      >
        {unit.label}
      </span>
    </div>
  );

  return (
    <section
      id="beranda"
      className="relative z-10 flex min-h-[100dvh] w-full flex-col items-center justify-center px-4 pt-24 pb-20 text-center sm:px-8"
    >
      {/* Supernova screen flash + expanding rings on exact BOOM moment */}
      {phase === 'finale' && (
        <div
          key={`boom-overlay-${boomKey}`}
          className="pointer-events-none fixed inset-0 z-30 overflow-hidden"
          aria-hidden="true"
        >
          <div
            className="animate-boom-flash absolute inset-0"
            style={{
              background:
                'radial-gradient(circle at 50% 45%, rgba(255,250,224,0.88) 0%, rgba(247,226,154,0.45) 32%, rgba(244,114,182,0.18) 62%, rgba(4,7,20,0) 85%)',
            }}
          />
          <div
            className="animate-shockwave absolute left-1/2 top-[45%] h-40 w-40 rounded-full border-4 border-[#fff6d1]"
            style={{ boxShadow: '0 0 42px 8px rgba(247,226,154,0.85)' }}
          />
        </div>
      )}

      <div className="mx-auto flex w-full max-w-6xl flex-col items-center">
        {/* Quiet editorial context line */}
        <p className="mb-5 text-xs font-medium tracking-[0.26em] text-[#e6c667]/90 uppercase sm:text-sm">
          {isCelebrating
            ? 'Malam Pergantian Tahun · Puncak Perayaan Dunia'
            : 'Menuju Pergantian Tahun · Tersinkron Global'}
        </p>

        {/* Dominant animated metallic gold greeting with edge sparks & celebratory halo */}
        <div className="relative mb-6 w-full max-w-5xl">
          {isCelebrating && (
            <div
              className="animate-celebration-halo pointer-events-none absolute -inset-x-10 -inset-y-12 rounded-full"
              style={{
                background:
                  'radial-gradient(ellipse at center, rgba(247,226,154,0.28) 0%, rgba(192,132,252,0.16) 40%, rgba(4,7,20,0) 72%)',
              }}
              aria-hidden="true"
            />
          )}

          <div className="pointer-events-none absolute inset-0" aria-hidden="true">
            {SPARKS.map((sp, idx) => (
              <span
                key={idx}
                className="animate-spark-float absolute rounded-full bg-[#fff6d1]"
                style={
                  {
                    left: sp.left,
                    top: sp.top,
                    width: `${sp.size}px`,
                    height: `${sp.size}px`,
                    boxShadow: '0 0 10px 2px rgba(247, 226, 154, 0.9)',
                    '--spark-dx': sp.dx,
                    '--spark-dy': sp.dy,
                    '--spark-dur': sp.dur,
                    '--spark-delay': sp.delay,
                  } as CSSProperties
                }
              />
            ))}
          </div>

          {isCelebrating ? (
            <h1
              className="font-display text-gold-shimmer text-balance font-bold tracking-[0.06em] drop-shadow-[0_10px_42px_rgba(247,226,154,0.42)]"
              style={{ fontSize: 'clamp(2.55rem, 7.2vw, 5.75rem)', lineHeight: 1.08 }}
            >
              {siteContent.celebrationTitle}
            </h1>
          ) : (
            <h1
              className="font-display text-gold-shimmer text-balance font-bold tracking-[0.04em] drop-shadow-[0_6px_28px_rgba(212,175,55,0.24)]"
              style={{ fontSize: 'clamp(2.15rem, 5.8vw, 4.75rem)', lineHeight: 1.12 }}
            >
              {siteContent.heroTitle}
            </h1>
          )}
        </div>

        {/* Ornamental gold divider line */}
        <div className="mb-6 flex items-center justify-center gap-3" aria-hidden="true">
          <span className="h-px w-12 bg-gradient-to-r from-transparent to-[#d4af37]/80 sm:w-20" />
          <span className="h-2 w-2 rotate-45 border border-[#f7e29a] bg-[#d4af37]/60 shadow-[0_0_12px_rgba(247,226,154,0.8)]" />
          <span className="h-px w-12 bg-gradient-to-l from-transparent to-[#d4af37]/80 sm:w-20" />
        </div>

        <p className="mb-12 max-w-2xl text-base leading-relaxed text-slate-200/90 sm:text-lg">
          {isCelebrating ? siteContent.celebrationMessage : siteContent.heroSubtitle}
        </p>

        {/* Split Countdown (H & J | Empty Space with Growing Glowing Dot | M & D) */}
        {!isCelebrating ? (
          <div className="mb-10 w-full max-w-5xl">
            <div
              className="grid grid-cols-[1fr_76px_1fr] items-center gap-2 sm:grid-cols-[1fr_132px_1fr] sm:gap-5 md:grid-cols-[1fr_168px_1fr] md:gap-7"
              role="timer"
              aria-live="off"
              aria-label={`Hitung mundur menuju Tahun Baru: ${countdown.days} hari, ${countdown.hours} jam, ${countdown.minutes} menit, ${countdown.seconds} detik`}
            >
              {/* Left side: H & J side-by-side */}
              <div className="grid grid-cols-2 gap-2.5 sm:gap-4 md:gap-5">
                {leftUnits.map(renderBox)}
              </div>

              {/* Center open celestial void containing the glowing expanding orb */}
              <div
                className="relative flex h-28 w-full items-center justify-center pb-6 sm:h-36 md:h-40"
                data-testid="countdown-orb"
                data-orb-intensity={orbIntensity.toFixed(2)}
                aria-hidden="true"
              >
                {/* Wide ambient radial corona that intensifies smoothly */}
                <div
                  className="pointer-events-none absolute rounded-full transition-all duration-700"
                  style={{
                    width: `${orbGlowPx}px`,
                    height: `${orbGlowPx}px`,
                    background: `radial-gradient(circle, rgba(255,248,214,${(
                      0.28 +
                      orbIntensity * 0.62
                    ).toFixed(2)}) 0%, rgba(212,175,55,${(
                      0.14 +
                      orbIntensity * 0.42
                    ).toFixed(2)}) 34%, rgba(168,85,247,${(
                      orbIntensity * 0.24
                    ).toFixed(2)}) 60%, rgba(4,7,20,0) 76%)`,
                  }}
                />

                {/* Outer energy ring */}
                <div
                  className="pointer-events-none absolute rounded-full border border-[#f7e29a]/40 transition-all duration-700"
                  style={{
                    width: `${Math.round(orbCorePx * 1.9)}px`,
                    height: `${Math.round(orbCorePx * 1.9)}px`,
                    opacity: 0.25 + orbIntensity * 0.65,
                    boxShadow: `0 0 ${Math.round(12 + orbIntensity * 26)}px rgba(247,226,154,${(
                      0.25 +
                      orbIntensity * 0.5
                    ).toFixed(2)})`,
                  }}
                />

                {/* Radiant inner dot / core that grows & shakes right before BOOM */}
                <div className={isImminent ? 'animate-orb-tremor' : ''}>
                  <div
                    className="animate-orb-pulse rounded-full transition-all duration-500"
                    style={
                      {
                        width: `${orbCorePx}px`,
                        height: `${orbCorePx}px`,
                        background:
                          'radial-gradient(circle at 38% 36%, #ffffff 0%, #fff6d1 32%, #f7e29a 64%, #d4af37 100%)',
                        boxShadow: `0 0 ${Math.round(14 + orbIntensity * 38)}px ${Math.round(
                          2 + orbIntensity * 14
                        )}px rgba(247,226,154,${(0.42 + orbIntensity * 0.52).toFixed(
                          2
                        )}), 0 0 ${Math.round(28 + orbIntensity * 72)}px rgba(255,246,209,${(
                          0.2 +
                          orbIntensity * 0.55
                        ).toFixed(2)})`,
                        '--orb-pulse-dur': `${orbPulseDuration.toFixed(2)}s`,
                      } as CSSProperties
                    }
                  />
                </div>
              </div>

              {/* Right side: M & D side-by-side */}
              <div className="grid grid-cols-2 gap-2.5 sm:gap-4 md:gap-5">
                {rightUnits.map(renderBox)}
              </div>
            </div>

            <div className="mt-7 flex flex-col items-center gap-2">
              <p className="text-xs text-slate-300/85 sm:text-sm">
                {isImminent ? (
                  <span className="font-semibold tracking-[0.16em] text-[#fff4c2]">
                    Bersiaplah… Hitungan Terakhir!
                  </span>
                ) : (
                  <>
                    Target perayaan <span aria-hidden="true">·</span>{' '}
                    <span className="tabular-nums text-slate-200">
                      {targetFormatted} {timezoneInfo.shortLabel}
                    </span>
                  </>
                )}
              </p>

              <button
                type="button"
                disabled={locationBusy}
                onClick={onRequestLocation}
                className="inline-flex items-center gap-1.5 rounded-full border border-slate-400/20 bg-[#0a1026]/40 px-3 py-1 text-[11px] font-medium text-slate-300 transition-colors hover:border-[#d4af37]/45 hover:text-[#f7e29a] disabled:opacity-60 cursor-pointer"
              >
                <MapPin className="h-3 w-3 text-[#e6c667]" aria-hidden="true" />
                <span>
                  {locationBusy
                    ? 'Meminta izin lokasi...'
                    : timezoneInfo.source === 'geolocation'
                    ? `Zona ${timezoneInfo.shortLabel} · Perbarui Lokasi`
                    : 'Sesuaikan Zona dengan Lokasi'}
                </span>
              </button>

              {locationNotice && (
                <p role="status" className="text-[11px] text-[#f7e29a]/90">
                  {locationNotice}
                </p>
              )}
            </div>
          </div>
        ) : (
          <div className="animate-soft-reveal mb-10 w-full max-w-2xl rounded-2xl border border-[#f7e29a]/55 bg-[#0a1026]/65 px-6 py-8 backdrop-blur-md shadow-[0_22px_64px_rgba(212,175,55,0.22),inset_0_1px_0_rgba(255,246,209,0.28)] sm:px-10">
            <p className="font-display text-xl font-semibold tracking-[0.14em] text-[#fff2c2] sm:text-2xl">
              {phase === 'finale'
                ? 'BOOM! Pesta Kembang Api Sedang Berlangsung!'
                : 'Selamat Memasuki Lembaran Baru 2027'}
            </p>
            <p className="mt-3 text-sm leading-relaxed text-slate-200/95 sm:text-base">
              Seluruh langit kosmik sedang merayakan bersama pengunjung dari seluruh penjuru dunia. Bagikan doa dan harapan terbaik Anda di bawah ini agar terbaca oleh semuanya secara langsung.
            </p>
          </div>
        )}

        {/* Primary interactive controls */}
        <div className="flex flex-wrap items-center justify-center gap-4">
          <button
            type="button"
            onClick={onToggleAudio}
            aria-pressed={audioEnabled}
            className="inline-flex min-h-[44px] items-center gap-2.5 rounded-full border border-[#d4af37]/55 bg-gradient-to-b from-[#d4af37]/25 to-[#9d7620]/15 px-6 py-2.5 text-sm font-medium text-[#fff4d4] shadow-[0_8px_28px_rgba(4,7,20,0.45)] backdrop-blur-md transition-all duration-200 hover:border-[#f7e29a]/80 hover:bg-[#d4af37]/30 active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#f7e29a] whitespace-nowrap shrink-0 cursor-pointer"
          >
            {audioEnabled ? (
              <>
                <Volume2 className="h-4 w-4 text-[#f7e29a]" aria-hidden="true" />
                <span>
                  {musicConfig.enabled
                    ? `Aktif · ${activeTrackTitle}`
                    : 'Efek Suara Aktif'}
                </span>
              </>
            ) : (
              <>
                <VolumeX className="h-4 w-4 text-[#e6c667]" aria-hidden="true" />
                <span>
                  {musicConfig.enabled
                    ? `Putar: ${activeTrackTitle}`
                    : 'Aktifkan Efek Suara'}
                </span>
              </>
            )}
          </button>

          <a
            href={isCelebrating ? '#ucapan' : '#galeri'}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-full border border-slate-400/25 bg-[#0a1026]/45 px-6 py-2.5 text-sm font-medium text-slate-200 backdrop-blur-sm transition-all duration-200 hover:border-[#d4af37]/45 hover:text-[#fff4d4] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#f7e29a] whitespace-nowrap shrink-0"
          >
            <span>{isCelebrating ? 'Kirim & Lihat Ucapan' : 'Jelajahi Galeri'}</span>
            <ArrowDown className="h-4 w-4" aria-hidden="true" />
          </a>
        </div>
      </div>
    </section>
  );
}
