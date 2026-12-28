import type { TimezoneOffsetOption } from './types';

export interface ResolvedTimezoneInfo {
  timeZone: string;
  shortLabel: string;
  offsetOption: TimezoneOffsetOption;
  source: 'system' | 'geolocation';
}

const KNOWN_LABELS: Record<string, { shortLabel: string; offsetOption: TimezoneOffsetOption }> = {
  'Asia/Jakarta': { shortLabel: 'WIB', offsetOption: '+07:00' },
  'Asia/Pontianak': { shortLabel: 'WIB', offsetOption: '+07:00' },
  'Asia/Makassar': { shortLabel: 'WITA', offsetOption: '+08:00' },
  'Asia/Ujung_Pandang': { shortLabel: 'WITA', offsetOption: '+08:00' },
  'Asia/Jayapura': { shortLabel: 'WIT', offsetOption: '+09:00' },
  'UTC': { shortLabel: 'UTC', offsetOption: 'Z' },
  'Etc/UTC': { shortLabel: 'UTC', offsetOption: 'Z' },
};

export function detectSystemTimezone(): ResolvedTimezoneInfo {
  let tz = 'Asia/Jakarta';
  try {
    const resolved = Intl.DateTimeFormat().resolvedOptions().timeZone;
    if (resolved && typeof resolved === 'string') {
      tz = resolved;
    }
  } catch {
    tz = 'Asia/Jakarta';
  }
  return buildTimezoneInfo(tz, 'system');
}

export function buildTimezoneInfo(
  timeZone: string,
  source: 'system' | 'geolocation'
): ResolvedTimezoneInfo {
  const known = KNOWN_LABELS[timeZone];
  if (known) {
    return {
      timeZone,
      shortLabel: known.shortLabel,
      offsetOption: known.offsetOption,
      source,
    };
  }

  let shortLabel = timeZone;
  try {
    const parts = new Intl.DateTimeFormat('en-US', {
      timeZone,
      timeZoneName: 'short',
    }).formatToParts(new Date());
    const tzPart = parts.find((p) => p.type === 'timeZoneName')?.value;
    if (tzPart) {
      shortLabel = tzPart.replace('GMT', 'UTC');
    }
  } catch {
    shortLabel = 'Lokal';
  }

  return {
    timeZone,
    shortLabel,
    offsetOption: 'local',
    source,
  };
}

/**
 * Resolves the visitor's timezone from geographic coordinates.
 * Provides accurate WIB / WITA / WIT boundaries across Indonesia and
 * falls back cleanly to longitude-based offset zones outside Indonesia.
 */
export function resolveTimezoneFromCoordinates(
  latitude: number,
  longitude: number,
  fallbackSystemTimeZone?: string
): ResolvedTimezoneInfo {
  // Check Indonesia geographic bounding box
  const inIndonesia =
    latitude >= -11.5 && latitude <= 6.5 && longitude >= 94.0 && longitude <= 142.0;

  if (inIndonesia) {
    // WIT (UTC+9): Maluku, North Maluku, Papua, West/Central/Southwest/Highland/South Papua
    // Exclude North Sulawesi (Manado/Minahasa ~124.8-125.2E, lat > 0.2) which is WITA.
    if (longitude >= 125.3 || (longitude >= 124.8 && latitude < 0.0)) {
      return {
        timeZone: 'Asia/Jayapura',
        shortLabel: 'WIT',
        offsetOption: '+09:00',
        source: 'geolocation',
      };
    }

    // WITA (UTC+8): Bali, NTB, NTT, South/East/North Kalimantan, Sulawesi, Gorontalo
    const isBaliOrNusaTenggara = latitude <= -7.8 && longitude >= 114.43;
    const isCentralEastIndonesia = longitude >= 115.6;
    const isNorthSulawesiOrGorontalo = latitude >= 0.0 && longitude >= 119.0;
    const isSouthKalimantan = latitude <= -1.2 && longitude >= 114.45;
    if (
      isBaliOrNusaTenggara ||
      isCentralEastIndonesia ||
      isNorthSulawesiOrGorontalo ||
      isSouthKalimantan
    ) {
      return {
        timeZone: 'Asia/Makassar',
        shortLabel: 'WITA',
        offsetOption: '+08:00',
        source: 'geolocation',
      };
    }

    // WIB (UTC+7): Sumatra, Java, Madura, West & Central Kalimantan
    return {
      timeZone: 'Asia/Jakarta',
      shortLabel: 'WIB',
      offsetOption: '+07:00',
      source: 'geolocation',
    };
  }

  // Outside Indonesia: prefer device IANA timezone if available (preserves DST rules accurately)
  if (fallbackSystemTimeZone) {
    return buildTimezoneInfo(fallbackSystemTimeZone, 'geolocation');
  }

  const approxHours = Math.max(-12, Math.min(14, Math.round(longitude / 15)));
  const etcZone = approxHours === 0 ? 'Etc/UTC' : `Etc/GMT${approxHours > 0 ? '-' : '+'}${Math.abs(approxHours)}`;
  const shortLabel = approxHours === 0 ? 'UTC' : `UTC${approxHours > 0 ? '+' : ''}${approxHours}`;
  return {
    timeZone: etcZone,
    shortLabel,
    offsetOption: 'local',
    source: 'geolocation',
  };
}
