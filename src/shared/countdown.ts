import type {
  CelebrationPhase,
  CountdownMilestone,
  CountdownParts,
  MusicConfig,
  MusicTrackId,
  MusicTrackOption,
  SeparateDateTimeParts,
  SiteContentConfig,
  WishItem,
} from './types';

export const DEFAULT_CELEBRATION_YEAR = 2027;
export const MIN_CELEBRATION_YEAR = 2025;
export const MAX_CELEBRATION_YEAR = 2100;
export const DEFAULT_TARGET_ISO = `${DEFAULT_CELEBRATION_YEAR}-01-01T00:00:00+07:00`;
export const DEFAULT_TARGET_MS = Date.parse(DEFAULT_TARGET_ISO);
export const FINALE_DURATION_MS = 24_000;
export const WISH_SPOTLIGHT_INTERVAL_MS = 30_000;

export function validateCelebrationYear(raw: unknown): {
  ok: true;
  year: number;
} | {
  ok: false;
  error: string;
} {
  const num = typeof raw === 'number' ? raw : typeof raw === 'string' && /^\d{4}$/.test(raw.trim()) ? Number(raw.trim()) : NaN;
  if (!Number.isInteger(num) || num < MIN_CELEBRATION_YEAR || num > MAX_CELEBRATION_YEAR) {
    return {
      ok: false,
      error: `Tahun perayaan harus berupa angka bulat antara ${MIN_CELEBRATION_YEAR} sampai ${MAX_CELEBRATION_YEAR}.`,
    };
  }
  return { ok: true, year: num };
}

export function replaceYearInText(text: string, targetYear: number): string {
  const safeYear = String(targetYear);
  return text.replace(/\b(20\d{2}|2100)\b/g, safeYear);
}

export function applyYearToSiteContent(content: SiteContentConfig, targetYear: number): SiteContentConfig {
  return {
    heroTitle: replaceYearInText(content.heroTitle, targetYear),
    heroSubtitle: replaceYearInText(content.heroSubtitle, targetYear),
    celebrationTitle: replaceYearInText(content.celebrationTitle, targetYear),
    celebrationMessage: replaceYearInText(content.celebrationMessage, targetYear),
    footerTitle: replaceYearInText(content.footerTitle, targetYear),
    footerMessage: replaceYearInText(content.footerMessage, targetYear),
  };
}

export function buildNewYearTargetMs(year: number, offset: string = '+07:00'): number {
  const normalizedOffset = offset === 'Z' || /^[+-]\d{2}:\d{2}$/.test(offset) ? offset : '+07:00';
  const iso = `${String(year).padStart(4, '0')}-01-01T00:00:00${normalizedOffset}`;
  const parsed = Date.parse(iso);
  return Number.isFinite(parsed) ? parsed : DEFAULT_TARGET_MS;
}

export function getCountdownMilestone(totalMs: number, phase: CelebrationPhase): CountdownMilestone {
  if (phase === 'finale') return 'finale';
  if (phase === 'celebration') return 'celebration';
  if (!Number.isFinite(totalMs) || totalMs <= 0) return 'finale';
  if (totalMs <= 10_000) return 'final_10';
  if (totalMs <= 60_000) return 'min_1';
  if (totalMs <= 5 * 60_000) return 'min_5';
  if (totalMs <= 10 * 60_000) return 'min_10';
  if (totalMs <= 30 * 60_000) return 'min_30';
  if (totalMs <= 60 * 60_000) return 'hour_1';
  return 'normal';
}

export interface SpotlightWishState {
  index: number;
  nextIndex: number;
  remainingSeconds: number;
  progressRatio: number;
  hasMultiple: boolean;
}

export function getSpotlightWishRotation(
  totalWishes: number,
  startedAtMs: number,
  nowMs: number,
  intervalMs: number = WISH_SPOTLIGHT_INTERVAL_MS
): SpotlightWishState | null {
  if (!Number.isInteger(totalWishes) || totalWishes <= 0) {
    return null;
  }
  const safeInterval = Number.isFinite(intervalMs) && intervalMs > 0 ? intervalMs : WISH_SPOTLIGHT_INTERVAL_MS;
  const elapsedMs = Math.max(0, nowMs - startedAtMs);
  const index = Math.floor(elapsedMs / safeInterval) % totalWishes;
  const nextIndex = (index + 1) % totalWishes;
  const msIntoSlot = elapsedMs % safeInterval;
  const remainingMs = safeInterval - msIntoSlot;
  const remainingSeconds = Math.max(1, Math.ceil(remainingMs / 1000));
  const progressRatio = Math.min(1, Math.max(0, remainingMs / safeInterval));

  return {
    index,
    nextIndex,
    remainingSeconds,
    progressRatio,
    hasMultiple: totalWishes > 1,
  };
}

export const DEFAULT_SITE_CONTENT: SiteContentConfig = {
  heroTitle: 'Menyambut Tahun Baru 2027',
  heroSubtitle:
    'Satu langit kosmik, satu hitungan mundur bersama. Mari saksikan detik perayaan dan kirimkan doa terbaik dari seluruh penjuru bumi.',
  celebrationTitle: 'SELAMAT TAHUN BARU 2027!',
  celebrationMessage:
    'Tirai malam telah berganti menjadi fajar penuh harapan. Semoga kedamaian, kesehatan, dan kebahagiaan senantiasa menyertai setiap langkah Anda di tahun yang baru.',
  footerTitle: 'Doa & Harapan untuk Tahun 2027',
  footerMessage:
    'Semoga di tahun yang baru ini, setiap langkah dipenuhi kesehatan, setiap usaha diberkahi kemudahan, hati kita senantiasa diliputi ketenangan, dan kebaikan terus bertumbuh untuk keluarga, sahabat, serta seluruh penjuru dunia.',
};

export const MUSIC_TRACKS: MusicTrackOption[] = [
  {
    id: 'cosmic_anthem',
    title: 'Backsound Perayaan Kosmik',
    subtitle:
      'Iringan sinematik megah dengan dentuman hangat, pad luar angkasa luas, dan klimaks kembang api.',
  },
];

export const DEFAULT_MUSIC_CONFIG: MusicConfig = {
  enabled: true,
  trackId: 'cosmic_anthem',
};

const VALID_TRACK_IDS = new Set<MusicTrackId>(MUSIC_TRACKS.map((t) => t.id));

export function validateMusicConfig(raw: unknown): {
  ok: boolean;
  error?: string;
  config?: MusicConfig;
} {
  if (!raw || typeof raw !== 'object') {
    return { ok: false, error: 'Pengaturan lagu tidak valid.' };
  }
  const input = raw as Partial<Record<keyof MusicConfig, unknown>>;
  if (typeof input.enabled !== 'boolean') {
    return { ok: false, error: 'Status penggunaan lagu harus aktif atau nonaktif.' };
  }
  const trackId =
    typeof input.trackId === 'string' && VALID_TRACK_IDS.has(input.trackId as MusicTrackId)
      ? (input.trackId as MusicTrackId)
      : DEFAULT_MUSIC_CONFIG.trackId;

  return {
    ok: true,
    config: {
      enabled: input.enabled,
      trackId,
    },
  };
}

/**
 * Returns a normalized intensity value from 0.12 (distant countdown) up to 1.0 (imminent BOOM)
 * with a dramatic expansion surge beginning right at the 1-minute (60s) mark.
 */
export function calculateOrbIntensity(totalMs: number): number {
  if (!Number.isFinite(totalMs) || totalMs <= 0) {
    return 1;
  }

  // Final 10 seconds: explosive supernova surge from 0.80 -> 1.0
  if (totalMs <= 10_000) {
    return 0.8 + (1 - totalMs / 10_000) * 0.2;
  }
  // Final 1 minute (60s -> 10s): unmistakable dramatic growth from 0.42 -> 0.80
  if (totalMs <= 60_000) {
    return 0.42 + (1 - (totalMs - 10_000) / 50_000) * 0.38;
  }
  // Final 1 hour: calm buildup from 0.25 -> 0.42
  if (totalMs <= 3_600_000) {
    return 0.25 + (1 - (totalMs - 60_000) / 3_540_000) * 0.17;
  }
  // Final 7 days: gentle awakening from 0.12 -> 0.25
  const sevenDaysMs = 7 * 86_400_000;
  if (totalMs <= sevenDaysMs) {
    return 0.12 + (1 - (totalMs - 3_600_000) / (sevenDaysMs - 3_600_000)) * 0.13;
  }
  return 0.12;
}

export function validateSiteContent(raw: unknown): { ok: boolean; error?: string; content?: SiteContentConfig } {
  const input = (raw && typeof raw === 'object' ? raw : {}) as Partial<Record<keyof SiteContentConfig, unknown>>;
  const heroTitle = typeof input.heroTitle === 'string' ? sanitizePlainText(input.heroTitle, 80) : '';
  const heroSubtitle = typeof input.heroSubtitle === 'string' ? sanitizePlainText(input.heroSubtitle, 260) : '';
  const celebrationTitle = typeof input.celebrationTitle === 'string' ? sanitizePlainText(input.celebrationTitle, 80) : '';
  const celebrationMessage = typeof input.celebrationMessage === 'string' ? sanitizePlainText(input.celebrationMessage, 320) : '';
  const footerTitle = typeof input.footerTitle === 'string' ? sanitizePlainText(input.footerTitle, 80) : '';
  const footerMessage = typeof input.footerMessage === 'string' ? sanitizePlainText(input.footerMessage, 420) : '';

  if (heroTitle.length < 3 || celebrationTitle.length < 3) {
    return { ok: false, error: 'Judul utama dan judul perayaan minimal terdiri dari 3 karakter.' };
  }
  if (footerTitle.length < 2) {
    return { ok: false, error: 'Judul footer minimal terdiri dari 2 karakter.' };
  }

  return {
    ok: true,
    content: {
      heroTitle,
      heroSubtitle: heroSubtitle || DEFAULT_SITE_CONTENT.heroSubtitle,
      celebrationTitle,
      celebrationMessage: celebrationMessage || DEFAULT_SITE_CONTENT.celebrationMessage,
      footerTitle,
      footerMessage: footerMessage || DEFAULT_SITE_CONTENT.footerMessage,
    },
  };
}

export function getCountdownParts(targetTimeMs: number, nowMs: number): CountdownParts {
  const rawDiff = targetTimeMs - nowMs;
  if (!Number.isFinite(rawDiff) || rawDiff <= 0) {
    return {
      totalMs: 0,
      days: 0,
      hours: 0,
      minutes: 0,
      seconds: 0,
      isComplete: true,
    };
  }

  const totalSeconds = Math.ceil(rawDiff / 1000);
  const days = Math.floor(totalSeconds / 86_400);
  const hours = Math.floor((totalSeconds % 86_400) / 3_600);
  const minutes = Math.floor((totalSeconds % 3_600) / 60);
  const seconds = totalSeconds % 60;

  return {
    totalMs: rawDiff,
    days,
    hours,
    minutes,
    seconds,
    isComplete: false,
  };
}

export function determinePhase(
  nowMs: number,
  targetTimeMs: number,
  finaleStartedAtMs: number | null,
  finaleDurationMs: number = FINALE_DURATION_MS
): CelebrationPhase {
  if (finaleStartedAtMs !== null) {
    if (nowMs < finaleStartedAtMs + finaleDurationMs) {
      return 'finale';
    }
    return 'celebration';
  }

  if (nowMs < targetTimeMs) {
    return 'countdown';
  }

  const elapsed = nowMs - targetTimeMs;
  if (elapsed < finaleDurationMs) {
    return 'finale';
  }

  return 'celebration';
}

export function padTwo(value: number): string {
  return String(Math.max(0, Math.floor(value))).padStart(2, '0');
}

export function formatIndonesianDateTime(timestampMs: number, timeZone: string = 'Asia/Jakarta'): string {
  try {
    return new Intl.DateTimeFormat('id-ID', {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: false,
      timeZone,
    }).format(new Date(timestampMs));
  } catch {
    return new Date(timestampMs).toLocaleString('id-ID');
  }
}

export function formatRelativeWishTime(createdAtMs: number, nowMs: number): string {
  const diffSec = Math.max(0, Math.floor((nowMs - createdAtMs) / 1000));
  if (diffSec < 15) return 'Baru saja';
  if (diffSec < 60) return `${diffSec} detik lalu`;
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin} menit lalu`;
  const diffHour = Math.floor(diffMin / 60);
  if (diffHour < 24) return `${diffHour} jam lalu`;
  const diffDay = Math.floor(diffHour / 24);
  return `${diffDay} hari lalu`;
}

export function sanitizePlainText(input: string, maxLength: number): string {
  return input
    .replace(/\u0000/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, maxLength);
}

export interface WishValidationResult {
  ok: boolean;
  error?: string;
  sanitized?: {
    name: string;
    location: string;
    message: string;
  };
}

export function validateWishInput(
  rawName: unknown,
  rawLocation: unknown,
  rawMessage: unknown
): WishValidationResult {
  const name = typeof rawName === 'string' ? sanitizePlainText(rawName, 50) : '';
  const location = typeof rawLocation === 'string' ? sanitizePlainText(rawLocation, 40) : '';
  const message = typeof rawMessage === 'string' ? sanitizePlainText(rawMessage, 320) : '';

  if (name.length < 2) {
    return { ok: false, error: 'Nama minimal terdiri dari 2 karakter.' };
  }
  if (message.length < 3) {
    return { ok: false, error: 'Tuliskan ucapan atau harapan minimal 3 karakter.' };
  }

  return {
    ok: true,
    sanitized: {
      name,
      location,
      message,
    },
  };
}

export function upsertWishIdempotent(list: WishItem[], incoming: WishItem, maxItems = 120): WishItem[] {
  const existingIdx = list.findIndex((item) => item.id === incoming.id);
  if (existingIdx !== -1) {
    const next = [...list];
    next[existingIdx] = incoming;
    return next;
  }
  return [incoming, ...list].slice(0, maxItems);
}

export function sortWishesFeaturedFirst(list: WishItem[]): WishItem[] {
  return [...list].sort((a, b) => {
    const fa = a.featured ? 1 : 0;
    const fb = b.featured ? 1 : 0;
    if (fa !== fb) return fb - fa;
    return b.createdAtMs - a.createdAtMs;
  });
}

export function parseCustomDateTimeToMs(
  dateStr: string,
  timeStr: string,
  offset: string
): number | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) {
    return null;
  }
  if (!/^\d{2}:\d{2}(:\d{2})?$/.test(timeStr)) {
    return null;
  }
  const normalizedTime = timeStr.length === 5 ? `${timeStr}:00` : timeStr;

  if (offset === 'local') {
    const localMs = Date.parse(`${dateStr}T${normalizedTime}`);
    return Number.isFinite(localMs) ? localMs : null;
  }

  if (offset === 'Z' || /^[+-]\d{2}:\d{2}$/.test(offset)) {
    const parsed = Date.parse(`${dateStr}T${normalizedTime}${offset}`);
    return Number.isFinite(parsed) ? parsed : null;
  }

  return null;
}

export function timestampToInputParts(
  timestampMs: number,
  offset: string
): { date: string; time: string } {
  const safeMs = Number.isFinite(timestampMs) ? timestampMs : DEFAULT_TARGET_MS;
  let shiftMinutes = 0;

  if (offset === 'local') {
    shiftMinutes = -new Date(safeMs).getTimezoneOffset();
  } else if (offset === 'Z') {
    shiftMinutes = 0;
  } else {
    const match = /^([+-])(\d{2}):(\d{2})$/.exec(offset);
    if (match) {
      const sign = match[1] === '-' ? -1 : 1;
      shiftMinutes = sign * (Number(match[2]) * 60 + Number(match[3]));
    }
  }

  const shifted = new Date(safeMs + shiftMinutes * 60_000);
  const year = shifted.getUTCFullYear();
  const month = padTwo(shifted.getUTCMonth() + 1);
  const day = padTwo(shifted.getUTCDate());
  const hour = padTwo(shifted.getUTCHours());
  const minute = padTwo(shifted.getUTCMinutes());
  const second = padTwo(shifted.getUTCSeconds());

  return {
    date: `${year}-${month}-${day}`,
    time: `${hour}:${minute}:${second}`,
  };
}

export function timestampToSeparateFields(
  timestampMs: number,
  offset: string
): SeparateDateTimeParts {
  const { date, time } = timestampToInputParts(timestampMs, offset);
  const [year, month, day] = date.split('-');
  const [hour, minute, second] = time.split(':');
  return {
    day: day || '01',
    month: month || '01',
    year: year || '2027',
    hour: hour || '00',
    minute: minute || '00',
    second: second || '00',
  };
}

export function parseSeparateDateTimeFields(
  fields: SeparateDateTimeParts,
  offset: string
): { ok: true; timestampMs: number } | { ok: false; error: string } {
  const year = Number(fields.year.trim());
  const month = Number(fields.month.trim());
  const day = Number(fields.day.trim());
  const hour = Number(fields.hour.trim() === '' ? '0' : fields.hour.trim());
  const minute = Number(fields.minute.trim() === '' ? '0' : fields.minute.trim());
  const second = Number(fields.second.trim() === '' ? '0' : fields.second.trim());

  if (
    !Number.isInteger(year) ||
    !Number.isInteger(month) ||
    !Number.isInteger(day) ||
    !Number.isInteger(hour) ||
    !Number.isInteger(minute) ||
    !Number.isInteger(second)
  ) {
    return { ok: false, error: 'Semua kolom tanggal dan waktu harus berupa angka bulat.' };
  }
  if (year < 2025 || year > 2100) {
    return { ok: false, error: 'Tahun harus berada di antara 2025 sampai 2100.' };
  }
  if (month < 1 || month > 12) {
    return { ok: false, error: 'Bulan harus berada di antara 1 sampai 12.' };
  }
  if (day < 1 || day > 31) {
    return { ok: false, error: 'Tanggal harus berada di antara 1 sampai 31.' };
  }
  if (hour < 0 || hour > 23) {
    return { ok: false, error: 'Jam harus berada di antara 0 sampai 23.' };
  }
  if (minute < 0 || minute > 59) {
    return { ok: false, error: 'Menit harus berada di antara 0 sampai 59.' };
  }
  if (second < 0 || second > 59) {
    return { ok: false, error: 'Detik harus berada di antara 0 sampai 59.' };
  }

  // Verify calendar date actually exists (e.g. reject Feb 30 or Apr 31)
  const checkUtc = new Date(Date.UTC(year, month - 1, day));
  if (
    checkUtc.getUTCFullYear() !== year ||
    checkUtc.getUTCMonth() !== month - 1 ||
    checkUtc.getUTCDate() !== day
  ) {
    return { ok: false, error: 'Tanggal tersebut tidak tersedia di kalender.' };
  }

  const dateStr = `${String(year).padStart(4, '0')}-${padTwo(month)}-${padTwo(day)}`;
  const timeStr = `${padTwo(hour)}:${padTwo(minute)}:${padTwo(second)}`;
  const parsed = parseCustomDateTimeToMs(dateStr, timeStr, offset);
  if (parsed === null) {
    return { ok: false, error: 'Format zona waktu tidak valid.' };
  }
  return { ok: true, timestampMs: parsed };
}
