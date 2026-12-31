import { useEffect, useRef } from 'react';
import type { CelebrationPhase } from '../shared/types';
import { audioEngine, type FireworkShape } from '../utils/audioEngine';

interface FireworksCanvasProps {
  phase: CelebrationPhase;
  triggerId: number;
}

interface Rocket {
  x: number;
  y: number;
  vx: number;
  vy: number;
  targetY: number;
  color: string;
  shape: FireworkShape;
  trail: Array<{ x: number; y: number }>;
  scale: number;
}

interface Particle {
  x: number;
  y: number;
  prevX: number;
  prevY: number;
  vx: number;
  vy: number;
  color: string;
  alpha: number;
  decay: number;
  size: number;
  gravity: number;
  drag: number;
  twinkle: boolean;
}

interface ConfettiPiece {
  x: number;
  y: number;
  vx: number;
  vy: number;
  w: number;
  h: number;
  rot: number;
  vRot: number;
  color: string;
  swayPhase: number;
  swaySpeed: number;
}

interface FlashGlow {
  x: number;
  y: number;
  radius: number;
  color: string;
  alpha: number;
}

interface LightningBolt {
  points: Array<{ x: number; y: number }>;
  color: string;
  alpha: number;
}

const PALETTES: string[][] = [
  ['#f7e29a', '#d4af37', '#fff6d1', '#f59e0b'], // Luxury gold
  ['#e2e8f0', '#94a3b8', '#ffffff', '#67e8f9'], // Silver & cyan
  ['#c084fc', '#f472b6', '#f7e29a', '#e879f9'], // Purple, magenta, gold
  ['#fb7185', '#f97316', '#facc15', '#fff1f2'], // Crimson, orange, sun
  ['#38bdf8', '#818cf8', '#f472b6', '#f8fafc'], // Sapphire, violet, pink
  ['#f59e0b', '#ec4899', '#22d3ee', '#fde047'], // Rainbow gala
];

const SHAPES: FireworkShape[] = [
  'sphere',
  'star',
  'spiral',
  'heart',
  'ring',
  'flower',
  'lightning',
];

const CONFETTI_COLORS = [
  '#f7e29a',
  '#d4af37',
  '#e2e8f0',
  '#fb7185',
  '#38bdf8',
  '#a855f7',
  '#f97316',
  '#ec4899',
  '#22d3ee',
];

interface StarDrop {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  alpha: number;
  decay: number;
  color: string;
  phase: number;
}

const MAX_PARTICLES = 4200;

export function FireworksCanvas({ phase, triggerId }: FireworksCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const phaseRef = useRef<CelebrationPhase>(phase);
  const lastTriggerRef = useRef<number>(triggerId);
  const spawnBurstRef = useRef<((count: number, forceShape?: FireworkShape) => void) | null>(null);
  const spawnSupernovaRef = useRef<(() => void) | null>(null);
  const seedConfettiRef = useRef<((count: number, spreadFullScreen?: boolean) => void) | null>(null);

  useEffect(() => {
    phaseRef.current = phase;
    if (phase === 'finale') {
      spawnSupernovaRef.current?.();
      spawnBurstRef.current?.(8);
      seedConfettiRef.current?.(200, false);
    } else if (phase === 'celebration') {
      seedConfettiRef.current?.(140, true);
    }
  }, [phase]);

  useEffect(() => {
    if (triggerId !== lastTriggerRef.current) {
      lastTriggerRef.current = triggerId;
      if (phaseRef.current === 'finale') {
        spawnSupernovaRef.current?.();
        spawnBurstRef.current?.(12);
        seedConfettiRef.current?.(260, false);
      }
    }
  }, [triggerId]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let width = window.innerWidth;
    let height = window.innerHeight;
    let dpr = Math.min(window.devicePixelRatio || 1, 1.5);

    const resize = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();

    let rockets: Rocket[] = [];
    let particles: Particle[] = [];
    let confetti: ConfettiPiece[] = [];
    let flashes: FlashGlow[] = [];
    let bolts: LightningBolt[] = [];
    let starRain: StarDrop[] = [];
    const pendingTimeouts: number[] = [];

    const seedStarRain = (count: number) => {
      const cap = 180;
      const toAdd = Math.max(0, Math.min(count, cap - starRain.length));
      const colors = ['#fff9e6', '#f7e29a', '#fde047', '#ffffff', '#fed7aa'];
      for (let i = 0; i < toAdd; i++) {
        starRain.push({
          x: Math.random() * width,
          y: -15 - Math.random() * height * 0.65,
          vx: (Math.random() - 0.5) * 28,
          vy: 150 + Math.random() * 210,
          size: 2.2 + Math.random() * 3.4,
          alpha: 0.95,
          decay: 0.14 + Math.random() * 0.14,
          color: colors[i % colors.length],
          phase: Math.random() * Math.PI * 2,
        });
      }
    };

    const addParticle = (p: Particle) => {
      if (particles.length >= MAX_PARTICLES) {
        particles.shift();
      }
      particles.push(p);
    };

    const seedConfetti = (count: number, spreadFullScreen = false) => {
      const targetCap = phaseRef.current === 'finale' ? 320 : 140;
      const toAdd = Math.max(0, Math.min(count, targetCap - confetti.length));
      for (let i = 0; i < toAdd; i++) {
        confetti.push({
          x: Math.random() * width,
          y: spreadFullScreen ? Math.random() * height : -20 - Math.random() * height * 0.45,
          vx: (Math.random() - 0.5) * 45,
          vy: 42 + Math.random() * 88,
          w: 5 + Math.random() * 6,
          h: 3 + Math.random() * 4,
          rot: Math.random() * Math.PI * 2,
          vRot: (Math.random() - 0.5) * 7,
          color: CONFETTI_COLORS[Math.floor(Math.random() * CONFETTI_COLORS.length)],
          swayPhase: Math.random() * Math.PI * 2,
          swaySpeed: 1.5 + Math.random() * 2.4,
        });
      }
    };
    seedConfettiRef.current = seedConfetti;

    const createLightningSlash = (cx: number, cy: number, palette: string[]) => {
      const points: Array<{ x: number; y: number }> = [];
      const fromLeft = Math.random() > 0.5;
      let x = fromLeft ? width * (0.05 + Math.random() * 0.25) : width * (0.7 + Math.random() * 0.25);
      let y = Math.max(30, cy - height * 0.28);
      points.push({ x, y });

      const segments = 11;
      const endX = fromLeft ? Math.min(width - 40, cx + width * 0.25) : Math.max(40, cx - width * 0.25);
      const endY = Math.min(height * 0.85, cy + height * 0.22);

      for (let i = 1; i <= segments; i++) {
        const t = i / segments;
        x = x + (endX - x) * (1 / (segments - i + 1)) + (Math.random() - 0.5) * 85;
        y = y + (endY - y) * (1 / (segments - i + 1)) + (Math.random() - 0.5) * 28;
        points.push({ x, y });

        // Shower sparks along the bolt
        for (let s = 0; s < 10; s++) {
          const angle = Math.random() * Math.PI * 2;
          const speed = 70 + Math.random() * 260;
          addParticle({
            x,
            y,
            prevX: x,
            prevY: y,
            vx: Math.cos(angle) * speed,
            vy: Math.sin(angle) * speed,
            color: palette[s % palette.length],
            alpha: 1,
            decay: 0.9 + Math.random() * 0.7,
            size: 1.6 + Math.random() * 2.2,
            gravity: 115,
            drag: 0.95,
            twinkle: true,
          });
        }
      }

      bolts.push({
        points,
        color: palette[0],
        alpha: 1,
      });
    };

    const explodeAt = (x: number, y: number, shape: FireworkShape, scale = 1) => {
      const palette = PALETTES[Math.floor(Math.random() * PALETTES.length)];
      flashes.push({
        x,
        y,
        radius: 170 * scale,
        color: palette[0],
        alpha: 0.42,
      });

      audioEngine.playFireworkBurst(shape, phaseRef.current === 'finale' ? 0.95 : 0.45);

      if (shape === 'lightning') {
        createLightningSlash(x, y, palette);
        return;
      }

      const count =
        phaseRef.current === 'finale'
          ? Math.round((shape === 'sphere' ? 125 : 105) * scale)
          : Math.round(62 * scale);

      for (let i = 0; i < count; i++) {
        const t = (i / count) * Math.PI * 2;
        let vx = 0;
        let vy = 0;
        let baseSpeed = (130 + Math.random() * 140) * scale;

        if (shape === 'sphere') {
          const angle = Math.random() * Math.PI * 2;
          const r = 0.25 + Math.random() * 0.95;
          vx = Math.cos(angle) * baseSpeed * r;
          vy = Math.sin(angle) * baseSpeed * r;
        } else if (shape === 'star') {
          const pointsCount = i % 2 === 0 ? 5 : 7;
          const starMod = 0.48 + 0.62 * Math.abs(Math.cos(t * (pointsCount / 2)));
          baseSpeed = 240 * scale * starMod * (0.88 + Math.random() * 0.22);
          vx = Math.cos(t) * baseSpeed;
          vy = Math.sin(t) * baseSpeed;
        } else if (shape === 'spiral') {
          const arm = i % 3;
          const frac = (i / count);
          const angle = arm * ((Math.PI * 2) / 3) + frac * Math.PI * 4.5;
          const speed = (65 + frac * 260) * scale;
          vx = Math.cos(angle) * speed;
          vy = Math.sin(angle) * speed;
        } else if (shape === 'heart') {
          const hx = 16 * Math.pow(Math.sin(t), 3);
          const hy = -(13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t));
          const mult = 13.2 * scale * (0.9 + Math.random() * 0.16);
          vx = hx * mult;
          vy = hy * mult;
        } else if (shape === 'ring') {
          const wave = 1 + 0.26 * Math.sin(t * 8);
          const speed = 225 * scale * wave;
          vx = Math.cos(t) * speed;
          vy = Math.sin(t) * speed;
        } else if (shape === 'flower') {
          const petals = 6;
          const rMod = 0.38 + 0.72 * Math.abs(Math.sin(t * (petals / 2)));
          const speed = 245 * scale * rMod * (0.9 + Math.random() * 0.2);
          vx = Math.cos(t) * speed;
          vy = Math.sin(t) * speed;
        }

        addParticle({
          x,
          y,
          prevX: x,
          prevY: y,
          vx,
          vy,
          color: palette[i % palette.length],
          alpha: 1,
          decay: 0.44 + Math.random() * 0.46,
          size: shape === 'heart' || shape === 'ring' ? 2.4 + Math.random() * 1.6 : 1.7 + Math.random() * 2.2,
          gravity: shape === 'heart' ? 70 : 118,
          drag: 0.962,
          twinkle: Math.random() > 0.35,
        });
      }

      // Secondary inner burst core sparks
      for (let j = 0; j < 26; j++) {
        const a = Math.random() * Math.PI * 2;
        const sp = 40 + Math.random() * 85;
        addParticle({
          x,
          y,
          prevX: x,
          prevY: y,
          vx: Math.cos(a) * sp,
          vy: Math.sin(a) * sp,
          color: '#fff6d1',
          alpha: 1,
          decay: 0.9 + Math.random() * 0.5,
          size: 1.5,
          gravity: 90,
          drag: 0.94,
          twinkle: true,
        });
      }
    };

    const launchRocket = (forceShape?: FireworkShape) => {
      const originZones = [0.1, 0.25, 0.5, 0.75, 0.9];
      const zoneX = originZones[Math.floor(Math.random() * originZones.length)];
      const startX = width * Math.max(0.05, Math.min(0.95, zoneX + (Math.random() - 0.5) * 0.14));
      const startY = height + 10;
      const targetY = height * (0.12 + Math.random() * 0.46);
      const shape = forceShape || SHAPES[Math.floor(Math.random() * SHAPES.length)];
      const palette = PALETTES[Math.floor(Math.random() * PALETTES.length)];
      const travelTime = 0.52 + Math.random() * 0.42;

      rockets.push({
        x: startX,
        y: startY,
        vx: (Math.random() - 0.5) * 95,
        vy: -(startY - targetY) / travelTime,
        targetY,
        color: palette[0],
        shape,
        trail: [],
        scale: phaseRef.current === 'finale' ? 0.95 + Math.random() * 0.52 : 0.7 + Math.random() * 0.28,
      });

      if (Math.random() > 0.45) {
        audioEngine.playRocketWhistle();
      }
    };

    const spawnSupernova = () => {
      const cx = width * 0.5;
      const cy = height * 0.45;
      audioEngine.playSupernovaBoom();

      flashes.push({
        x: cx,
        y: cy,
        radius: Math.max(width, height) * 0.58,
        color: '#fff4c2',
        alpha: 0.88,
      });

      // Massive 360-degree golden supernova spark burst radiating straight out of the center orb!
      const supernovaColors = ['#fff9e6', '#f7e29a', '#d4af37', '#f472b6', '#67e8f9', '#c084fc'];
      for (let i = 0; i < 420; i++) {
        const angle = (i / 420) * Math.PI * 2 + (Math.random() - 0.5) * 0.08;
        const speed = 150 + Math.random() * 680;
        addParticle({
          x: cx,
          y: cy,
          prevX: cx,
          prevY: cy,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          color: supernovaColors[i % supernovaColors.length],
          alpha: 1,
          decay: 0.28 + Math.random() * 0.3,
          size: 2.4 + Math.random() * 3.2,
          gravity: 86,
          drag: 0.968,
          twinkle: true,
        });
      }
      seedStarRain(140);

      // Grand multi-wave celebratory firework volleys right after BOOM
      explodeAt(width * 0.22, height * 0.3, 'star', 1.45);
      explodeAt(width * 0.78, height * 0.3, 'star', 1.45);
      explodeAt(width * 0.5, height * 0.24, 'flower', 1.55);
      const t1 = window.setTimeout(() => {
        if (phaseRef.current !== 'finale') return;
        explodeAt(width * 0.16, height * 0.25, 'heart', 1.32);
        explodeAt(width * 0.84, height * 0.25, 'heart', 1.32);
        launchRocket('flower');
        launchRocket('star');
      }, 320);
      const t2 = window.setTimeout(() => {
        if (phaseRef.current !== 'finale') return;
        explodeAt(width * 0.36, height * 0.22, 'spiral', 1.35);
        explodeAt(width * 0.64, height * 0.22, 'spiral', 1.35);
        launchRocket('ring');
        launchRocket('flower');
        launchRocket('heart');
      }, 680);
      const t3 = window.setTimeout(() => {
        if (phaseRef.current !== 'finale') return;
        explodeAt(width * 0.5, height * 0.2, 'star', 1.55);
        explodeAt(width * 0.25, height * 0.34, 'sphere', 1.3);
        explodeAt(width * 0.75, height * 0.34, 'sphere', 1.3);
      }, 1120);
      pendingTimeouts.push(t1, t2, t3);
    };
    spawnSupernovaRef.current = spawnSupernova;

    const spawnBurst = (count: number, forceShape?: FireworkShape) => {
      for (let i = 0; i < count; i++) {
        if (i % 2 === 0) {
          const sx = width * (0.1 + Math.random() * 0.8);
          const sy = height * (0.12 + Math.random() * 0.5);
          const shape = forceShape || SHAPES[Math.floor(Math.random() * SHAPES.length)];
          explodeAt(sx, sy, shape, 1.0 + Math.random() * 0.62);
        } else {
          launchRocket(forceShape);
        }
      }
    };
    spawnBurstRef.current = spawnBurst;

    if (phaseRef.current === 'celebration') {
      seedConfetti(135, true);
    }

    let lastTime = performance.now();
    let nextLaunchAt = 0;
    let rafId = 0;
    let isCanvasClean = true;

    const frame = (now: number) => {
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;

      const activePhase = phaseRef.current;

      // Fast exit when idle in countdown mode so canvas imposes zero CPU overhead
      const hasActiveEntities =
        rockets.length > 0 ||
        particles.length > 0 ||
        confetti.length > 0 ||
        flashes.length > 0 ||
        bolts.length > 0 ||
        starRain.length > 0;

      if (activePhase === 'countdown' && !hasActiveEntities) {
        if (!isCanvasClean) {
          ctx.clearRect(0, 0, width, height);
          isCanvasClean = true;
        }
        rafId = window.requestAnimationFrame(frame);
        return;
      }
      isCanvasClean = false;

      // Clear transparently so the cosmic space background shines underneath
      ctx.clearRect(0, 0, width, height);

      // Autonomous fireworks schedule synced to phase
      if (activePhase === 'finale' && now >= nextLaunchAt) {
        const salvo = 2 + Math.floor(Math.random() * 3);
        for (let i = 0; i < salvo; i++) {
          if (Math.random() > 0.48) {
            launchRocket();
          } else {
            explodeAt(
              width * (0.08 + Math.random() * 0.84),
              height * (0.1 + Math.random() * 0.58),
              SHAPES[Math.floor(Math.random() * SHAPES.length)],
              0.9 + Math.random() * 0.65
            );
          }
        }
        if (confetti.length < 280) {
          seedConfetti(18, false);
        }
        if (starRain.length < 110) {
          seedStarRain(24);
        }
        nextLaunchAt = now + 260 + Math.random() * 300;
      } else if (activePhase === 'celebration' && now >= nextLaunchAt) {
        if (Math.random() > 0.35) {
          launchRocket();
        }
        if (confetti.length < 110) {
          seedConfetti(10, false);
        }
        nextLaunchAt = now + 2400 + Math.random() * 2100;
      }

      // Full-screen cascading golden star rain during DUARRR finale
      const nextStars: StarDrop[] = [];
      for (let i = 0; i < starRain.length; i++) {
        const s = starRain[i];
        s.phase += dt * 7;
        s.x += (s.vx + Math.sin(s.phase) * 18) * dt;
        s.y += s.vy * dt;
        s.alpha -= s.decay * dt;
        if (s.alpha <= 0.04 || s.y > height + 30) continue;

        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = s.alpha * (0.72 + Math.sin(s.phase) * 0.28);
        // Trailing golden tail
        const grad = ctx.createLinearGradient(s.x, s.y - 26, s.x, s.y);
        grad.addColorStop(0, 'rgba(247,226,154,0)');
        grad.addColorStop(1, s.color);
        ctx.strokeStyle = grad;
        ctx.lineWidth = Math.max(1.2, s.size * 0.52);
        ctx.beginPath();
        ctx.moveTo(s.x - s.vx * 0.08, s.y - 26);
        ctx.lineTo(s.x, s.y);
        ctx.stroke();

        // Crisp 4-point star head
        ctx.fillStyle = s.color;
        ctx.beginPath();
        ctx.moveTo(s.x, s.y - s.size * 1.9);
        ctx.lineTo(s.x + s.size * 0.55, s.y - s.size * 0.55);
        ctx.lineTo(s.x + s.size * 1.9, s.y);
        ctx.lineTo(s.x + s.size * 0.55, s.y + s.size * 0.55);
        ctx.lineTo(s.x, s.y + s.size * 1.9);
        ctx.lineTo(s.x - s.size * 0.55, s.y + s.size * 0.55);
        ctx.lineTo(s.x - s.size * 1.9, s.y);
        ctx.lineTo(s.x - s.size * 0.55, s.y - s.size * 0.55);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
        nextStars.push(s);
      }
      starRain = nextStars;

      // Subtle atmospheric flashes on big bursts
      const nextFlashes: FlashGlow[] = [];
      for (let i = 0; i < flashes.length; i++) {
        const f = flashes[i];
        f.alpha -= dt * 1.45;
        if (f.alpha <= 0) continue;
        const grad = ctx.createRadialGradient(f.x, f.y, 0, f.x, f.y, f.radius);
        grad.addColorStop(0, f.color);
        grad.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = f.alpha * 0.55;
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(f.x, f.y, f.radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
        nextFlashes.push(f);
      }
      flashes = nextFlashes;

      // Rising rockets with glowing trails
      const nextRockets: Rocket[] = [];
      for (let i = 0; i < rockets.length; i++) {
        const r = rockets[i];
        r.trail.push({ x: r.x, y: r.y });
        if (r.trail.length > 9) r.trail.shift();

        r.x += r.vx * dt;
        r.y += r.vy * dt;
        r.vy += 120 * dt;

        ctx.strokeStyle = r.color;
        ctx.lineWidth = 2.4;
        ctx.lineCap = 'round';
        ctx.beginPath();
        r.trail.forEach((pt, idx) => {
          if (idx === 0) ctx.moveTo(pt.x, pt.y);
          else ctx.lineTo(pt.x, pt.y);
        });
        ctx.globalAlpha = 0.75;
        ctx.stroke();

        ctx.fillStyle = '#fff9e6';
        ctx.globalAlpha = 1;
        ctx.beginPath();
        ctx.arc(r.x, r.y, 2.6, 0, Math.PI * 2);
        ctx.fill();

        if (r.y <= r.targetY || r.vy >= -40) {
          explodeAt(r.x, r.y, r.shape, r.scale);
        } else {
          nextRockets.push(r);
        }
      }
      rockets = nextRockets;

      // Lightning slash bolts
      const nextBolts: LightningBolt[] = [];
      for (let i = 0; i < bolts.length; i++) {
        const b = bolts[i];
        b.alpha -= dt * 2.1;
        if (b.alpha <= 0) continue;
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = b.alpha;
        ctx.strokeStyle = b.color;
        ctx.lineWidth = 4.5;
        ctx.lineJoin = 'round';
        ctx.beginPath();
        b.points.forEach((pt, idx) => {
          if (idx === 0) ctx.moveTo(pt.x, pt.y);
          else ctx.lineTo(pt.x, pt.y);
        });
        ctx.stroke();

        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1.7;
        ctx.stroke();
        ctx.restore();
        nextBolts.push(b);
      }
      bolts = nextBolts;

      // Burst particles with trails & additive bloom
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const nextParticles: Particle[] = [];
      for (let i = 0; i < particles.length; i++) {
        const p = particles[i];
        p.prevX = p.x;
        p.prevY = p.y;
        p.vx *= Math.pow(p.drag, dt * 60);
        p.vy *= Math.pow(p.drag, dt * 60);
        p.vy += p.gravity * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.alpha -= p.decay * dt;

        if (p.alpha <= 0.02 || p.y > height + 40) continue;

        const flicker = p.twinkle ? 0.65 + Math.random() * 0.45 : 1;
        ctx.globalAlpha = Math.max(0, p.alpha * flicker);

        ctx.strokeStyle = p.color;
        ctx.lineWidth = p.size;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(p.prevX, p.prevY);
        ctx.lineTo(p.x, p.y);
        ctx.stroke();

        nextParticles.push(p);
      }
      particles = nextParticles;
      ctx.restore();

      // Spinning falling confetti
      const nextConfetti: ConfettiPiece[] = [];
      for (let i = 0; i < confetti.length; i++) {
        const c = confetti[i];
        c.swayPhase += c.swaySpeed * dt;
        c.x += (c.vx + Math.sin(c.swayPhase) * 32) * dt;
        c.y += c.vy * dt;
        c.rot += c.vRot * dt;

        if (c.y > height + 24) {
          if (activePhase === 'celebration' || activePhase === 'finale') {
            c.y = -18;
            c.x = Math.random() * width;
            nextConfetti.push(c);
          }
          continue;
        }

        ctx.save();
        ctx.translate(c.x, c.y);
        ctx.rotate(c.rot);
        ctx.scale(1, Math.cos(c.swayPhase));
        ctx.globalAlpha = activePhase === 'finale' ? 0.92 : 0.72;
        ctx.fillStyle = c.color;
        ctx.fillRect(-c.w / 2, -c.h / 2, c.w, c.h);
        ctx.restore();
        nextConfetti.push(c);
      }
      confetti = nextConfetti;

      ctx.globalAlpha = 1;
      rafId = window.requestAnimationFrame(frame);
    };

    rafId = window.requestAnimationFrame(frame);
    window.addEventListener('resize', resize);

    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
      pendingTimeouts.forEach((id) => window.clearTimeout(id));
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      data-testid="fireworks-canvas"
      className="fixed inset-0 z-20 pointer-events-none"
      aria-hidden="true"
    />
  );
}
