import { useCallback, useEffect, useRef, useState } from 'react';
import { Settings } from 'lucide-react';
import { CosmicBackground } from './components/CosmicBackground';
import { FireworksCanvas } from './components/FireworksCanvas';
import { HeroSection } from './components/HeroSection';
import { GallerySection } from './components/GallerySection';
import { WishesSection } from './components/WishesSection';
import { AdminSettingsModal } from './components/AdminSettingsModal';
import { Footer } from './components/Footer';
import { TouchSparkOverlay } from './components/TouchSparkOverlay';
import { FinalTenCountdownOverlay } from './components/FinalTenCountdownOverlay';
import { audioEngine } from './utils/audioEngine';
import {
  DEFAULT_CELEBRATION_YEAR,
  DEFAULT_MUSIC_CONFIG,
  DEFAULT_SITE_CONTENT,
  DEFAULT_TARGET_MS,
  FINALE_DURATION_MS,
  determinePhase,
  getCountdownMilestone,
  getCountdownParts,
  upsertWishIdempotent,
} from './shared/countdown';
import type {
  CelebrationPhase,
  MusicConfig,
  ServerStateSnapshot,
  SiteContentConfig,
  WishItem,
} from './shared/types';
import {
  detectSystemTimezone,
  resolveTimezoneFromCoordinates,
  type ResolvedTimezoneInfo,
} from './shared/timezone';

const TIMEZONE_STORAGE_KEY = 'gema2027_timezone_pref';

export default function App() {
  const [visitorCount, setVisitorCount] = useState<number>(1);
  const [connected, setConnected] = useState<boolean>(false);
  const [celebrationYear, setCelebrationYear] = useState<number>(DEFAULT_CELEBRATION_YEAR);
  const [targetTimeMs, setTargetTimeMs] = useState<number>(DEFAULT_TARGET_MS);
  const [finaleStartedAtMs, setFinaleStartedAtMs] = useState<number | null>(null);
  const [finaleDurationMs, setFinaleDurationMs] = useState<number>(FINALE_DURATION_MS);
  const [triggerId, setTriggerId] = useState<number>(0);
  const [boomKey, setBoomKey] = useState<number>(0);
  const [isShaking, setIsShaking] = useState<boolean>(false);
  const [wishes, setWishes] = useState<WishItem[]>([]);
  const [siteContent, setSiteContent] = useState<SiteContentConfig>(DEFAULT_SITE_CONTENT);
  const [musicConfig, setMusicConfig] = useState<MusicConfig>(DEFAULT_MUSIC_CONFIG);
  const [phase, setPhase] = useState<CelebrationPhase>('countdown');
  const shakeTimerRef = useRef<number | null>(null);
  const lastFinalTickRef = useRef<number>(-1);

  // Visitor timezone: starts from saved location preference or device timezone
  const [timezoneInfo, setTimezoneInfo] = useState<ResolvedTimezoneInfo>(() => {
    try {
      const saved = window.localStorage.getItem(TIMEZONE_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved) as Partial<ResolvedTimezoneInfo>;
        if (parsed.timeZone && parsed.shortLabel && parsed.offsetOption) {
          return {
            timeZone: parsed.timeZone,
            shortLabel: parsed.shortLabel,
            offsetOption: parsed.offsetOption,
            source: parsed.source === 'geolocation' ? 'geolocation' : 'system',
          };
        }
      }
    } catch {
      // ignore storage errors
    }
    return detectSystemTimezone();
  });
  const [locationBusy, setLocationBusy] = useState<boolean>(false);
  const [locationNotice, setLocationNotice] = useState<string | null>(null);

  // Unique client connection ID for instant leave beacons on tab close
  const clientIdRef = useRef<string>(
    typeof crypto !== 'undefined' && crypto.randomUUID
      ? crypto.randomUUID()
      : `client-${Math.random().toString(36).slice(2, 12)}`
  );

  // Synchronized server clock offset (serverNow - Date.now())
  const clockOffsetRef = useRef<number>(0);
  const [syncedNow, setSyncedNow] = useState<number>(() => Date.now());
  const lastSecondRef = useRef<number>(-1);
  const [tickPulseKey, setTickPulseKey] = useState<number>(0);

  // Audio state
  const [audioEnabled, setAudioEnabled] = useState<boolean>(false);

  // Admin modal & ephemeral Bearer token held strictly in memory
  const [settingsOpen, setSettingsOpen] = useState<boolean>(false);
  const [adminToken, setAdminToken] = useState<string | null>(null);

  const applyServerSnapshot = useCallback((snapshot: ServerStateSnapshot & { clientId?: string }) => {
    if (snapshot.clientId) {
      clientIdRef.current = snapshot.clientId;
    }
    if (typeof snapshot.serverNow === 'number') {
      clockOffsetRef.current = snapshot.serverNow - Date.now();
      setSyncedNow(snapshot.serverNow);
    }
    if (typeof snapshot.visitorCount === 'number') {
      setVisitorCount(Math.max(0, snapshot.visitorCount));
    }
    if (typeof snapshot.celebrationYear === 'number' && Number.isInteger(snapshot.celebrationYear)) {
      setCelebrationYear(snapshot.celebrationYear);
    }
    setTargetTimeMs(snapshot.targetTimeMs);
    setFinaleStartedAtMs(snapshot.finaleStartedAtMs);
    setFinaleDurationMs(snapshot.finaleDurationMs || FINALE_DURATION_MS);
    setTriggerId(snapshot.triggerId || 0);
    setWishes(Array.isArray(snapshot.wishes) ? snapshot.wishes : []);
    if (snapshot.siteContent) {
      setSiteContent(snapshot.siteContent);
    }
    if (snapshot.musicConfig) {
      setMusicConfig(snapshot.musicConfig);
    }
    setPhase(snapshot.phase);
  }, []);

  const triggerCameraShake = useCallback(() => {
    if (shakeTimerRef.current !== null) {
      window.clearTimeout(shakeTimerRef.current);
    }
    setIsShaking(true);
    shakeTimerRef.current = window.setTimeout(() => {
      setIsShaking(false);
      shakeTimerRef.current = null;
    }, 520);
  }, []);

  useEffect(() => {
    return () => {
      if (shakeTimerRef.current !== null) {
        window.clearTimeout(shakeTimerRef.current);
      }
    };
  }, []);

  // Connect to real-time SSE stream with instant beacon disconnect on page exit
  useEffect(() => {
    let eventSource: EventSource | null = null;
    let reconnectTimer: number | null = null;
    let unmounted = false;

    const sendLeaveBeacon = () => {
      const id = clientIdRef.current;
      if (!id) return;
      const url = `/api/presence/leave?clientId=${encodeURIComponent(id)}`;
      if (navigator.sendBeacon) {
        navigator.sendBeacon(url);
      } else {
        fetch(url, { method: 'POST', keepalive: true }).catch(() => {});
      }
      eventSource?.close();
    };

    const connect = () => {
      if (unmounted) return;
      const url = `/api/events?clientId=${encodeURIComponent(clientIdRef.current)}`;
      eventSource = new EventSource(url);

      eventSource.addEventListener('init', (event) => {
        try {
          const data = JSON.parse((event as MessageEvent).data) as ServerStateSnapshot & {
            clientId?: string;
          };
          setConnected(true);
          applyServerSnapshot(data);
        } catch {
          // ignore
        }
      });

      eventSource.addEventListener('presence:update', (event) => {
        try {
          const data = JSON.parse((event as MessageEvent).data) as {
            visitorCount: number;
            serverNow?: number;
          };
          if (typeof data.serverNow === 'number') {
            clockOffsetRef.current = data.serverNow - Date.now();
          }
          setVisitorCount(Math.max(0, data.visitorCount));
          setConnected(true);
        } catch {
          // ignore
        }
      });

      eventSource.addEventListener('clock:sync', (event) => {
        try {
          const data = JSON.parse((event as MessageEvent).data) as {
            serverNow: number;
            visitorCount: number;
            phase: CelebrationPhase;
          };
          clockOffsetRef.current = data.serverNow - Date.now();
          setVisitorCount(Math.max(0, data.visitorCount));
          setConnected(true);
        } catch {
          // ignore
        }
      });

      eventSource.addEventListener('wish:created', (event) => {
        try {
          const incoming = JSON.parse((event as MessageEvent).data) as WishItem;
          setWishes((prev) => upsertWishIdempotent(prev, incoming, 150));
        } catch {
          // ignore
        }
      });

      eventSource.addEventListener('wish:updated', (event) => {
        try {
          const updated = JSON.parse((event as MessageEvent).data) as WishItem;
          setWishes((prev) => upsertWishIdempotent(prev, updated, 150));
        } catch {
          // ignore
        }
      });

      eventSource.addEventListener('wish:deleted', (event) => {
        try {
          const data = JSON.parse((event as MessageEvent).data) as { id: string };
          setWishes((prev) => prev.filter((item) => item.id !== data.id));
        } catch {
          // ignore
        }
      });

      eventSource.addEventListener('wishes:cleared', () => {
        setWishes([]);
      });

      eventSource.addEventListener('content:updated', (event) => {
        try {
          const updated = JSON.parse((event as MessageEvent).data) as SiteContentConfig;
          setSiteContent(updated);
        } catch {
          // ignore
        }
      });

      eventSource.addEventListener('music:updated', (event) => {
        try {
          const updated = JSON.parse((event as MessageEvent).data) as MusicConfig;
          setMusicConfig(updated);
        } catch {
          // ignore
        }
      });

      eventSource.addEventListener('celebration:triggered', (event) => {
        try {
          const data = JSON.parse((event as MessageEvent).data) as {
            serverNow: number;
            phase: CelebrationPhase;
            targetTimeMs: number;
            finaleStartedAtMs: number | null;
            finaleDurationMs: number;
            triggerId: number;
          };
          clockOffsetRef.current = data.serverNow - Date.now();
          setTargetTimeMs(data.targetTimeMs);
          setFinaleStartedAtMs(data.finaleStartedAtMs);
          setFinaleDurationMs(data.finaleDurationMs || FINALE_DURATION_MS);
          setTriggerId(data.triggerId);
          setBoomKey((k) => k + 1);
          triggerCameraShake();
          setPhase(data.phase);
        } catch {
          // ignore
        }
      });

      eventSource.addEventListener('phase:changed', (event) => {
        try {
          const data = JSON.parse((event as MessageEvent).data) as {
            serverNow: number;
            phase: CelebrationPhase;
          };
          clockOffsetRef.current = data.serverNow - Date.now();
          setPhase(data.phase);
        } catch {
          // ignore
        }
      });

      eventSource.addEventListener('year:updated', (event) => {
        try {
          const data = JSON.parse((event as MessageEvent).data) as ServerStateSnapshot;
          applyServerSnapshot(data);
        } catch {
          // ignore
        }
      });

      eventSource.addEventListener('state:updated', (event) => {
        try {
          const data = JSON.parse((event as MessageEvent).data) as ServerStateSnapshot;
          applyServerSnapshot(data);
        } catch {
          // ignore
        }
      });

      eventSource.onerror = () => {
        setConnected(false);
        eventSource?.close();
        if (!unmounted && reconnectTimer === null) {
          reconnectTimer = window.setTimeout(() => {
            reconnectTimer = null;
            connect();
          }, 2500);
        }
      };
    };

    connect();
    window.addEventListener('pagehide', sendLeaveBeacon);
    window.addEventListener('beforeunload', sendLeaveBeacon);

    return () => {
      unmounted = true;
      window.removeEventListener('pagehide', sendLeaveBeacon);
      window.removeEventListener('beforeunload', sendLeaveBeacon);
      sendLeaveBeacon();
      if (reconnectTimer !== null) {
        window.clearTimeout(reconnectTimer);
      }
    };
  }, [applyServerSnapshot]);

  // High-precision local tick anchored to server clock offset
  useEffect(() => {
    const interval = window.setInterval(() => {
      const now = Date.now() + clockOffsetRef.current;
      setSyncedNow(now);

      const nextPhase = determinePhase(now, targetTimeMs, finaleStartedAtMs, finaleDurationMs);
      setPhase((prev) => {
        if (prev !== nextPhase && nextPhase === 'finale') {
          setBoomKey((k) => k + 1);
          triggerCameraShake();
        }
        return prev !== nextPhase ? nextPhase : prev;
      });

      const parts = getCountdownParts(targetTimeMs, now);
      if (parts.seconds !== lastSecondRef.current) {
        lastSecondRef.current = parts.seconds;
        if (!parts.isComplete) {
          setTickPulseKey((k) => k + 1);
        }
      }

      // Dramatic rising-pitch tick audio strictly during final 10 -> 1 seconds
      const secTotal = parts.isComplete ? 0 : Math.ceil(parts.totalMs / 1000);
      if (nextPhase === 'countdown' && secTotal >= 1 && secTotal <= 10) {
        if (lastFinalTickRef.current !== secTotal) {
          lastFinalTickRef.current = secTotal;
          audioEngine.playFinalCountdownTick(secTotal);
        }
      } else {
        lastFinalTickRef.current = -1;
      }
    }, 100);

    return () => window.clearInterval(interval);
  }, [targetTimeMs, finaleStartedAtMs, finaleDurationMs, triggerCameraShake]);

  useEffect(() => {
    document.body.dataset.phase = phase;
    audioEngine.setMode(phase === 'countdown' ? 'ambient' : 'celebration');
  }, [phase]);

  useEffect(() => {
    document.title = `Gema Tahun Baru ${celebrationYear} — Perayaan Kosmik Waktu Nyata`;
  }, [celebrationYear]);

  useEffect(() => {
    audioEngine.setMusicConfig(musicConfig);
  }, [musicConfig]);

  const handleToggleAudio = async () => {
    const active = await audioEngine.toggle();
    setAudioEnabled(active);
  };

  const handleRequestLocation = () => {
    setLocationNotice(null);
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      const fallback = detectSystemTimezone();
      setTimezoneInfo(fallback);
      setLocationNotice(
        `Perangkat tidak mendukung akses lokasi. Menggunakan zona waktu ${fallback.shortLabel}.`
      );
      return;
    }

    setLocationBusy(true);
    navigator.geolocation.getCurrentPosition(
      (position) => {
        const systemTz = detectSystemTimezone().timeZone;
        const resolved = resolveTimezoneFromCoordinates(
          position.coords.latitude,
          position.coords.longitude,
          systemTz
        );
        setTimezoneInfo(resolved);
        try {
          window.localStorage.setItem(TIMEZONE_STORAGE_KEY, JSON.stringify(resolved));
        } catch {
          // ignore
        }
        setLocationBusy(false);
        setLocationNotice(`Zona waktu disesuaikan ke ${resolved.shortLabel} berdasarkan lokasi Anda.`);
      },
      (err) => {
        const fallback = detectSystemTimezone();
        setTimezoneInfo(fallback);
        setLocationBusy(false);
        if (err.code === err.PERMISSION_DENIED) {
          setLocationNotice(
            `Izin lokasi ditolak — memakai zona waktu perangkat (${fallback.shortLabel}).`
          );
        } else {
          setLocationNotice(
            `Lokasi belum dapat dibaca — memakai zona waktu perangkat (${fallback.shortLabel}).`
          );
        }
      },
      { enableHighAccuracy: false, timeout: 10_000, maximumAge: 300_000 }
    );
  };

  const handleSubmitWish = async (payload: {
    name: string;
    location: string;
    message: string;
  }): Promise<{ ok: boolean; error?: string }> => {
    if (phase !== 'countdown' || countdown.isComplete) {
      return {
        ok: false,
        error: 'Tulis harapan sudah ditutup karena waktu perayaan telah habis.',
      };
    }
    try {
      const response = await fetch('/api/wishes', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await response.json();
      if (!response.ok) {
        return { ok: false, error: data?.error || 'Gagal mengirim ucapan.' };
      }
      setWishes((prev) => upsertWishIdempotent(prev, data as WishItem, 150));
      return { ok: true };
    } catch {
      return { ok: false, error: 'Koneksi terputus. Silakan coba beberapa saat lagi.' };
    }
  };

  const handleVerifyPin = async (pin: string): Promise<{ ok: boolean; error?: string }> => {
    try {
      const response = await fetch('/api/admin/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ pin }),
      });
      const contentType = response.headers.get('content-type') || '';
      if (!contentType.includes('application/json')) {
        return {
          ok: false,
          error:
            'Server API verifikasi tidak tersedia di alamat hosting ini (pastikan backend /api aktif).',
        };
      }
      const data = await response.json();
      if (!response.ok) {
        return { ok: false, error: data?.error || 'PIN tidak valid.' };
      }
      setAdminToken(data.token as string);
      if (data.state) {
        applyServerSnapshot(data.state as ServerStateSnapshot);
      }
      return { ok: true };
    } catch {
      return { ok: false, error: 'Tidak dapat terhubung ke server verifikasi.' };
    }
  };

  const handleUpdateTargetTime = async (newTargetMs: number) => {
    if (!adminToken) return { ok: false, error: 'Sesi pengaturan tidak aktif.' };
    try {
      const response = await fetch('/api/admin/settings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${adminToken}` },
        body: JSON.stringify({ targetTimeMs: newTargetMs }),
      });
      const data = await response.json();
      if (response.status === 401) setAdminToken(null);
      if (!response.ok) return { ok: false, error: data?.error || 'Gagal memperbarui waktu.' };
      applyServerSnapshot(data as ServerStateSnapshot);
      return { ok: true };
    } catch {
      return { ok: false, error: 'Koneksi gagal saat menyimpan pengaturan.' };
    }
  };

  const handleUpdateYear = async (year: number, offset: string) => {
    if (!adminToken) return { ok: false, error: 'Sesi pengaturan tidak aktif.' };
    try {
      const response = await fetch('/api/admin/year', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${adminToken}` },
        body: JSON.stringify({ year, offset }),
      });
      const data = await response.json();
      if (response.status === 401) setAdminToken(null);
      if (!response.ok) return { ok: false, error: data?.error || 'Gagal mengganti tahun.' };
      applyServerSnapshot(data as ServerStateSnapshot);
      return { ok: true };
    } catch {
      return { ok: false, error: 'Koneksi gagal saat mengganti tahun perayaan.' };
    }
  };

  const handleTriggerNow = async () => {
    if (!adminToken) return { ok: false, error: 'Sesi pengaturan tidak aktif.' };
    try {
      const response = await fetch('/api/admin/trigger-now', {
        method: 'POST',
        headers: { Authorization: `Bearer ${adminToken}` },
      });
      const data = await response.json();
      if (response.status === 401) setAdminToken(null);
      if (!response.ok) return { ok: false, error: data?.error || 'Gagal memicu perayaan.' };
      setBoomKey((k) => k + 1);
      triggerCameraShake();
      applyServerSnapshot(data as ServerStateSnapshot);
      return { ok: true };
    } catch {
      return { ok: false, error: 'Koneksi gagal saat memicu kembang api.' };
    }
  };

  const handleResetDefault = async () => {
    if (!adminToken) return { ok: false, error: 'Sesi pengaturan tidak aktif.' };
    try {
      const response = await fetch('/api/admin/reset', {
        method: 'POST',
        headers: { Authorization: `Bearer ${adminToken}` },
      });
      const data = await response.json();
      if (response.status === 401) setAdminToken(null);
      if (!response.ok) return { ok: false, error: data?.error || 'Gagal mengatur ulang waktu.' };
      applyServerSnapshot(data as ServerStateSnapshot);
      return { ok: true };
    } catch {
      return { ok: false, error: 'Koneksi gagal saat mengatur ulang waktu.' };
    }
  };

  const handleEditWish = async (
    id: string,
    payload: { name?: string; location?: string; message?: string; featured?: boolean }
  ) => {
    if (!adminToken) return { ok: false, error: 'Sesi pengaturan tidak aktif.' };
    try {
      const response = await fetch(`/api/admin/wishes/${encodeURIComponent(id)}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${adminToken}` },
        body: JSON.stringify(payload),
      });
      const data = await response.json();
      if (response.status === 401) setAdminToken(null);
      if (!response.ok) return { ok: false, error: data?.error || 'Gagal mengubah pesan.' };
      setWishes((prev) => upsertWishIdempotent(prev, data as WishItem, 150));
      return { ok: true };
    } catch {
      return { ok: false, error: 'Koneksi gagal saat memperbarui pesan.' };
    }
  };

  const handleDeleteWish = async (id: string) => {
    if (!adminToken) return;
    try {
      const response = await fetch(`/api/admin/wishes/${encodeURIComponent(id)}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${adminToken}` },
      });
      if (response.ok) {
        setWishes((prev) => prev.filter((item) => item.id !== id));
      }
    } catch {
      // ignore
    }
  };

  const handleClearAllWishes = async () => {
    if (!adminToken) return { ok: false, error: 'Sesi pengaturan tidak aktif.' };
    try {
      const response = await fetch('/api/admin/wishes', {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${adminToken}` },
      });
      if (response.status === 401) setAdminToken(null);
      if (!response.ok) return { ok: false, error: 'Gagal menghapus semua pesan.' };
      setWishes([]);
      return { ok: true };
    } catch {
      return { ok: false, error: 'Koneksi gagal saat menghapus semua pesan.' };
    }
  };

  const handleUpdateContent = async (content: SiteContentConfig) => {
    if (!adminToken) return { ok: false, error: 'Sesi pengaturan tidak aktif.' };
    try {
      const response = await fetch('/api/admin/content', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${adminToken}` },
        body: JSON.stringify(content),
      });
      const data = await response.json();
      if (response.status === 401) setAdminToken(null);
      if (!response.ok) return { ok: false, error: data?.error || 'Gagal menyimpan teks.' };
      setSiteContent(data as SiteContentConfig);
      return { ok: true };
    } catch {
      return { ok: false, error: 'Koneksi gagal saat menyimpan teks.' };
    }
  };

  const handleResetContent = async () => {
    if (!adminToken) return { ok: false, error: 'Sesi pengaturan tidak aktif.' };
    try {
      const response = await fetch('/api/admin/content/reset', {
        method: 'POST',
        headers: { Authorization: `Bearer ${adminToken}` },
      });
      const data = await response.json();
      if (response.status === 401) setAdminToken(null);
      if (!response.ok) return { ok: false, error: 'Gagal mengembalikan teks.' };
      setSiteContent(data as SiteContentConfig);
      return { ok: true };
    } catch {
      return { ok: false, error: 'Koneksi gagal saat mengembalikan teks.' };
    }
  };

  const handleUpdateMusic = async (config: MusicConfig) => {
    if (!adminToken) return { ok: false, error: 'Sesi pengaturan tidak aktif.' };
    try {
      const response = await fetch('/api/admin/music', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${adminToken}` },
        body: JSON.stringify(config),
      });
      const data = await response.json();
      if (response.status === 401) setAdminToken(null);
      if (!response.ok) return { ok: false, error: data?.error || 'Gagal menyimpan pilihan lagu.' };
      setMusicConfig(data as MusicConfig);
      return { ok: true };
    } catch {
      return { ok: false, error: 'Koneksi gagal saat menyimpan pilihan lagu.' };
    }
  };

  const countdown = getCountdownParts(targetTimeMs, syncedNow);
  const isCelebrating = phase === 'finale' || phase === 'celebration';
  const milestone = getCountdownMilestone(countdown.totalMs, phase);
  const isFinalTen = milestone === 'final_10';
  const finalTenSeconds = isFinalTen ? Math.min(10, Math.max(1, Math.ceil(countdown.totalMs / 1000))) : 0;

  return (
    <div
      data-milestone={milestone}
      data-final-ten={isFinalTen ? 'true' : 'false'}
      data-celebration-year={String(celebrationYear)}
      className={`relative min-h-[100dvh] w-full overflow-x-clip ${
        isShaking ? 'animate-camera-shake' : ''
      }`}
    >
      {/* Pure transparent cosmic galaxy stays 100% visible through all stages including final 10-1 */}
      <CosmicBackground />
      <FireworksCanvas phase={phase} triggerId={triggerId} />

      {/* Minimal fixed corner controls — smoothly fade & hide completely during final 10-1 fullscreen */}
      <div
        aria-hidden={isFinalTen}
        className={`pointer-events-none fixed inset-x-0 top-0 z-40 flex items-center justify-between px-4 py-4 transition-all duration-700 sm:px-6 sm:py-5 ${
          isFinalTen ? 'scale-105 opacity-0 invisible' : 'scale-100 opacity-100 visible'
        }`}
      >
        <div
          className="pointer-events-auto inline-flex min-h-[40px] items-center gap-2.5 rounded-full border border-emerald-400/25 bg-[#0a1026]/58 px-3.5 py-1.5 text-xs text-slate-100 shadow-[0_8px_24px_rgba(4,7,20,0.45)] backdrop-blur-md sm:px-4 sm:text-sm"
          role="status"
          aria-live="polite"
          aria-label={`${visitorCount} pengunjung sedang aktif di halaman ini`}
        >
          <span
            className="relative flex h-2.5 w-2.5 shrink-0 items-center justify-center"
            aria-hidden="true"
          >
            <span
              className={`absolute inline-flex h-full w-full rounded-full ${
                connected ? 'animate-live-beacon bg-emerald-400' : 'bg-amber-400/60'
              }`}
            />
            <span
              className={`relative inline-flex h-2 w-2 rounded-full ${
                connected
                  ? 'bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.9)]'
                  : 'bg-amber-400'
              }`}
            />
          </span>
          <span className="whitespace-nowrap font-medium tabular-nums">
            <strong data-testid="visitor-count" className="font-semibold text-white">
              {visitorCount}
            </strong>{' '}
            <span className="text-slate-300/90">sedang online</span>
          </span>
        </div>

        <button
          type="button"
          onClick={() => setSettingsOpen(true)}
          aria-label="Buka pengaturan waktu perayaan"
          className="animate-gold-gear pointer-events-auto flex h-11 w-11 items-center justify-center rounded-full border border-[#f7e29a]/55 bg-[#0a1026]/65 text-[#f7e29a] backdrop-blur-md transition-transform duration-200 hover:scale-105 hover:border-[#fff6d1] hover:bg-[#d4af37]/20 active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#fff6d1] cursor-pointer"
        >
          <Settings className="h-5 w-5" aria-hidden="true" />
        </button>
      </div>

      {/* Main page content — smoothly zooms & fades away leaving ONLY the transparent galaxy + 10-1 number */}
      <div
        aria-hidden={isFinalTen}
        className={`transition-all duration-700 ${
          isFinalTen
            ? 'pointer-events-none scale-105 opacity-0 invisible'
            : 'scale-100 opacity-100 visible'
        }`}
      >
        <main className="relative z-10">
          <HeroSection
            phase={phase}
            milestone={milestone}
            celebrationYear={celebrationYear}
            countdown={countdown}
            targetTimeMs={targetTimeMs}
            audioEnabled={audioEnabled}
            musicConfig={musicConfig}
            onToggleAudio={handleToggleAudio}
            tickPulseKey={tickPulseKey}
            siteContent={siteContent}
            boomKey={boomKey}
            timezoneInfo={timezoneInfo}
            locationBusy={locationBusy}
            locationNotice={locationNotice}
            onRequestLocation={handleRequestLocation}
            wishes={wishes}
            serverNow={syncedNow}
            finaleStartedAtMs={finaleStartedAtMs}
          />

          {isCelebrating ? (
            <>
              <WishesSection
                wishes={wishes}
                serverNow={syncedNow}
                phase={phase}
                celebrationYear={celebrationYear}
                isClosed={true}
                adminToken={adminToken}
                onSubmitWish={handleSubmitWish}
                onDeleteWish={handleDeleteWish}
              />
              <GallerySection celebrationYear={celebrationYear} />
            </>
          ) : (
            <>
              <GallerySection celebrationYear={celebrationYear} />
              <WishesSection
                wishes={wishes}
                serverNow={syncedNow}
                phase={phase}
                celebrationYear={celebrationYear}
                isClosed={countdown.isComplete}
                adminToken={adminToken}
                onSubmitWish={handleSubmitWish}
                onDeleteWish={handleDeleteWish}
              />
            </>
          )}
        </main>

        <Footer siteContent={siteContent} celebrationYear={celebrationYear} />
      </div>

      {/* Full-screen transparent galaxy 10 -> 1 overlay */}
      <FinalTenCountdownOverlay secondsLeft={finalTenSeconds} visible={isFinalTen} />

      <AdminSettingsModal
        isOpen={settingsOpen && !isFinalTen}
        onClose={() => setSettingsOpen(false)}
        adminToken={adminToken}
        celebrationYear={celebrationYear}
        targetTimeMs={targetTimeMs}
        serverNow={syncedNow}
        phase={phase}
        wishes={wishes}
        siteContent={siteContent}
        musicConfig={musicConfig}
        timezoneInfo={timezoneInfo}
        onVerifyPin={handleVerifyPin}
        onLogout={() => setAdminToken(null)}
        onUpdateYear={handleUpdateYear}
        onUpdateTargetTime={handleUpdateTargetTime}
        onTriggerNow={handleTriggerNow}
        onResetDefault={handleResetDefault}
        onUpdateMusic={handleUpdateMusic}
        onEditWish={handleEditWish}
        onDeleteWish={handleDeleteWish}
        onClearAllWishes={handleClearAllWishes}
        onUpdateContent={handleUpdateContent}
        onResetContent={handleResetContent}
      />

      <TouchSparkOverlay isCelebrating={isCelebrating} />
    </div>
  );
}
