import { useEffect, useRef } from 'react';
import { audioEngine, type FireworkShape } from '../utils/audioEngine';

interface TouchSparkOverlayProps {
  isCelebrating: boolean;
}

interface TouchRipple {
  x: number;
  y: number;
  radius: number;
  maxRadius: number;
  alpha: number;
  color: string;
  lineWidth: number;
}

interface TouchSpark {
  x: number;
  y: number;
  prevX: number;
  prevY: number;
  vx: number;
  vy: number;
  size: number;
  alpha: number;
  decay: number;
  color: string;
  diamond: boolean;
  trail: boolean;
  gravity: number;
  drag: number;
  rotation: number;
  vRot: number;
}

interface TouchFlash {
  x: number;
  y: number;
  radius: number;
  color: string;
  alpha: number;
}

const SPARK_COLORS = ['#fff9e6', '#f7e29a', '#d4af37', '#f472b6', '#67e8f9', '#e2e8f0'];

const FIREWORK_PALETTES: string[][] = [
  ['#fff6d1', '#f7e29a', '#d4af37', '#f59e0b'], // Royal gold
  ['#f472b6', '#c084fc', '#fff6d1', '#e879f9'], // Magenta violet gold
  ['#67e8f9', '#38bdf8', '#f8fafc', '#f7e29a'], // Cyan sapphire champagne
  ['#fb7185', '#f97316', '#fde047', '#fff1f2'], // Coral amber sun
];

const MINI_SHAPES: FireworkShape[] = ['sphere', 'star', 'ring', 'flower', 'heart'];

function drawDiamond(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
  rotation: number,
  color: string,
  alpha: number
) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rotation);
  ctx.globalAlpha = Math.max(0, alpha);
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(0, -size * 1.45);
  ctx.lineTo(size * 0.36, -size * 0.36);
  ctx.lineTo(size * 1.45, 0);
  ctx.lineTo(size * 0.36, size * 0.36);
  ctx.lineTo(0, size * 1.45);
  ctx.lineTo(-size * 0.36, size * 0.36);
  ctx.lineTo(-size * 1.45, 0);
  ctx.lineTo(-size * 0.36, -size * 0.36);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

export function TouchSparkOverlay({ isCelebrating }: TouchSparkOverlayProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const isCelebratingRef = useRef<boolean>(isCelebrating);

  useEffect(() => {
    isCelebratingRef.current = isCelebrating;
  }, [isCelebrating]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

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

    let ripples: TouchRipple[] = [];
    let sparks: TouchSpark[] = [];
    let flashes: TouchFlash[] = [];
    let rafId: number | null = null;
    let lastFrameTime = performance.now();
    let isPointerDown = false;
    let lastTrailAt = 0;

    const MAX_SPARKS = 420;

    const addSpark = (spark: TouchSpark) => {
      if (sparks.length >= MAX_SPARKS) {
        sparks.shift();
      }
      sparks.push(spark);
    };

    const spawnCosmicTap = (x: number, y: number) => {
      ripples.push({
        x,
        y,
        radius: 6,
        maxRadius: prefersReducedMotion ? 44 : 74,
        alpha: 0.95,
        color: '#fff6d1',
        lineWidth: 2.2,
      });

      if (prefersReducedMotion) return;

      ripples.push({
        x,
        y,
        radius: 2,
        maxRadius: 52,
        alpha: 0.72,
        color: '#f7e29a',
        lineWidth: 1.4,
      });

      flashes.push({
        x,
        y,
        radius: 36,
        color: '#f7e29a',
        alpha: 0.75,
      });

      const count = 14;
      for (let i = 0; i < count; i++) {
        const angle = (i / count) * Math.PI * 2 + (Math.random() - 0.5) * 0.35;
        const speed = 55 + Math.random() * 115;
        addSpark({
          x,
          y,
          prevX: x,
          prevY: y,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed - 18,
          size: i % 3 === 0 ? 3.2 + Math.random() * 2.2 : 1.8 + Math.random() * 1.6,
          alpha: 1,
          decay: 1.45 + Math.random() * 0.7,
          color: SPARK_COLORS[i % SPARK_COLORS.length],
          diamond: i % 3 === 0,
          trail: false,
          gravity: 88,
          drag: 0.92,
          rotation: Math.random() * Math.PI,
          vRot: (Math.random() - 0.5) * 6,
        });
      }
    };

    const spawnFireworkTap = (x: number, y: number) => {
      const palette = FIREWORK_PALETTES[Math.floor(Math.random() * FIREWORK_PALETTES.length)];
      const shape = MINI_SHAPES[Math.floor(Math.random() * MINI_SHAPES.length)];

      // Trigger celebratory burst sound safely (only sounds if audio already unlocked)
      try {
        audioEngine.playFireworkBurst(shape, 0.52);
      } catch {
        // Ignore audio errors if blocked before user gesture
      }

      ripples.push({
        x,
        y,
        radius: 8,
        maxRadius: prefersReducedMotion ? 56 : 118,
        alpha: 1,
        color: '#fff6d1',
        lineWidth: 3.0,
      });

      if (prefersReducedMotion) return;

      ripples.push({
        x,
        y,
        radius: 4,
        maxRadius: 86,
        alpha: 0.85,
        color: palette[0],
        lineWidth: 2.0,
      });

      flashes.push({
        x,
        y,
        radius: 78,
        color: palette[0],
        alpha: 0.95,
      });

      // Primary shaped New Year firework streak burst
      const count = 34;
      for (let i = 0; i < count; i++) {
        const t = (i / count) * Math.PI * 2;
        let vx = 0;
        let vy = 0;

        if (shape === 'star') {
          const mod = 0.5 + 0.6 * Math.abs(Math.cos(t * 2.5));
          const speed = (145 + Math.random() * 55) * mod;
          vx = Math.cos(t) * speed;
          vy = Math.sin(t) * speed;
        } else if (shape === 'heart') {
          const hx = 16 * Math.pow(Math.sin(t), 3);
          const hy = -(13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t));
          const mult = 7.4 + Math.random() * 1.4;
          vx = hx * mult;
          vy = hy * mult;
        } else if (shape === 'flower') {
          const mod = 0.45 + 0.68 * Math.abs(Math.sin(t * 3));
          const speed = (150 + Math.random() * 48) * mod;
          vx = Math.cos(t) * speed;
          vy = Math.sin(t) * speed;
        } else if (shape === 'ring') {
          const wave = 1 + 0.2 * Math.sin(t * 8);
          const speed = 150 * wave;
          vx = Math.cos(t) * speed;
          vy = Math.sin(t) * speed;
        } else {
          const angle = t + (Math.random() - 0.5) * 0.2;
          const speed = 85 + Math.random() * 145;
          vx = Math.cos(angle) * speed;
          vy = Math.sin(angle) * speed;
        }

        addSpark({
          x,
          y,
          prevX: x,
          prevY: y,
          vx,
          vy,
          size: 2.0 + Math.random() * 1.8,
          alpha: 1,
          decay: 0.95 + Math.random() * 0.55,
          color: palette[i % palette.length],
          diamond: false,
          trail: true,
          gravity: shape === 'heart' ? 72 : 128,
          drag: 0.955,
          rotation: 0,
          vRot: 0,
        });
      }

      // Sparkling golden diamond embers at the heart of the burst
      for (let j = 0; j < 8; j++) {
        const a = Math.random() * Math.PI * 2;
        const speed = 35 + Math.random() * 95;
        addSpark({
          x,
          y,
          prevX: x,
          prevY: y,
          vx: Math.cos(a) * speed,
          vy: Math.sin(a) * speed - 20,
          size: 3.4 + Math.random() * 2.0,
          alpha: 1,
          decay: 1.05 + Math.random() * 0.45,
          color: j % 2 === 0 ? '#fff9e6' : '#f7e29a',
          diamond: true,
          trail: false,
          gravity: 90,
          drag: 0.94,
          rotation: Math.random() * Math.PI,
          vRot: (Math.random() - 0.5) * 7,
        });
      }
    };

    const spawnTrailAt = (x: number, y: number) => {
      if (prefersReducedMotion) return;
      const celebrating = isCelebratingRef.current;
      const count = celebrating ? 4 : 2;
      const palette = celebrating
        ? FIREWORK_PALETTES[Math.floor(Math.random() * FIREWORK_PALETTES.length)]
        : SPARK_COLORS;

      for (let i = 0; i < count; i++) {
        addSpark({
          x: x + (Math.random() - 0.5) * (celebrating ? 12 : 8),
          y: y + (Math.random() - 0.5) * (celebrating ? 12 : 8),
          prevX: x,
          prevY: y,
          vx: (Math.random() - 0.5) * (celebrating ? 95 : 34),
          vy: celebrating ? -24 + Math.random() * 55 : -12 - Math.random() * 28,
          size: celebrating ? 2.2 + Math.random() * 1.4 : i === 0 ? 2.6 : 1.7,
          alpha: 0.95,
          decay: celebrating ? 1.5 + Math.random() * 0.6 : 2.1 + Math.random() * 0.6,
          color: palette[Math.floor(Math.random() * palette.length)],
          diamond: i === 0,
          trail: celebrating && i > 0,
          gravity: celebrating ? 115 : 88,
          drag: 0.94,
          rotation: Math.random() * Math.PI,
          vRot: (Math.random() - 0.5) * 5,
        });
      }
    };

    const renderFrame = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - lastFrameTime) / 1000));
      lastFrameTime = now;

      ctx.clearRect(0, 0, width, height);

      // Central tap / explosion flash
      const nextFlashes: TouchFlash[] = [];
      for (let i = 0; i < flashes.length; i++) {
        const f = flashes[i];
        f.alpha -= dt * 3.1;
        f.radius += dt * 70;
        if (f.alpha <= 0.02) continue;

        const grad = ctx.createRadialGradient(f.x, f.y, 0, f.x, f.y, f.radius);
        grad.addColorStop(0, `rgba(255, 250, 224, ${(f.alpha * 0.72).toFixed(3)})`);
        grad.addColorStop(0.45, f.color);
        grad.addColorStop(1, 'rgba(4, 7, 20, 0)');
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = Math.max(0, f.alpha * 0.62);
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(f.x, f.y, f.radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
        nextFlashes.push(f);
      }
      flashes = nextFlashes;

      // Expanding shockwave / ripple rings
      const nextRipples: TouchRipple[] = [];
      for (let i = 0; i < ripples.length; i++) {
        const r = ripples[i];
        r.radius += (r.maxRadius - r.radius) * Math.min(1, dt * 6.8) + 36 * dt;
        r.alpha -= dt * 1.9;
        if (r.alpha <= 0.02 || r.radius >= r.maxRadius + 10) continue;

        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = Math.max(0, r.alpha);
        ctx.strokeStyle = r.color;
        ctx.lineWidth = Math.max(0.8, r.lineWidth * r.alpha);
        ctx.beginPath();
        ctx.arc(r.x, r.y, r.radius, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
        nextRipples.push(r);
      }
      ripples = nextRipples;

      // Radiating firework streaks, diamond stars & sparks
      const nextSparks: TouchSpark[] = [];
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (let i = 0; i < sparks.length; i++) {
        const s = sparks[i];
        s.prevX = s.x;
        s.prevY = s.y;
        s.vx *= Math.pow(s.drag, dt * 60);
        s.vy *= Math.pow(s.drag, dt * 60);
        s.vy += s.gravity * dt;
        s.x += s.vx * dt;
        s.y += s.vy * dt;
        s.rotation += s.vRot * dt;
        s.alpha -= s.decay * dt;

        if (s.alpha <= 0.02) continue;

        if (s.diamond) {
          drawDiamond(ctx, s.x, s.y, s.size, s.rotation, s.color, s.alpha);
        } else if (s.trail) {
          ctx.globalAlpha = Math.max(0, s.alpha);
          ctx.strokeStyle = s.color;
          ctx.lineWidth = s.size;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(s.prevX, s.prevY);
          ctx.lineTo(s.x, s.y);
          ctx.stroke();
        } else {
          ctx.globalAlpha = Math.max(0, s.alpha);
          ctx.fillStyle = s.color;
          ctx.beginPath();
          ctx.arc(s.x, s.y, s.size, 0, Math.PI * 2);
          ctx.fill();
        }
        nextSparks.push(s);
      }
      ctx.restore();
      sparks = nextSparks;

      if (ripples.length > 0 || sparks.length > 0 || flashes.length > 0) {
        rafId = window.requestAnimationFrame(renderFrame);
      } else {
        ctx.clearRect(0, 0, width, height);
        rafId = null;
      }
    };

    const ensureLoop = () => {
      if (rafId === null) {
        lastFrameTime = performance.now();
        rafId = window.requestAnimationFrame(renderFrame);
      }
    };

    const handlePointerDown = (e: PointerEvent) => {
      isPointerDown = true;
      if (isCelebratingRef.current) {
        spawnFireworkTap(e.clientX, e.clientY);
      } else {
        spawnCosmicTap(e.clientX, e.clientY);
      }
      ensureLoop();
    };

    const handlePointerMove = (e: PointerEvent) => {
      if (!isPointerDown) return;
      const now = performance.now();
      if (now - lastTrailAt < 26) return;
      lastTrailAt = now;
      spawnTrailAt(e.clientX, e.clientY);
      ensureLoop();
    };

    const handlePointerUp = () => {
      isPointerDown = false;
    };

    window.addEventListener('resize', resize);
    window.addEventListener('pointerdown', handlePointerDown, { passive: true });
    window.addEventListener('pointermove', handlePointerMove, { passive: true });
    window.addEventListener('pointerup', handlePointerUp, { passive: true });
    window.addEventListener('pointercancel', handlePointerUp, { passive: true });

    return () => {
      if (rafId !== null) window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
      window.removeEventListener('pointerdown', handlePointerDown);
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', handlePointerUp);
      window.removeEventListener('pointercancel', handlePointerUp);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      data-testid="touch-spark-canvas"
      data-touch-mode={isCelebrating ? 'firework' : 'spark'}
      className="pointer-events-none fixed inset-0 z-[70]"
      aria-hidden="true"
    />
  );
}
