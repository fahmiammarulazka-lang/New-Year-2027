import 'dotenv/config';
import express, { type Request, type Response, type NextFunction } from 'express';
import http from 'http';
import path from 'path';
import fs from 'fs';
import crypto from 'crypto';
import {
  DEFAULT_CELEBRATION_YEAR,
  DEFAULT_MUSIC_CONFIG,
  DEFAULT_SITE_CONTENT,
  DEFAULT_TARGET_MS,
  FINALE_DURATION_MS,
  applyYearToSiteContent,
  buildNewYearTargetMs,
  determinePhase,
  upsertWishIdempotent,
  validateCelebrationYear,
  validateMusicConfig,
  validateSiteContent,
  validateWishInput,
} from './src/shared/countdown.ts';
import { isValidIndonesianLocation } from './src/data/indonesiaRegions.ts';
import type {
  CelebrationPhase,
  MusicConfig,
  ServerStateSnapshot,
  SiteContentConfig,
  WishItem,
} from './src/shared/types.ts';

const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === 'production';
const isVercel = Boolean(process.env.VERCEL);

// Scrypt salt:hash verifier used when ADMIN_PIN env var is not configured.
const DEFAULT_PIN_SCRYPT =
  '095d92bbe32f4acde856f41b9dd17208:1adb27ebc5c0ef524d6c78439b9c844463cb9c7de9e66743f90b8fd8c016383f30d643125a32b28fe34b892dc2974af1385e6df8df93df583b128a5648541752';

const DATA_DIR = isVercel ? '/tmp/gema-tahun-baru-2027' : path.resolve(process.cwd(), 'data');
const STATE_FILE = path.resolve(DATA_DIR, 'state.json');

interface PersistedState {
  celebrationYear: number;
  targetTimeMs: number;
  finaleStartedAtMs: number | null;
  triggerId: number;
  wishes: WishItem[];
  siteContent: SiteContentConfig;
  musicConfig: MusicConfig;
}

const INITIAL_WISHES: WishItem[] = [];

function loadState(): PersistedState {
  try {
    if (fs.existsSync(STATE_FILE)) {
      const raw = fs.readFileSync(STATE_FILE, 'utf-8');
      const parsed = JSON.parse(raw) as Partial<PersistedState>;
      const yearCheck = validateCelebrationYear(parsed.celebrationYear);
      const celebrationYear = yearCheck.ok ? yearCheck.year : DEFAULT_CELEBRATION_YEAR;
      const targetTimeMs =
        typeof parsed.targetTimeMs === 'number' && Number.isFinite(parsed.targetTimeMs)
          ? parsed.targetTimeMs
          : buildNewYearTargetMs(celebrationYear, '+07:00');
      const finaleStartedAtMs =
        typeof parsed.finaleStartedAtMs === 'number' && Number.isFinite(parsed.finaleStartedAtMs)
          ? parsed.finaleStartedAtMs
          : null;
      const triggerId =
        typeof parsed.triggerId === 'number' && Number.isFinite(parsed.triggerId)
          ? parsed.triggerId
          : 0;
      const wishes = Array.isArray(parsed.wishes)
        ? parsed.wishes.filter(
            (item): item is WishItem =>
              Boolean(item) &&
              typeof item.id === 'string' &&
              !item.id.startsWith('seed-') &&
              typeof item.name === 'string' &&
              typeof item.message === 'string' &&
              typeof item.createdAtMs === 'number'
          )
        : [];
      const contentCheck = validateSiteContent(parsed.siteContent);
      const siteContent = contentCheck.ok && contentCheck.content
        ? contentCheck.content
        : applyYearToSiteContent(DEFAULT_SITE_CONTENT, celebrationYear);
      const musicCheck = validateMusicConfig(parsed.musicConfig);
      const musicConfig = musicCheck.ok && musicCheck.config
        ? musicCheck.config
        : { ...DEFAULT_MUSIC_CONFIG };
      return {
        celebrationYear,
        targetTimeMs,
        finaleStartedAtMs,
        triggerId,
        wishes,
        siteContent,
        musicConfig,
      };
    }
  } catch (err) {
    console.error('Failed to read persisted state, falling back to defaults:', err);
  }
  return {
    celebrationYear: DEFAULT_CELEBRATION_YEAR,
    targetTimeMs: DEFAULT_TARGET_MS,
    finaleStartedAtMs: null,
    triggerId: 0,
    wishes: [...INITIAL_WISHES],
    siteContent: { ...DEFAULT_SITE_CONTENT },
    musicConfig: { ...DEFAULT_MUSIC_CONFIG },
  };
}

let state: PersistedState = loadState();
let lastBroadcastPhase: CelebrationPhase = determinePhase(
  Date.now(),
  state.targetTimeMs,
  state.finaleStartedAtMs,
  FINALE_DURATION_MS
);

function persistState(): void {
  try {
    fs.mkdirSync(DATA_DIR, { recursive: true });
    fs.writeFileSync(STATE_FILE, JSON.stringify(state, null, 2), 'utf-8');
  } catch (err) {
    console.error('Failed to persist state:', err);
  }
}

function getSnapshot(): ServerStateSnapshot {
  const now = Date.now();
  const phase = determinePhase(now, state.targetTimeMs, state.finaleStartedAtMs, FINALE_DURATION_MS);
  return {
    serverNow: now,
    visitorCount: sseClients.size,
    celebrationYear: state.celebrationYear,
    targetTimeMs: state.targetTimeMs,
    finaleStartedAtMs: state.finaleStartedAtMs,
    finaleDurationMs: FINALE_DURATION_MS,
    phase,
    triggerId: state.triggerId,
    wishes: state.wishes,
    siteContent: state.siteContent,
    musicConfig: state.musicConfig,
  };
}

// Active SSE connections map for exact real-time global visitor presence
const sseClients = new Map<string, Response>();

function broadcastEvent(eventName: string, payload: unknown): void {
  const message = `event: ${eventName}\ndata: ${JSON.stringify(payload)}\n\n`;
  let removedAny = false;
  for (const [id, res] of sseClients.entries()) {
    if (res.writableEnded || res.destroyed) {
      sseClients.delete(id);
      removedAny = true;
      continue;
    }
    try {
      res.write(message);
    } catch {
      sseClients.delete(id);
      removedAny = true;
    }
  }
  if (removedAny && eventName !== 'presence:update') {
    broadcastPresence();
  }
}

function broadcastPresence(): void {
  broadcastEvent('presence:update', {
    visitorCount: sseClients.size,
    serverNow: Date.now(),
  });
}

// Stateless HMAC-signed admin tokens so sessions stay valid across serverless cold starts & restarts
const ADMIN_TOKEN_TTL_MS = 2 * 60 * 60 * 1000;

function getTokenSigningKey(): Buffer {
  const secretSource =
    process.env.SESSION_SECRET?.trim() ||
    `${process.env.ADMIN_PIN?.trim() || DEFAULT_PIN_SCRYPT}::gema-2027-admin-session`;
  return crypto.createHash('sha256').update(secretSource).digest();
}

function issueAdminToken(): string {
  const expiresAt = Date.now() + ADMIN_TOKEN_TTL_MS;
  const nonce = crypto.randomBytes(12).toString('hex');
  const payload = Buffer.from(JSON.stringify({ exp: expiresAt, nonce }), 'utf-8').toString('base64url');
  const signature = crypto
    .createHmac('sha256', getTokenSigningKey())
    .update(payload)
    .digest('base64url');
  return `${payload}.${signature}`;
}

function verifyAdminToken(token: string): boolean {
  const dotIdx = token.indexOf('.');
  if (dotIdx <= 0 || dotIdx === token.length - 1) return false;
  const payload = token.slice(0, dotIdx);
  const sig = token.slice(dotIdx + 1);
  if (payload.length > 256 || sig.length > 128) return false;

  const expectedSig = crypto
    .createHmac('sha256', getTokenSigningKey())
    .update(payload)
    .digest('base64url');
  const sigBuf = Buffer.from(sig, 'utf-8');
  const expectedBuf = Buffer.from(expectedSig, 'utf-8');
  if (sigBuf.length !== expectedBuf.length) return false;
  if (!crypto.timingSafeEqual(sigBuf, expectedBuf)) return false;

  try {
    const decoded = JSON.parse(Buffer.from(payload, 'base64url').toString('utf-8')) as {
      exp?: unknown;
    };
    return typeof decoded.exp === 'number' && decoded.exp > Date.now();
  } catch {
    return false;
  }
}

// Basic sliding-window rate limiter maps
const pinAttemptHistory = new Map<string, number[]>();
const wishAttemptHistory = new Map<string, number[]>();

function isRateLimited(
  store: Map<string, number[]>,
  key: string,
  maxRequests: number,
  windowMs: number
): boolean {
  const now = Date.now();
  const recent = (store.get(key) || []).filter((ts) => now - ts < windowMs);
  if (recent.length >= maxRequests) {
    store.set(key, recent);
    return true;
  }
  recent.push(now);
  store.set(key, recent);
  return false;
}

function verifyPin(candidate: string): boolean {
  const trimmed = candidate.trim();
  if (!trimmed || trimmed.length > 64) {
    return false;
  }

  const envPin = process.env.ADMIN_PIN?.trim();
  if (envPin) {
    const a = Buffer.from(trimmed, 'utf-8');
    const b = Buffer.from(envPin, 'utf-8');
    if (a.length !== b.length) {
      return false;
    }
    return crypto.timingSafeEqual(a, b);
  }

  const [salt, storedHex] = DEFAULT_PIN_SCRYPT.split(':');
  if (!salt || !storedHex) return false;
  const derived = crypto.scryptSync(trimmed, salt, 64);
  const stored = Buffer.from(storedHex, 'hex');
  if (derived.length !== stored.length) return false;
  return crypto.timingSafeEqual(derived, stored);
}

function requireAdmin(req: Request, res: Response, next: NextFunction): void {
  const authHeader = req.headers.authorization || '';
  const match = /^Bearer\s+([A-Za-z0-9_-]+\.[A-Za-z0-9_-]+)$/.exec(authHeader);
  if (!match) {
    res.status(401).json({ error: 'Sesi pengaturan tidak sah. Silakan masukkan PIN kembali.' });
    return;
  }
  if (!verifyAdminToken(match[1])) {
    res.status(401).json({ error: 'Sesi pengaturan telah berakhir. Silakan masukkan PIN kembali.' });
    return;
  }
  next();
}

function getClientIp(req: Request): string {
  const forwarded = req.headers['x-forwarded-for'];
  if (typeof forwarded === 'string' && forwarded.length > 0) {
    return forwarded.split(',')[0].trim();
  }
  return req.socket.remoteAddress || 'unknown';
}

// Authoritative server phase watcher (runs on persistent Node hosts only)
function startBackgroundTimers(): void {
  setInterval(() => {
    const now = Date.now();
    const phase = determinePhase(now, state.targetTimeMs, state.finaleStartedAtMs, FINALE_DURATION_MS);
    if (phase !== lastBroadcastPhase) {
      const previous = lastBroadcastPhase;
      lastBroadcastPhase = phase;
      if (phase === 'finale') {
        state.triggerId += 1;
        if (state.finaleStartedAtMs === null) {
          state.finaleStartedAtMs = state.targetTimeMs;
        }
        persistState();
        broadcastEvent('celebration:triggered', {
          serverNow: now,
          phase,
          targetTimeMs: state.targetTimeMs,
          finaleStartedAtMs: state.finaleStartedAtMs,
          finaleDurationMs: FINALE_DURATION_MS,
          triggerId: state.triggerId,
        });
      } else if (phase !== previous) {
        broadcastEvent('phase:changed', {
          serverNow: now,
          phase,
          targetTimeMs: state.targetTimeMs,
          finaleStartedAtMs: state.finaleStartedAtMs,
          finaleDurationMs: FINALE_DURATION_MS,
        });
      }
    }
  }, 250);

  // Periodic clock-sync heartbeat over SSE so every client stays aligned with the server clock
  setInterval(() => {
    if (sseClients.size > 0) {
      broadcastEvent('clock:sync', {
        serverNow: Date.now(),
        visitorCount: sseClients.size,
        phase: determinePhase(Date.now(), state.targetTimeMs, state.finaleStartedAtMs, FINALE_DURATION_MS),
      });
    }
  }, 15_000);
}

export function createApiApp(): express.Express {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '64kb' }));

  // Public real-time SSE stream
  app.get('/api/events', (req: Request, res: Response) => {
    res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.setHeader('X-Accel-Buffering', 'no');
    res.flushHeaders?.();

    const requestedId =
      typeof req.query.clientId === 'string' && /^[a-zA-Z0-9_-]{8,64}$/.test(req.query.clientId)
        ? req.query.clientId
        : crypto.randomUUID();

    // If the same tab reconnects with the same clientId, replace its old stream cleanly
    const existing = sseClients.get(requestedId);
    if (existing) {
      sseClients.delete(requestedId);
      try {
        existing.end();
      } catch {
        // ignore
      }
    }

    sseClients.set(requestedId, res);

    // Send initial authoritative state + assigned clientId immediately
    const snapshot = getSnapshot();
    res.write(`event: init\ndata: ${JSON.stringify({ ...snapshot, clientId: requestedId })}\n\n`);

    // Broadcast updated visitor count to everyone immediately
    broadcastPresence();

    const onDisconnect = () => {
      if (sseClients.get(requestedId) === res) {
        sseClients.delete(requestedId);
        broadcastPresence();
      }
    };

    req.on('close', onDisconnect);
    res.on('close', onDisconnect);
    res.on('error', onDisconnect);
  });

  // Instant leave beacon so closing a tab decrements online count immediately even behind proxies
  app.post('/api/presence/leave', (req: Request, res: Response) => {
    const queryId = typeof req.query.clientId === 'string' ? req.query.clientId : '';
    const bodyId = typeof req.body?.clientId === 'string' ? req.body.clientId : '';
    const clientId = queryId || bodyId;

    if (clientId && sseClients.has(clientId)) {
      const targetRes = sseClients.get(clientId);
      sseClients.delete(clientId);
      try {
        targetRes?.end();
      } catch {
        // ignore
      }
      broadcastPresence();
    }
    res.status(204).end();
  });

  app.get('/api/state', (_req: Request, res: Response) => {
    res.json(getSnapshot());
  });

  // Public wishes creation endpoint
  app.post('/api/wishes', (req: Request, res: Response) => {
    const currentPhase = determinePhase(
      Date.now(),
      state.targetTimeMs,
      state.finaleStartedAtMs,
      FINALE_DURATION_MS
    );
    if (currentPhase !== 'countdown') {
      res.status(403).json({
        error: 'Pengiriman ucapan telah ditutup karena waktu perayaan telah tiba.',
      });
      return;
    }

    const ip = getClientIp(req);
    if (isRateLimited(wishAttemptHistory, ip, 10, 60_000)) {
      res.status(429).json({
        error: 'Terlalu banyak ucapan dikirim dalam waktu singkat. Mohon tunggu sebentar.',
      });
      return;
    }

    const validation = validateWishInput(req.body?.name, req.body?.location, req.body?.message);
    if (!validation.ok || !validation.sanitized) {
      res.status(400).json({ error: validation.error || 'Data ucapan tidak valid.' });
      return;
    }

    const sanitizedLocation = validation.sanitized.location;
    if (!sanitizedLocation || !isValidIndonesianLocation(sanitizedLocation)) {
      res.status(400).json({
        error: 'Silakan pilih Provinsi dan Kabupaten/Kota asal dari daftar yang tersedia.',
      });
      return;
    }

    const newWish: WishItem = {
      id: crypto.randomUUID(),
      name: validation.sanitized.name,
      location: sanitizedLocation,
      message: validation.sanitized.message,
      createdAtMs: Date.now(),
    };

    state.wishes = upsertWishIdempotent(state.wishes, newWish, 150);
    persistState();

    broadcastEvent('wish:created', newWish);
    res.status(201).json(newWish);
  });

  // Admin PIN verification (strictly server-side)
  app.post('/api/admin/verify', (req: Request, res: Response) => {
    const ip = getClientIp(req);
    if (isRateLimited(pinAttemptHistory, ip, 8, 60_000)) {
      res.status(429).json({
        error: 'Terlalu banyak percobaan PIN. Silakan coba kembali dalam satu menit.',
      });
      return;
    }

    const candidate = typeof req.body?.pin === 'string' ? req.body.pin : '';
    if (!verifyPin(candidate)) {
      res.status(403).json({
        error: 'PIN yang dimasukkan belum sesuai. Akses pengaturan tetap terkunci.',
      });
      return;
    }

    // Clear failure bucket on valid unlock
    pinAttemptHistory.delete(ip);
    const token = issueAdminToken();

    res.json({
      token,
      expiresInMs: ADMIN_TOKEN_TTL_MS,
      state: getSnapshot(),
    });
  });

  // Admin: update custom explosion timestamp
  app.post('/api/admin/settings', requireAdmin, (req: Request, res: Response) => {
    const targetTimeMs = Number(req.body?.targetTimeMs);
    if (!Number.isFinite(targetTimeMs) || targetTimeMs < Date.UTC(2025, 0, 1) || targetTimeMs > Date.UTC(2100, 0, 1)) {
      res.status(400).json({ error: 'Format tanggal atau waktu ledakan tidak valid.' });
      return;
    }

    const now = Date.now();
    state.targetTimeMs = Math.round(targetTimeMs);

    if (state.targetTimeMs > now) {
      state.finaleStartedAtMs = null;
    } else {
      state.finaleStartedAtMs = state.targetTimeMs;
      state.triggerId += 1;
    }

    lastBroadcastPhase = determinePhase(now, state.targetTimeMs, state.finaleStartedAtMs, FINALE_DURATION_MS);
    persistState();

    const snapshot = getSnapshot();
    broadcastEvent('state:updated', snapshot);
    res.json(snapshot);
  });

  // Admin: trigger immediate grand fireworks (PERCEPATAN)
  app.post('/api/admin/trigger-now', requireAdmin, (_req: Request, res: Response) => {
    const now = Date.now();
    state.targetTimeMs = now;
    state.finaleStartedAtMs = now;
    state.triggerId += 1;
    lastBroadcastPhase = 'finale';
    persistState();

    const payload = {
      serverNow: now,
      phase: 'finale' as CelebrationPhase,
      targetTimeMs: state.targetTimeMs,
      finaleStartedAtMs: state.finaleStartedAtMs,
      finaleDurationMs: FINALE_DURATION_MS,
      triggerId: state.triggerId,
    };

    broadcastEvent('celebration:triggered', payload);
    res.json(getSnapshot());
  });

  // Admin: update celebration year globally (updates all year text + shifts target to Jan 1 of chosen year)
  app.post('/api/admin/year', requireAdmin, (req: Request, res: Response) => {
    const yearCheck = validateCelebrationYear(req.body?.year);
    if (!yearCheck.ok) {
      res.status(400).json({ error: yearCheck.error });
      return;
    }

    const offset =
      typeof req.body?.offset === 'string' &&
      (req.body.offset === 'Z' || /^[+-]\d{2}:\d{2}$/.test(req.body.offset))
        ? req.body.offset
        : '+07:00';

    const nextYear = yearCheck.year;
    const nextTargetMs = buildNewYearTargetMs(nextYear, offset);
    const updatedContent = applyYearToSiteContent(state.siteContent, nextYear);
    const contentCheck = validateSiteContent(updatedContent);

    const now = Date.now();
    state.celebrationYear = nextYear;
    state.targetTimeMs = nextTargetMs;
    if (contentCheck.ok && contentCheck.content) {
      state.siteContent = contentCheck.content;
    } else {
      state.siteContent = applyYearToSiteContent(DEFAULT_SITE_CONTENT, nextYear);
    }

    if (nextTargetMs > now) {
      state.finaleStartedAtMs = null;
    } else {
      state.finaleStartedAtMs = nextTargetMs;
      state.triggerId += 1;
    }

    lastBroadcastPhase = determinePhase(now, state.targetTimeMs, state.finaleStartedAtMs, FINALE_DURATION_MS);
    persistState();

    const snapshot = getSnapshot();
    broadcastEvent('year:updated', snapshot);
    broadcastEvent('state:updated', snapshot);
    res.json(snapshot);
  });

  // Admin: reset back to Jan 1 of the active celebration year
  app.post('/api/admin/reset', requireAdmin, (_req: Request, res: Response) => {
    const now = Date.now();
    state.targetTimeMs = buildNewYearTargetMs(state.celebrationYear, '+07:00');
    state.finaleStartedAtMs = null;
    lastBroadcastPhase = determinePhase(now, state.targetTimeMs, null, FINALE_DURATION_MS);
    persistState();

    const snapshot = getSnapshot();
    broadcastEvent('state:updated', snapshot);
    res.json(snapshot);
  });

  // Admin: edit / pin an existing wish
  app.put('/api/admin/wishes/:id', requireAdmin, (req: Request, res: Response) => {
    const id = req.params.id;
    const idx = state.wishes.findIndex((w) => w.id === id);
    if (idx === -1) {
      res.status(404).json({ error: 'Pesan tidak ditemukan.' });
      return;
    }

    const existing = state.wishes[idx];
    const hasFields =
      req.body?.name !== undefined ||
      req.body?.message !== undefined ||
      req.body?.location !== undefined;

    let updated: WishItem = { ...existing };
    if (hasFields) {
      const validation = validateWishInput(
        req.body?.name ?? existing.name,
        req.body?.location ?? existing.location ?? '',
        req.body?.message ?? existing.message
      );
      if (!validation.ok || !validation.sanitized) {
        res.status(400).json({ error: validation.error || 'Data pesan tidak valid.' });
        return;
      }
      updated = {
        ...updated,
        name: validation.sanitized.name,
        location:
          validation.sanitized.location && isValidIndonesianLocation(validation.sanitized.location)
            ? validation.sanitized.location
            : existing.location,
        message: validation.sanitized.message,
      };
    }

    if (typeof req.body?.featured === 'boolean') {
      updated.featured = req.body.featured;
    }

    state.wishes[idx] = updated;
    persistState();
    broadcastEvent('wish:updated', updated);
    res.json(updated);
  });

  // Admin: delete a single wish
  app.delete('/api/admin/wishes/:id', requireAdmin, (req: Request, res: Response) => {
    const id = req.params.id;
    state.wishes = state.wishes.filter((w) => w.id !== id);
    persistState();
    broadcastEvent('wish:deleted', { id });
    res.json({ ok: true, id });
  });

  // Admin: clear all wishes
  app.delete('/api/admin/wishes', requireAdmin, (_req: Request, res: Response) => {
    state.wishes = [];
    persistState();
    broadcastEvent('wishes:cleared', { ok: true });
    res.json({ ok: true });
  });

  // Admin: update customizable headings, celebration text, and footer prayers
  app.post('/api/admin/content', requireAdmin, (req: Request, res: Response) => {
    const check = validateSiteContent(req.body);
    if (!check.ok || !check.content) {
      res.status(400).json({ error: check.error || 'Teks tampilan tidak valid.' });
      return;
    }
    state.siteContent = check.content;
    persistState();
    broadcastEvent('content:updated', state.siteContent);
    res.json(state.siteContent);
  });

  // Admin: reset customizable text back to defaults for active celebration year
  app.post('/api/admin/content/reset', requireAdmin, (_req: Request, res: Response) => {
    state.siteContent = applyYearToSiteContent(DEFAULT_SITE_CONTENT, state.celebrationYear);
    persistState();
    broadcastEvent('content:updated', state.siteContent);
    res.json(state.siteContent);
  });

  // Admin: update background music toggle and selected song
  app.post('/api/admin/music', requireAdmin, (req: Request, res: Response) => {
    const check = validateMusicConfig(req.body);
    if (!check.ok || !check.config) {
      res.status(400).json({ error: check.error || 'Pengaturan lagu tidak valid.' });
      return;
    }
    state.musicConfig = check.config;
    persistState();
    broadcastEvent('music:updated', state.musicConfig);
    res.json(state.musicConfig);
  });

  return app;
}

async function startServer(): Promise<void> {
  const app = createApiApp();
  startBackgroundTimers();

  if (isProduction) {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use('/src/assets', express.static(path.resolve(distDir, 'src/assets')));
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.resolve(distDir, 'index.html'));
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  const httpServer = http.createServer(app);
  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`Gema Tahun Baru 2027 server listening on http://localhost:${PORT}`);
  });
}

if (!isVercel) {
  startServer().catch((err) => {
    console.error('Fatal server startup error:', err);
    process.exit(1);
  });
}
