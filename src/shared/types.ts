export type CelebrationPhase = 'countdown' | 'finale' | 'celebration';

export type CountdownMilestone =
  | 'normal'
  | 'hour_1'
  | 'min_30'
  | 'min_10'
  | 'min_5'
  | 'min_1'
  | 'final_10'
  | 'finale'
  | 'celebration';

export interface WishItem {
  id: string;
  name: string;
  location?: string;
  message: string;
  createdAtMs: number;
  featured?: boolean;
}

export interface SiteContentConfig {
  heroTitle: string;
  heroSubtitle: string;
  celebrationTitle: string;
  celebrationMessage: string;
  footerTitle: string;
  footerMessage: string;
}

export type MusicTrackId = 'cosmic_anthem';

export interface MusicConfig {
  enabled: boolean;
  trackId: MusicTrackId;
}

export interface MusicTrackOption {
  id: MusicTrackId;
  title: string;
  subtitle: string;
}

export interface SeparateDateTimeParts {
  day: string;
  month: string;
  year: string;
  hour: string;
  minute: string;
  second: string;
}

export interface ServerStateSnapshot {
  serverNow: number;
  visitorCount: number;
  celebrationYear: number;
  targetTimeMs: number;
  finaleStartedAtMs: number | null;
  finaleDurationMs: number;
  phase: CelebrationPhase;
  triggerId: number;
  wishes: WishItem[];
  siteContent: SiteContentConfig;
  musicConfig: MusicConfig;
}

export interface CountdownParts {
  totalMs: number;
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
  isComplete: boolean;
}

export interface AdminTargetPayload {
  targetTimeMs: number;
}

export type TimezoneOffsetOption = '+07:00' | '+08:00' | '+09:00' | 'Z' | 'local';
