import type { CSSProperties } from 'react';
import {
  Volume2,
  VolumeX,
  ArrowDown,
  MapPin,
  Crown,
  PartyPopper,
  Sparkles,
  Star,
  Clock,
  Lock,
  Pin,
  ArrowRight,
} from 'lucide-react';
import type {
  CelebrationPhase,
  CountdownMilestone,
  CountdownParts,
  MusicConfig,
  SiteContentConfig,
  WishItem,
} from '../shared/types';
import {
  MUSIC_TRACKS,
  WISH_SPOTLIGHT_INTERVAL_MS,
  calculateOrbIntensity,
  formatIndonesianDateTime,
  getSpotlightWishRotation,
  padTwo,
  sortWishesFeaturedFirst,
} from '../shared/countdown';
import type { ResolvedTimezoneInfo } from '../shared/timezone';

interface HeroSectionProps {
  phase: CelebrationPhase;
  milestone: CountdownMilestone;
  celebrationYear: number;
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
  wishes: WishItem[];
  serverNow: number;
  finaleStartedAtMs: number | null;
}

const MILESTONE_EMBERS: Array<{
  left: string;
  bottom: string;
  size: number;
  dx: string;
  dur: string;
  delay: string;
}> = [
  { left: '8%', bottom: '4%', size: 4, dx: '12px', dur: '4.1s', delay: '0s' },
  { left: '16%', bottom: '10%', size: 3, dx: '-10px', dur: '4.8s', delay: '0.7s' },
  { left: '25%', bottom: '2%', size: 5, dx: '16px', dur: '3.9s', delay: '1.4s' },
  { left: '34%', bottom: '8%', size: 3, dx: '-14px', dur: '4.5s', delay: '0.3s' },
  { left: '43%', bottom: '0%', size: 4, dx: '10px', dur: '4.2s', delay: '1.8s' },
  { left: '52%', bottom: '6%', size: 5, dx: '-12px', dur: '3.7s', delay: '0.9s' },
  { left: '61%', bottom: '2%', size: 3, dx: '14px', dur: '4.6s', delay: '2.1s' },
  { left: '70%', bottom: '12%', size: 4, dx: '-16px', dur: '4.0s', delay: '0.5s' },
  { left: '79%', bottom: '4%', size: 3, dx: '12px', dur: '4.9s', delay: '1.2s' },
  { left: '88%', bottom: '8%', size: 5, dx: '-10px', dur: '3.8s', delay: '1.6s' },
  { left: '20%', bottom: '14%', size: 3, dx: '18px', dur: '4.3s', delay: '2.5s' },
  { left: '48%', bottom: '16%', size: 4, dx: '-8px', dur: '3.6s', delay: '2.0s' },
  { left: '66%', bottom: '14%', size: 3, dx: '10px', dur: '4.4s', delay: '2.8s' },
  { left: '83%', bottom: '16%', size: 4, dx: '-14px', dur: '4.1s', delay: '0.2s' },
];

const MILESTONE_TWINKLES: Array<{
  left: string;
  top: string;
  size: number;
  color: string;
  dur: string;
  delay: string;
}> = [
  { left: '6%', top: '12%', size: 18, color: '#fff6d1', dur: '2.3s', delay: '0s' },
  { left: '24%', top: '-14%', size: 16, color: '#f7e29a', dur: '2.8s', delay: '0.6s' },
  { left: '42%', top: '8%', size: 20, color: '#fff9e6', dur: '2.1s', delay: '1.1s' },
  { left: '58%', top: '-12%', size: 18, color: '#fde68a', dur: '2.6s', delay: '0.4s' },
  { left: '76%', top: '10%', size: 16, color: '#fff6d1', dur: '2.4s', delay: '1.4s' },
  { left: '92%', top: '18%', size: 20, color: '#f7e29a', dur: '2.9s', delay: '0.8s' },
  { left: '14%', top: '88%', size: 15, color: '#fde68a', dur: '2.5s', delay: '1.7s' },
  { left: '86%', top: '86%', size: 16, color: '#fff6d1', dur: '2.2s', delay: '0.2s' },
];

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

const LUXURY_CONFETTI: Array<{
  left: string;
  w: number;
  h: number;
  color: string;
  dur: string;
  delay: string;
  sway: string;
  rot: string;
  round?: boolean;
}> = [
  { left: '3%', w: 9, h: 18, color: '#f7e29a', dur: '7.2s', delay: '0s', sway: '36px', rot: '540deg' },
  { left: '7%', w: 7, h: 7, color: '#f472b6', dur: '6.4s', delay: '1.2s', sway: '-28px', rot: '420deg', round: true },
  { left: '11%', w: 6, h: 20, color: '#d4af37', dur: '8.1s', delay: '0.5s', sway: '44px', rot: '680deg' },
  { left: '16%', w: 8, h: 12, color: '#e2e8f0', dur: '6.9s', delay: '2.4s', sway: '-32px', rot: '480deg' },
  { left: '21%', w: 7, h: 18, color: '#c084fc', dur: '7.8s', delay: '0.9s', sway: '26px', rot: '590deg' },
  { left: '26%', w: 10, h: 10, color: '#fff6d1', dur: '6.6s', delay: '3.1s', sway: '-38px', rot: '360deg' },
  { left: '31%', w: 6, h: 22, color: '#d4af37', dur: '8.4s', delay: '1.8s', sway: '34px', rot: '720deg' },
  { left: '36%', w: 8, h: 8, color: '#67e8f9', dur: '6.2s', delay: '0.3s', sway: '-22px', rot: '420deg', round: true },
  { left: '41%', w: 8, h: 15, color: '#f7e29a', dur: '7.5s', delay: '2.1s', sway: '40px', rot: '600deg' },
  { left: '46%', w: 7, h: 16, color: '#f472b6', dur: '6.8s', delay: '3.8s', sway: '-30px', rot: '520deg' },
  { left: '51%', w: 6, h: 22, color: '#fff6d1', dur: '7.9s', delay: '0.7s', sway: '28px', rot: '640deg' },
  { left: '56%', w: 9, h: 9, color: '#d4af37', dur: '6.5s', delay: '1.5s', sway: '-34px', rot: '480deg', round: true },
  { left: '61%', w: 7, h: 18, color: '#c084fc', dur: '8.0s', delay: '2.9s', sway: '42px', rot: '660deg' },
  { left: '66%', w: 9, h: 13, color: '#e2e8f0', dur: '6.7s', delay: '0.4s', sway: '-26px', rot: '500deg' },
  { left: '71%', w: 6, h: 21, color: '#f7e29a', dur: '7.6s', delay: '1.9s', sway: '36px', rot: '700deg' },
  { left: '76%', w: 8, h: 8, color: '#f472b6', dur: '6.3s', delay: '3.4s', sway: '-40px', rot: '400deg', round: true },
  { left: '81%', w: 8, h: 17, color: '#67e8f9', dur: '7.4s', delay: '1.1s', sway: '30px', rot: '580deg' },
  { left: '86%', w: 7, h: 20, color: '#d4af37', dur: '8.2s', delay: '2.6s', sway: '-34px', rot: '620deg' },
  { left: '91%', w: 10, h: 12, color: '#fff6d1', dur: '6.9s', delay: '0.2s', sway: '24px', rot: '540deg' },
  { left: '96%', w: 7, h: 16, color: '#c084fc', dur: '7.7s', delay: '1.7s', sway: '-36px', rot: '600deg' },
  { left: '14%', w: 8, h: 8, color: '#f7e29a', dur: '5.9s', delay: '4.1s', sway: '32px', rot: '460deg', round: true },
  { left: '39%', w: 6, h: 19, color: '#e2e8f0', dur: '7.3s', delay: '4.6s', sway: '-24px', rot: '620deg' },
  { left: '63%', w: 8, h: 14, color: '#f7e29a', dur: '6.4s', delay: '4.2s', sway: '30px', rot: '520deg' },
  { left: '84%', w: 6, h: 18, color: '#f472b6', dur: '7.1s', delay: '4.8s', sway: '-28px', rot: '580deg' },
  { left: '5%', w: 7, h: 24, color: '#fff6d1', dur: '8.5s', delay: '1.3s', sway: '38px', rot: '640deg' },
  { left: '12%', w: 9, h: 9, color: '#38bdf8', dur: '6.1s', delay: '2.7s', sway: '-30px', rot: '420deg', round: true },
  { left: '18%', w: 6, h: 22, color: '#f7e29a', dur: '7.9s', delay: '0.6s', sway: '42px', rot: '700deg' },
  { left: '24%', w: 8, h: 14, color: '#fb7185', dur: '6.8s', delay: '3.5s', sway: '-28px', rot: '520deg' },
  { left: '29%', w: 7, h: 7, color: '#fde047', dur: '5.8s', delay: '1.4s', sway: '24px', rot: '480deg', round: true },
  { left: '34%', w: 6, h: 24, color: '#d4af37', dur: '8.3s', delay: '2.2s', sway: '-36px', rot: '660deg' },
  { left: '43%', w: 8, h: 12, color: '#c084fc', dur: '6.6s', delay: '0.8s', sway: '34px', rot: '500deg' },
  { left: '48%', w: 7, h: 7, color: '#fff6d1', dur: '5.9s', delay: '3.2s', sway: '-20px', rot: '400deg', round: true },
  { left: '53%', w: 6, h: 24, color: '#f472b6', dur: '8.0s', delay: '1.9s', sway: '28px', rot: '680deg' },
  { left: '59%', w: 9, h: 14, color: '#f7e29a', dur: '7.2s', delay: '2.8s', sway: '-32px', rot: '540deg' },
  { left: '68%', w: 8, h: 8, color: '#67e8f9', dur: '6.0s', delay: '0.9s', sway: '26px', rot: '440deg', round: true },
  { left: '73%', w: 6, h: 22, color: '#e2e8f0', dur: '8.1s', delay: '3.9s', sway: '-40px', rot: '720deg' },
  { left: '79%', w: 9, h: 11, color: '#fb7185', dur: '6.7s', delay: '1.6s', sway: '30px', rot: '520deg' },
  { left: '88%', w: 6, h: 24, color: '#fff6d1', dur: '7.6s', delay: '0.4s', sway: '-34px', rot: '620deg' },
  { left: '93%', w: 8, h: 8, color: '#f7e29a', dur: '6.2s', delay: '2.3s', sway: '22px', rot: '460deg', round: true },
  { left: '97%', w: 7, h: 18, color: '#38bdf8', dur: '7.5s', delay: '3.6s', sway: '-28px', rot: '600deg' },
];

const LUXURY_BALLOONS: Array<{
  posClass: string;
  bodyTop: string;
  bodyMid: string;
  bodyBot: string;
  size: number;
  dur: string;
  delay: string;
  sway: string;
}> = [
  {
    posClass: 'left-[2%] top-[16%] hidden lg:block',
    bodyTop: '#fff7d6',
    bodyMid: '#e6c667',
    bodyBot: '#9d7620',
    size: 76,
    dur: '6.4s',
    delay: '0s',
    sway: '12px',
  },
  {
    posClass: 'left-[7%] top-[44%] hidden md:block',
    bodyTop: '#f5d0fe',
    bodyMid: '#a855f7',
    bodyBot: '#4c1d95',
    size: 58,
    dur: '7.2s',
    delay: '0.8s',
    sway: '-10px',
  },
  {
    posClass: 'left-[1.5%] top-[68%] hidden lg:block',
    bodyTop: '#ffe4e6',
    bodyMid: '#f472b6',
    bodyBot: '#9d174d',
    size: 64,
    dur: '6.8s',
    delay: '1.6s',
    sway: '14px',
  },
  {
    posClass: 'right-[2%] top-[18%] hidden lg:block',
    bodyTop: '#fff7d6',
    bodyMid: '#d4af37',
    bodyBot: '#854d0e',
    size: 78,
    dur: '6.6s',
    delay: '0.4s',
    sway: '-12px',
  },
  {
    posClass: 'right-[7%] top-[46%] hidden md:block',
    bodyTop: '#ffe4e6',
    bodyMid: '#fb7185',
    bodyBot: '#9f1239',
    size: 56,
    dur: '7.4s',
    delay: '1.2s',
    sway: '10px',
  },
  {
    posClass: 'right-[1.5%] top-[69%] hidden lg:block',
    bodyTop: '#e0f2fe',
    bodyMid: '#38bdf8',
    bodyBot: '#075985',
    size: 64,
    dur: '6.9s',
    delay: '2.0s',
    sway: '-14px',
  },
  {
    posClass: 'left-[10%] top-[22%] hidden xl:block',
    bodyTop: '#ffffff',
    bodyMid: '#f7e29a',
    bodyBot: '#b45309',
    size: 52,
    dur: '7.1s',
    delay: '0.6s',
    sway: '9px',
  },
  {
    posClass: 'right-[10%] top-[24%] hidden xl:block',
    bodyTop: '#fdf2f8',
    bodyMid: '#f472b6',
    bodyBot: '#9d174d',
    size: 50,
    dur: '7.6s',
    delay: '1.5s',
    sway: '-9px',
  },
];

const DIAMOND_FLARES: Array<{
  posClass: string;
  size: number;
  color: string;
  dur: string;
  delay: string;
}> = [
  { posClass: '-left-4 -top-6 sm:-left-10 sm:-top-8', size: 28, color: '#fff6d1', dur: '2.4s', delay: '0s' },
  { posClass: '-right-3 -top-8 sm:-right-10 sm:-top-10', size: 32, color: '#f7e29a', dur: '2.9s', delay: '0.5s' },
  { posClass: 'left-[8%] -bottom-5 sm:left-[12%]', size: 22, color: '#f472b6', dur: '2.6s', delay: '1.1s' },
  { posClass: 'right-[8%] -bottom-4 sm:right-[14%]', size: 24, color: '#67e8f9', dur: '3.1s', delay: '0.8s' },
  { posClass: '-left-2 top-[48%] hidden sm:block', size: 20, color: '#f7e29a', dur: '2.7s', delay: '1.5s' },
  { posClass: '-right-2 top-[44%] hidden sm:block', size: 22, color: '#fff6d1', dur: '2.3s', delay: '0.3s' },
];

function LuxuryBalloon({
  idSuffix,
  bodyTop,
  bodyMid,
  bodyBot,
  size,
}: {
  idSuffix: number;
  bodyTop: string;
  bodyMid: string;
  bodyBot: string;
  size: number;
}) {
  const gradId = `balloon-grad-${idSuffix}`;
  return (
    <svg
      width={size}
      height={Math.round(size * 1.95)}
      viewBox="0 0 80 156"
      fill="none"
      aria-hidden="true"
      className="drop-shadow-[0_10px_22px_rgba(4,7,20,0.45)]"
    >
      <defs>
        <radialGradient id={gradId} cx="35%" cy="28%" r="70%">
          <stop offset="0%" stopColor={bodyTop} />
          <stop offset="48%" stopColor={bodyMid} />
          <stop offset="100%" stopColor={bodyBot} />
        </radialGradient>
      </defs>
      {/* Curved golden ribbon string */}
      <path
        d="M40 82 C 30 100, 50 118, 38 154"
        stroke="rgba(247,226,154,0.72)"
        strokeWidth="1.5"
        strokeLinecap="round"
        fill="none"
      />
      {/* Metallic balloon body */}
      <ellipse cx="40" cy="41" rx="30" ry="37" fill={`url(#${gradId})`} />
      {/* Subtle rim highlight */}
      <ellipse
        cx="40"
        cy="41"
        rx="29.2"
        ry="36.2"
        stroke="rgba(255,250,224,0.38)"
        strokeWidth="1"
        fill="none"
      />
      {/* Glossy reflection arc */}
      <ellipse
        cx="28"
        cy="26"
        rx="7"
        ry="13"
        transform="rotate(24 28 26)"
        fill="rgba(255,255,255,0.42)"
      />
      {/* Knot */}
      <path d="M35 79 L45 79 L42 84 L38 84 Z" fill={bodyBot} />
    </svg>
  );
}

function DiamondFlare({ size, color }: { size: number; color: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" fill="none" aria-hidden="true">
      <path
        d="M16 0 L19.2 12.8 L32 16 L19.2 19.2 L16 32 L12.8 19.2 L0 16 L12.8 12.8 Z"
        fill={color}
      />
    </svg>
  );
}

function LuxuryCrownCrest() {
  return (
    <div className="animate-crown-float mb-4 flex items-center justify-center gap-3 sm:gap-5" aria-hidden="true">
      <PartyPopper className="h-6 w-6 -scale-x-100 text-[#f7e29a] drop-shadow-[0_0_12px_rgba(247,226,154,0.65)] sm:h-8 sm:w-8" />
      <svg
        width="88"
        height="54"
        viewBox="0 0 88 54"
        fill="none"
        className="h-10 w-auto drop-shadow-[0_4px_20px_rgba(247,226,154,0.7)] sm:h-14"
      >
        <defs>
          <linearGradient id="crownGold" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#fff7d6" />
            <stop offset="40%" stopColor="#f7e29a" />
            <stop offset="75%" stopColor="#d4af37" />
            <stop offset="100%" stopColor="#9d7620" />
          </linearGradient>
        </defs>
        <path
          d="M10 42 L6 16 L26 28 L44 6 L62 28 L82 16 L78 42 Z"
          fill="url(#crownGold)"
          stroke="#fff7d6"
          strokeWidth="1.5"
          strokeLinejoin="round"
        />
        <rect x="10" y="42" width="68" height="7" rx="3.5" fill="url(#crownGold)" stroke="#fff7d6" strokeWidth="1" />
        <circle cx="6" cy="14" r="3.5" fill="#fff9e6" />
        <circle cx="44" cy="4.5" r="4.5" fill="#fff9e6" />
        <circle cx="82" cy="14" r="3.5" fill="#fff9e6" />
        <circle cx="28" cy="36" r="2.6" fill="#f472b6" />
        <circle cx="44" cy="34" r="3.2" fill="#67e8f9" />
        <circle cx="60" cy="36" r="2.6" fill="#f472b6" />
      </svg>
      <PartyPopper className="h-6 w-6 text-[#f7e29a] drop-shadow-[0_0_12px_rgba(247,226,154,0.65)] sm:h-8 sm:w-8" />
    </div>
  );
}

export function HeroSection({
  phase,
  milestone,
  celebrationYear,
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
  wishes,
  serverNow,
  finaleStartedAtMs,
}: HeroSectionProps) {
  const isCelebrating = phase === 'finale' || phase === 'celebration';
  const stageRank =
    milestone === 'hour_1'
      ? 1
      : milestone === 'min_30'
      ? 2
      : milestone === 'min_10'
      ? 3
      : milestone === 'min_5'
      ? 4
      : milestone === 'min_1' || milestone === 'final_10'
      ? 5
      : 0;
  const hasWarmGlow = stageRank >= 1;
  const hasRisingEmbers = stageRank >= 2;
  const hasPlasmaHalo = stageRank >= 3;
  const hasCosmicRays = stageRank >= 4;
  const hasMinuteCrest = stageRank >= 5;
  const sortedWishes = sortWishesFeaturedFirst(wishes);
  const spotlightStartMs = finaleStartedAtMs ?? targetTimeMs;
  const spotlight = isCelebrating
    ? getSpotlightWishRotation(
        sortedWishes.length,
        spotlightStartMs,
        serverNow,
        WISH_SPOTLIGHT_INTERVAL_MS
      )
    : null;
  const activeWish = spotlight ? sortedWishes[spotlight.index] : null;
  const nextWish = spotlight && spotlight.hasMultiple ? sortedWishes[spotlight.nextIndex] : null;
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

  // Central glowing energy orb growth:
  // Calm & small far away (16px -> 44px), then surges dramatically HUGE starting at 1 minute (54px -> 156px)!
  const orbIntensity = calculateOrbIntensity(countdown.totalMs);
  const isFinalMinute = !isCelebrating && countdown.totalMs > 0 && countdown.totalMs <= 60_000;
  const isImminent = !isCelebrating && countdown.totalMs > 0 && countdown.totalMs <= 10_000;
  const finalMinuteProgress = isFinalMinute
    ? Math.min(1, Math.max(0, (60_000 - countdown.totalMs) / 60_000))
    : 0;
  const orbCorePx = isFinalMinute
    ? Math.round(54 + finalMinuteProgress * 102) // 54px at 60s -> ~105px at 30s -> ~139px at 10s -> 156px at 0s
    : Math.round(16 + Math.min(1, orbIntensity / 0.42) * 28); // 16px -> 44px before the final minute
  const orbGlowPx = isFinalMinute
    ? Math.round(230 + finalMinuteProgress * 300) // extra-wide feathered corona so edge melts seamlessly into sky
    : Math.round(70 + orbIntensity * 240);
  const orbRingOuterPx = Math.round(orbCorePx * (isFinalMinute ? 1.56 : 1.9));
  const orbRingInnerPx = Math.round(orbCorePx * 1.28);
  const orbPulseDuration = isFinalMinute
    ? Math.max(0.32, 1.15 - finalMinuteProgress * 0.82)
    : Math.max(1.4, 2.8 - orbIntensity * 2.2);

  const targetFormatted = formatIndonesianDateTime(targetTimeMs, timezoneInfo.timeZone);

  const boxMilestoneClass =
    stageRank >= 5
      ? 'border-[#fff2b8]/90 bg-[#0d1430]/74 shadow-[0_0_46px_rgba(247,226,154,0.46),0_14px_38px_rgba(4,7,20,0.6),inset_0_1px_0_rgba(255,250,224,0.45)]'
      : stageRank === 4
      ? 'border-[#f7e29a]/78 bg-[#0c132d]/68 shadow-[0_0_34px_rgba(247,226,154,0.34),0_14px_38px_rgba(4,7,20,0.58),inset_0_1px_0_rgba(255,246,209,0.34)]'
      : stageRank === 3
      ? 'border-[#f7e29a]/68 bg-[#0b122a]/64 shadow-[0_0_26px_rgba(247,226,154,0.26),0_14px_38px_rgba(4,7,20,0.58),inset_0_1px_0_rgba(255,246,209,0.28)]'
      : stageRank === 2
      ? 'border-[#e6c667]/64 bg-[#0b1128]/62 shadow-[0_0_20px_rgba(212,175,55,0.24),0_14px_38px_rgba(4,7,20,0.58),inset_0_1px_0_rgba(255,246,209,0.24)]'
      : stageRank === 1
      ? 'border-[#e6c667]/56 bg-[#0a1026]/60 shadow-[0_0_16px_rgba(212,175,55,0.18),0_14px_38px_rgba(4,7,20,0.58),inset_0_1px_0_rgba(255,246,209,0.22)]'
      : 'border-[#d4af37]/48 bg-[#0a1026]/58 shadow-[0_14px_38px_rgba(4,7,20,0.58),inset_0_1px_0_rgba(255,246,209,0.18)]';

  const renderBox = (unit: { key: string; value: string; label: string; fullLabel: string }) => (
    <div key={unit.key} className="flex flex-col items-center">
      <div
        key={unit.key === 'seconds' ? `sec-box-${tickPulseKey}` : unit.key}
        className={`relative flex h-24 w-full flex-col items-center justify-center rounded-2xl border backdrop-blur-md transition-all duration-500 sm:h-32 md:h-36 ${
          unit.key === 'seconds' ? 'animate-tick-flash' : ''
        } ${boxMilestoneClass}`}
      >
        <div
          className={`pointer-events-none absolute inset-x-4 top-0 h-px bg-gradient-to-r from-transparent ${
            hasWarmGlow ? 'via-[#fff8dc]/90' : 'via-[#fff6d1]/65'
          } to-transparent`}
          aria-hidden="true"
        />
        <span
          key={`${unit.key}-${unit.value}`}
          data-testid={`countdown-${unit.key}`}
          className={`animate-digit-arrive font-display tabular-nums text-3xl font-semibold tracking-wider text-[#fff4d4] sm:text-5xl md:text-6xl ${
            stageRank >= 3
              ? 'drop-shadow-[0_2px_24px_rgba(247,226,154,0.62)]'
              : hasWarmGlow
              ? 'drop-shadow-[0_2px_18px_rgba(212,175,55,0.45)]'
              : 'drop-shadow-[0_2px_16px_rgba(212,175,55,0.3)]'
          }`}
        >
          {unit.value}
        </span>
      </div>
      <span
        className={`mt-2.5 text-xs font-semibold tracking-[0.28em] sm:mt-3 sm:text-sm ${
          hasWarmGlow ? 'text-[#fff1bd]' : 'text-[#e6c667]/95'
        }`}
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
      {/* Soft fading golden radial flash on exact BOOM moment (no thick CSS rings) */}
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
                'radial-gradient(circle at 50% 45%, rgba(255,252,232,0.78) 0%, rgba(247,226,154,0.42) 30%, rgba(244,114,182,0.18) 58%, rgba(4,7,20,0) 84%)',
            }}
          />
        </div>
      )}

      {/* Rich luxury celebration props layer: golden bunting garland, fairy lights, metallic foil confetti & floating balloons */}
      {isCelebrating && (
        <div
          data-testid="celebration-props"
          className="pointer-events-none fixed inset-0 z-10 overflow-hidden"
          aria-hidden="true"
        >
          {/* Draped golden pennant bunting & twinkling fairy lights across upper edges */}
          <svg
            viewBox="0 0 1440 160"
            preserveAspectRatio="none"
            className="absolute inset-x-0 top-12 hidden h-28 w-full opacity-90 sm:block"
          >
            <defs>
              <linearGradient id="buntingGold" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#fff7d6" />
                <stop offset="50%" stopColor="#f7e29a" />
                <stop offset="100%" stopColor="#b88928" />
              </linearGradient>
              <linearGradient id="buntingRose" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#ffe4e6" />
                <stop offset="55%" stopColor="#f472b6" />
                <stop offset="100%" stopColor="#9d174d" />
              </linearGradient>
              <linearGradient id="buntingViolet" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#f3e8ff" />
                <stop offset="55%" stopColor="#c084fc" />
                <stop offset="100%" stopColor="#6b21a8" />
              </linearGradient>
            </defs>
            {/* Left festive curved swag */}
            <path d="M-10 18 Q 220 112 520 12" stroke="rgba(247,226,154,0.65)" strokeWidth="2" fill="none" />
            <polygon points="35,34 65,45 41,78" fill="url(#buntingGold)" />
            <polygon points="95,50 127,57 104,92" fill="url(#buntingRose)" />
            <polygon points="158,61 190,64 170,101" fill="url(#buntingGold)" />
            <polygon points="222,66 254,66 238,104" fill="url(#buntingViolet)" />
            <polygon points="286,62 318,58 306,96" fill="url(#buntingGold)" />
            <polygon points="350,51 382,44 373,83" fill="url(#buntingRose)" />
            <polygon points="415,36 445,27 440,65" fill="url(#buntingGold)" />
            {/* Fairy light beads along left cord */}
            <circle cx="65" cy="45" r="3.2" fill="#fff9e6" />
            <circle cx="190" cy="64" r="3.2" fill="#fff9e6" />
            <circle cx="318" cy="58" r="3.2" fill="#fff9e6" />
            <circle cx="445" cy="27" r="3.2" fill="#fff9e6" />
            {/* Right festive curved swag */}
            <path d="M920 12 Q 1220 112 1450 18" stroke="rgba(247,226,154,0.65)" strokeWidth="2" fill="none" />
            <polygon points="995,27 1025,36 1000,65" fill="url(#buntingGold)" />
            <polygon points="1058,44 1090,51 1067,83" fill="url(#buntingRose)" />
            <polygon points="1122,58 1154,62 1134,96" fill="url(#buntingGold)" />
            <polygon points="1186,66 1218,66 1202,104" fill="url(#buntingViolet)" />
            <polygon points="1250,64 1282,61 1270,101" fill="url(#buntingGold)" />
            <polygon points="1313,57 1345,50 1336,92" fill="url(#buntingRose)" />
            <polygon points="1375,45 1405,34 1399,78" fill="url(#buntingGold)" />
            {/* Fairy light beads along right cord */}
            <circle cx="995" cy="27" r="3.2" fill="#fff9e6" />
            <circle cx="1122" cy="58" r="3.2" fill="#fff9e6" />
            <circle cx="1250" cy="64" r="3.2" fill="#fff9e6" />
            <circle cx="1375" cy="45" r="3.2" fill="#fff9e6" />
          </svg>

          {/* Falling metallic foil confetti & streamers */}
          {LUXURY_CONFETTI.map((cf, idx) => (
            <span
              key={idx}
              className="animate-confetti-drop absolute top-0 block"
              style={
                {
                  left: cf.left,
                  width: `${cf.w}px`,
                  height: `${cf.h}px`,
                  backgroundColor: cf.color,
                  borderRadius: cf.round ? '9999px' : '2px',
                  boxShadow: `0 0 8px ${cf.color}80`,
                  '--cf-dur': cf.dur,
                  '--cf-delay': cf.delay,
                  '--cf-sway': cf.sway,
                  '--cf-rot': cf.rot,
                } as CSSProperties
              }
            />
          ))}

          {/* Floating metallic luxury balloons flanking the screen edges */}
          {LUXURY_BALLOONS.map((bl, idx) => (
            <div
              key={idx}
              className={`animate-balloon-float absolute ${bl.posClass}`}
              style={
                {
                  '--bl-dur': bl.dur,
                  '--bl-delay': bl.delay,
                  '--bl-sway': bl.sway,
                } as CSSProperties
              }
            >
              <LuxuryBalloon
                idSuffix={idx}
                bodyTop={bl.bodyTop}
                bodyMid={bl.bodyMid}
                bodyBot={bl.bodyBot}
                size={bl.size}
              />
            </div>
          ))}
        </div>
      )}

      <div className="relative z-20 mx-auto flex w-full max-w-6xl flex-col items-center">
        {/* Quiet editorial context line */}
        <p className="mb-4 text-xs font-medium tracking-[0.26em] text-[#e6c667]/92 uppercase sm:text-sm">
          {isCelebrating
            ? 'Malam Pergantian Tahun · Puncak Perayaan Dunia'
            : 'Menuju Pergantian Tahun · Tersinkron Global'}
        </p>

        {/* Regal metallic gold crown & party poppers crest when celebrating */}
        {isCelebrating && <LuxuryCrownCrest />}

        {/* Dominant animated metallic gold greeting with edge sparks, god-rays & diamond flares */}
        <div className="relative mb-6 w-full max-w-5xl">
          {isCelebrating && (
            <>
              {/* Slowly rotating golden conic god-rays behind SELAMAT TAHUN BARU 2027! */}
              <div
                className="pointer-events-none absolute left-1/2 top-1/2 h-[340px] w-[340px] -translate-x-1/2 -translate-y-1/2 overflow-hidden rounded-full opacity-45 sm:h-[520px] sm:w-[520px]"
                style={{
                  maskImage: 'radial-gradient(circle, rgba(0,0,0,1) 18%, rgba(0,0,0,0) 70%)',
                  WebkitMaskImage: 'radial-gradient(circle, rgba(0,0,0,1) 18%, rgba(0,0,0,0) 70%)',
                }}
                aria-hidden="true"
              >
                <div
                  className="animate-god-rays h-full w-full"
                  style={{
                    background:
                      'repeating-conic-gradient(from 0deg, rgba(247,226,154,0.34) 0deg 10deg, rgba(247,226,154,0) 10deg 30deg)',
                  }}
                />
              </div>

              <div
                className="animate-celebration-halo pointer-events-none absolute -inset-x-10 -inset-y-12 rounded-full"
                style={{
                  background:
                    'radial-gradient(ellipse at center, rgba(247,226,154,0.34) 0%, rgba(244,114,182,0.16) 42%, rgba(4,7,20,0) 74%)',
                }}
                aria-hidden="true"
              />

              {/* Twinkling 4-point diamond star flares around the headline */}
              {DIAMOND_FLARES.map((fl, idx) => (
                <div
                  key={idx}
                  className={`animate-flare-twinkle pointer-events-none absolute ${fl.posClass}`}
                  style={
                    {
                      '--fl-dur': fl.dur,
                      '--fl-delay': fl.delay,
                      filter: `drop-shadow(0 0 10px ${fl.color})`,
                    } as CSSProperties
                  }
                  aria-hidden="true"
                >
                  <DiamondFlare size={fl.size} color={fl.color} />
                </div>
              ))}
            </>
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
              key={`celebrate-title-${boomKey}`}
              data-testid="celebration-title"
              className="animate-boom-title font-display text-gold-shimmer relative z-10 text-balance font-bold tracking-[0.06em] drop-shadow-[0_12px_48px_rgba(247,226,154,0.52)]"
              style={{ fontSize: 'clamp(2.55rem, 7.2vw, 5.75rem)', lineHeight: 1.08 }}
            >
              {siteContent.celebrationTitle}
            </h1>
          ) : (
            <h1
              className="font-display text-gold-shimmer relative z-10 text-balance font-bold tracking-[0.04em] drop-shadow-[0_6px_28px_rgba(212,175,55,0.24)]"
              style={{ fontSize: 'clamp(2.15rem, 5.8vw, 4.75rem)', lineHeight: 1.12 }}
            >
              {siteContent.heroTitle}
            </h1>
          )}
        </div>

        {/* Ornamental gold divider line */}
        <div className="mb-6 flex items-center justify-center gap-3" aria-hidden="true">
          <span className="h-px w-12 bg-gradient-to-r from-transparent to-[#d4af37]/80 sm:w-24" />
          {isCelebrating ? (
            <div className="flex items-center gap-2 text-[#f7e29a]">
              <Star className="h-3.5 w-3.5 fill-[#f7e29a]/80" />
              <Sparkles className="h-5 w-5 drop-shadow-[0_0_10px_rgba(247,226,154,0.85)]" />
              <Star className="h-3.5 w-3.5 fill-[#f7e29a]/80" />
            </div>
          ) : (
            <span className="h-2 w-2 rotate-45 border border-[#f7e29a] bg-[#d4af37]/60 shadow-[0_0_12px_rgba(247,226,154,0.8)]" />
          )}
          <span className="h-px w-12 bg-gradient-to-l from-transparent to-[#d4af37]/80 sm:w-24" />
        </div>

        <p className="mb-12 max-w-2xl text-base leading-relaxed text-slate-200/90 sm:text-lg">
          {isCelebrating ? siteContent.celebrationMessage : siteContent.heroSubtitle}
        </p>

        {/* Split Countdown (H & J | Growing Glowing Orb with 5 Escalating Milestones | M & D) */}
        {!isCelebrating ? (
          <div className="relative mb-10 w-full max-w-5xl" data-testid="countdown-stage" data-milestone={milestone}>
            {/* Milestone Stage 4 (<= 5 min) & 5 (<= 1 min): Rotating cosmic golden rays behind the clock */}
            {hasCosmicRays && (
              <div
                data-testid="milestone-cosmic-rays"
                className="pointer-events-none absolute left-1/2 top-1/2 z-0 h-[420px] w-[420px] -translate-x-1/2 -translate-y-1/2 overflow-hidden rounded-full sm:h-[640px] sm:w-[640px]"
                style={{
                  opacity: hasMinuteCrest ? 0.62 : 0.42,
                  maskImage: 'radial-gradient(circle, rgba(0,0,0,1) 14%, rgba(0,0,0,0) 68%)',
                  WebkitMaskImage: 'radial-gradient(circle, rgba(0,0,0,1) 14%, rgba(0,0,0,0) 68%)',
                }}
                aria-hidden="true"
              >
                <div
                  className="animate-cosmic-rays h-full w-full"
                  style={
                    {
                      background:
                        'repeating-conic-gradient(from 0deg, rgba(247,226,154,0.38) 0deg 7deg, rgba(247,226,154,0) 7deg 22.5deg)',
                      '--cr-dur': hasMinuteCrest ? '18s' : '28s',
                    } as CSSProperties
                  }
                />
              </div>
            )}

            {/* Milestone Stage 3 (<= 10 min): Layered plasma halo + crisp twinkling star flashes */}
            {hasPlasmaHalo && (
              <>
                <div
                  data-testid="milestone-plasma-halo"
                  className="pointer-events-none absolute -inset-x-6 -inset-y-10 z-0 rounded-full"
                  style={{
                    background:
                      'radial-gradient(ellipse at center, rgba(247,226,154,0.28) 0%, rgba(244,114,182,0.14) 38%, rgba(103,232,249,0.08) 56%, rgba(4,7,20,0) 74%)',
                  }}
                  aria-hidden="true"
                />
                <div className="pointer-events-none absolute inset-0 z-10" aria-hidden="true">
                  {MILESTONE_TWINKLES.map((tw, idx) => (
                    <div
                      key={idx}
                      className="animate-milestone-twinkle absolute"
                      style={
                        {
                          left: tw.left,
                          top: tw.top,
                          '--tw-dur': tw.dur,
                          '--tw-delay': tw.delay,
                          filter: `drop-shadow(0 0 8px ${tw.color})`,
                        } as CSSProperties
                      }
                    >
                      <DiamondFlare size={tw.size} color={tw.color} />
                    </div>
                  ))}
                </div>
              </>
            )}

            {/* Milestone Stage 2 (<= 30 min): Rising golden stardust particles behind the clock */}
            {hasRisingEmbers && (
              <div
                data-testid="milestone-embers"
                className="pointer-events-none absolute inset-x-0 -inset-y-6 z-0 overflow-hidden"
                aria-hidden="true"
              >
                {MILESTONE_EMBERS.map((em, idx) => (
                  <span
                    key={idx}
                    className="animate-milestone-ember absolute rounded-full bg-[#fff3be]"
                    style={
                      {
                        left: em.left,
                        bottom: em.bottom,
                        width: `${em.size}px`,
                        height: `${em.size}px`,
                        boxShadow: '0 0 10px 2px rgba(247,226,154,0.85)',
                        '--em-dx': em.dx,
                        '--em-dur': em.dur,
                        '--em-delay': em.delay,
                      } as CSSProperties
                    }
                  />
                ))}
              </div>
            )}

            <div
              className="relative z-10 grid grid-cols-[1fr_76px_1fr] items-center gap-2 sm:grid-cols-[1fr_132px_1fr] sm:gap-5 md:grid-cols-[1fr_168px_1fr] md:gap-7"
              role="timer"
              aria-live="off"
              aria-label={`Hitung mundur menuju Tahun Baru: ${countdown.days} hari, ${countdown.hours} jam, ${countdown.minutes} menit, ${countdown.seconds} detik`}
            >
              {/* Left side: H & J side-by-side */}
              <div className="grid grid-cols-2 gap-2.5 sm:gap-4 md:gap-5">
                {leftUnits.map(renderBox)}
              </div>

              {/* Center open celestial void containing the swelling glowing orb */}
              <div
                className="relative z-20 flex h-28 w-full items-center justify-center overflow-visible pb-6 sm:h-36 md:h-40"
                data-testid="countdown-orb"
                data-orb-intensity={orbIntensity.toFixed(2)}
                data-orb-diameter={String(orbCorePx)}
                data-orb-final-minute={isFinalMinute ? 'true' : 'false'}
                aria-hidden="true"
              >
                {/* Milestone Stage 5 (<= 1 min): Special luxury gold crown/crest motif above the orb */}
                {hasMinuteCrest && (
                  <div
                    data-testid="milestone-minute-crest"
                    className="animate-crown-float pointer-events-none absolute -top-9 left-1/2 z-30 -translate-x-1/2 sm:-top-11"
                  >
                    <Crown className="h-7 w-7 fill-[#f7e29a]/40 text-[#fff6d1] drop-shadow-[0_0_16px_rgba(247,226,154,0.95)] sm:h-9 sm:w-9" />
                  </div>
                )}

                <div className="relative flex scale-[0.65] items-center justify-center sm:scale-[0.88] md:scale-100">
                  {/* Smoothly feathered wide ambient radial corona melting into the cosmic sky */}
                  <div
                    className="pointer-events-none absolute rounded-full transition-all duration-700"
                    style={{
                      width: `${orbGlowPx}px`,
                      height: `${orbGlowPx}px`,
                      background: `radial-gradient(circle, rgba(255,249,220,${(
                        (hasWarmGlow ? 0.44 : 0.32) +
                        orbIntensity * 0.56
                      ).toFixed(2)}) 0%, rgba(247,226,154,${(
                        (stageRank >= 2 ? 0.28 : 0.16) +
                        orbIntensity * 0.36
                      ).toFixed(2)}) 26%, rgba(244,114,182,${(
                        isFinalMinute ? 0.14 + finalMinuteProgress * 0.16 : hasPlasmaHalo ? 0.12 : orbIntensity * 0.12
                      ).toFixed(2)}) 46%, rgba(168,85,247,${(
                        isFinalMinute ? 0.06 + finalMinuteProgress * 0.06 : orbIntensity * 0.05
                      ).toFixed(2)}) 62%, rgba(4,7,20,0) 76%)`,
                    }}
                  />

                  {/* Outer counter-rotating plasma orbital ring (illuminates brightly in 10m+ and final minute) */}
                  <div
                    className={`pointer-events-none absolute rounded-full border transition-all duration-700 ${
                      isFinalMinute || hasPlasmaHalo
                        ? 'animate-orb-spin-slow border-dashed border-[#f7e29a]/85'
                        : 'border-[#f7e29a]/40'
                    }`}
                    style={{
                      width: `${orbRingOuterPx}px`,
                      height: `${orbRingOuterPx}px`,
                      opacity: isFinalMinute ? 0.72 + finalMinuteProgress * 0.28 : 0.28 + orbIntensity * 0.45,
                      boxShadow: `0 0 ${Math.round(14 + orbIntensity * 34)}px rgba(247,226,154,${(
                        0.28 +
                        orbIntensity * 0.55
                      ).toFixed(2)})`,
                    }}
                  >
                    {isFinalMinute && (
                      <>
                        <span className="absolute -top-1.5 left-1/2 h-3 w-3 -translate-x-1/2 rounded-full bg-[#fff9e6] shadow-[0_0_12px_4px_rgba(247,226,154,0.95)]" />
                        <span className="absolute -bottom-1.5 left-1/2 h-2.5 w-2.5 -translate-x-1/2 rounded-full bg-[#f472b6] shadow-[0_0_10px_3px_rgba(244,114,182,0.9)]" />
                      </>
                    )}
                  </div>

                  {/* Inner counter-rotating incandescent ring in final minute */}
                  {isFinalMinute && (
                    <div
                      className="animate-orb-spin-reverse pointer-events-none absolute rounded-full border border-[#fff6d1]/75 transition-all duration-700"
                      style={{
                        width: `${orbRingInnerPx}px`,
                        height: `${orbRingInnerPx}px`,
                        boxShadow: `inset 0 0 ${Math.round(14 + finalMinuteProgress * 22)}px rgba(247,226,154,0.45), 0 0 ${Math.round(16 + finalMinuteProgress * 28)}px rgba(244,114,182,0.42)`,
                      }}
                    >
                      <span className="absolute -left-1 top-1/2 h-2 w-2 -translate-y-1/2 rounded-full bg-[#67e8f9] shadow-[0_0_10px_2px_rgba(103,232,249,0.9)]" />
                    </div>
                  )}

                  {/* Radiant inner core that grows HUGE starting at 1 minute and shakes before BOOM */}
                  <div className={isImminent ? 'animate-orb-tremor relative z-10' : 'relative z-10'}>
                    <div
                      data-testid="countdown-orb-core"
                      className="animate-orb-pulse rounded-full transition-all duration-700"
                      style={
                        {
                          width: `${orbCorePx}px`,
                          height: `${orbCorePx}px`,
                          background:
                            'radial-gradient(circle at 38% 36%, #ffffff 0%, #fff8d6 28%, #f7e29a 60%, #d4af37 88%, #b45309 100%)',
                          boxShadow: `0 0 ${Math.round(16 + orbIntensity * 48)}px ${Math.round(
                            3 + orbIntensity * 18
                          )}px rgba(247,226,154,${(0.46 + orbIntensity * 0.5).toFixed(
                            2
                          )}), 0 0 ${Math.round(32 + orbIntensity * 90)}px rgba(255,246,209,${(
                            0.24 +
                            orbIntensity * 0.58
                          ).toFixed(2)})`,
                          '--orb-pulse-dur': `${orbPulseDuration.toFixed(2)}s`,
                        } as CSSProperties
                      }
                    />
                  </div>
                </div>

                {isFinalMinute && (
                  <span className="pointer-events-none absolute -bottom-4 whitespace-nowrap text-[10px] font-semibold tracking-[0.2em] text-[#fff4c2] uppercase drop-shadow-[0_2px_12px_rgba(4,7,20,0.95)] sm:text-[11px]">
                    {isImminent ? 'Siap meledak!' : 'Energi memuncak…'}
                  </span>
                )}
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
          <div
            data-testid="celebration-spotlight"
            className="animate-soft-reveal relative mb-10 w-full max-w-3xl overflow-hidden rounded-2xl border border-[#f7e29a]/65 bg-[#0a1026]/76 px-6 py-7 backdrop-blur-md shadow-[0_24px_72px_rgba(212,175,55,0.28),inset_0_1px_0_rgba(255,246,209,0.34)] sm:px-10 sm:py-8"
          >
            {/* Corner ornamental gold brackets */}
            <span className="pointer-events-none absolute left-3 top-3 h-5 w-5 border-l-2 border-t-2 border-[#f7e29a]/80" aria-hidden="true" />
            <span className="pointer-events-none absolute right-3 top-3 h-5 w-5 border-r-2 border-t-2 border-[#f7e29a]/80" aria-hidden="true" />
            <span className="pointer-events-none absolute bottom-3 left-3 h-5 w-5 border-b-2 border-l-2 border-[#f7e29a]/80" aria-hidden="true" />
            <span className="pointer-events-none absolute bottom-3 right-3 h-5 w-5 border-b-2 border-r-2 border-[#f7e29a]/80" aria-hidden="true" />
            <div className="pointer-events-none absolute inset-x-10 top-0 h-px bg-gradient-to-r from-transparent via-[#fff6d1] to-transparent" aria-hidden="true" />

            {/* Top notice: wishes are closed & previewed in 30-second turns */}
            <div className="mb-4 flex flex-wrap items-center justify-center gap-x-3 gap-y-1.5 text-[11px] font-medium tracking-[0.16em] text-[#f7e29a] uppercase">
              <span className="inline-flex items-center gap-1.5">
                <Lock className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Pengiriman Pesan Ditutup</span>
              </span>
              <span className="text-[#d4af37]/60" aria-hidden="true">·</span>
              <span className="inline-flex items-center gap-1.5 text-slate-200/90">
                <Sparkles className="h-3.5 w-3.5 text-[#f7e29a]" aria-hidden="true" />
                <span>
                  {phase === 'finale'
                    ? `Puncak Ledakan Tahun Baru ${celebrationYear}`
                    : 'Pratinjau Ucapan (30 Detik / Pesan)'}
                </span>
              </span>
            </div>

            {activeWish && spotlight ? (
              <div key={`spotlight-${activeWish.id}-${spotlight.index}`} className="animate-soft-reveal">
                <div className="mb-3 flex items-center justify-center gap-2 text-xs text-[#e6c667]/95">
                  <Crown className="h-4 w-4 fill-[#d4af37]/30" aria-hidden="true" />
                  <span data-testid="spotlight-counter" className="font-semibold tracking-[0.14em] tabular-nums uppercase">
                    Pesan {spotlight.index + 1} dari {sortedWishes.length}
                  </span>
                  {activeWish.featured && (
                    <span className="inline-flex items-center gap-1 text-[#fff4c2]">
                      <Pin className="h-3 w-3" aria-hidden="true" />
                      Sorotan
                    </span>
                  )}
                </div>

                <blockquote
                  data-testid="spotlight-message"
                  className="font-display mx-auto max-w-2xl text-balance text-xl leading-relaxed font-medium text-[#fff6db] drop-shadow-[0_2px_14px_rgba(247,226,154,0.22)] sm:text-2xl"
                >
                  “{activeWish.message}”
                </blockquote>

                <div className="mt-4 flex flex-wrap items-center justify-center gap-x-2.5 gap-y-1 text-sm">
                  <span data-testid="spotlight-author" className="font-semibold text-[#f7e29a]">
                    {activeWish.name}
                  </span>
                  {activeWish.location && (
                    <>
                      <span className="text-slate-500" aria-hidden="true">·</span>
                      <span className="text-slate-300/90">{activeWish.location}</span>
                    </>
                  )}
                </div>

                {/* Explicit 30-second auto-advance notice & live draining progress bar */}
                <div className="mt-6 border-t border-[#d4af37]/25 pt-4">
                  <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-300/90">
                    <span
                      data-testid="spotlight-timer-notice"
                      className="inline-flex items-center gap-1.5 font-medium text-[#fff2c2]"
                    >
                      <Clock className="h-3.5 w-3.5 text-[#f7e29a]" aria-hidden="true" />
                      <span>
                        {spotlight.hasMultiple
                          ? `Ganti ke pesan berikutnya dalam ${spotlight.remainingSeconds} detik`
                          : `Menampilkan 1 pesan · Siklus 30 detik (${spotlight.remainingSeconds} dtk)`}
                      </span>
                    </span>
                    {nextWish && (
                      <span className="inline-flex items-center gap-1 text-[11px] text-slate-300/85">
                        <span>Berikutnya:</span>
                        <strong className="font-medium text-[#f7e29a]">{nextWish.name}</strong>
                        <ArrowRight className="h-3 w-3 text-[#f7e29a]/80" aria-hidden="true" />
                      </span>
                    )}
                  </div>

                  <div
                    className="h-1.5 w-full overflow-hidden rounded-full bg-[#040714]/80"
                    role="progressbar"
                    aria-valuemin={0}
                    aria-valuemax={30}
                    aria-valuenow={spotlight.remainingSeconds}
                    aria-label="Sisa waktu tampilan pesan sebelum berganti"
                  >
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-[#d4af37] via-[#f7e29a] to-[#fff6d1] transition-all duration-700"
                      style={{ width: `${Math.max(2, spotlight.progressRatio * 100).toFixed(1)}%` }}
                    />
                  </div>

                  {sortedWishes.length > 1 && sortedWishes.length <= 16 && (
                    <div className="mt-3 flex items-center justify-center gap-1.5" aria-hidden="true">
                      {sortedWishes.map((w, idx) => (
                        <span
                          key={w.id}
                          className={`h-1.5 rounded-full transition-all duration-300 ${
                            idx === spotlight.index
                              ? 'w-6 bg-[#f7e29a] shadow-[0_0_8px_rgba(247,226,154,0.8)]'
                              : 'w-1.5 bg-slate-500/45'
                          }`}
                        />
                      ))}
                    </div>
                  )}
                </div>
              </div>
            ) : (
              <div className="py-2">
                <div className="mb-3 flex items-center justify-center gap-3 text-[#f7e29a]" aria-hidden="true">
                  <Sparkles className="h-4 w-4" />
                  <Crown className="h-6 w-6 fill-[#d4af37]/30 drop-shadow-[0_0_10px_rgba(247,226,154,0.85)]" />
                  <Sparkles className="h-4 w-4" />
                </div>
                <p className="font-display text-xl font-semibold tracking-[0.12em] text-[#fff2c2] sm:text-2xl">
                  {phase === 'finale'
                    ? 'BOOM! Pesta Kembang Api Sedang Berlangsung!'
                    : `Selamat Memasuki Lembaran Baru ${celebrationYear}`}
                </p>
                <p className="mt-3 text-sm leading-relaxed text-slate-200/90 sm:text-base">
                  Waktu hitung mundur telah berakhir sehingga pengiriman pesan resmi ditutup. Belum ada ucapan yang masuk sebelum waktu habis.
                </p>
              </div>
            )}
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
            <span>{isCelebrating ? 'Lihat Semua Ucapan' : 'Jelajahi Galeri'}</span>
            <ArrowDown className="h-4 w-4" aria-hidden="true" />
          </a>
        </div>
      </div>
    </section>
  );
}
