import { useEffect, useRef } from 'react';

interface Star {
  x: number;
  y: number;
  radius: number;
  depth: number;
  baseAlpha: number;
  twinkleSpeed: number;
  twinklePhase: number;
  color: string;
  hasSpike: boolean;
}

interface DustMote {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  alpha: number;
  color: string;
  depth: number;
}

interface Comet {
  x: number;
  y: number;
  vx: number;
  vy: number;
  length: number;
  life: number;
  maxLife: number;
  hue: string;
}

const STAR_COLORS = ['#ffffff', '#f8fafc', '#fff4d6', '#e0f2fe', '#f5d0fe', '#fef08a'];
const DUST_COLORS = ['#f7e29a', '#cbd5e1', '#67e8f9', '#d8b4fe', '#f472b6'];

export function CosmicBackground() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const nebulaLayerRef = useRef<HTMLDivElement | null>(null);
  const planetLayerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let width = window.innerWidth;
    let height = window.innerHeight;
    let dpr = Math.min(window.devicePixelRatio || 1, 2);

    const resize = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();

    // Generate dense starfield across varied sizes, depths, and twinkle speeds
    const starCount = width < 640 ? 480 : 920;
    const stars: Star[] = Array.from({ length: starCount }, (_, i) => {
      const roll = Math.random();
      const radius =
        roll < 0.7
          ? 0.65 + Math.random() * 0.65
          : roll < 0.93
          ? 1.15 + Math.random() * 0.95
          : 2.0 + Math.random() * 1.45;
      const speedTier = i % 4;
      const twinkleSpeed =
        speedTier === 0
          ? 0.45 + Math.random() * 0.45 // very slow
          : speedTier === 1
          ? 1.1 + Math.random() * 0.75 // slow
          : speedTier === 2
          ? 2.2 + Math.random() * 1.2 // medium
          : 4.1 + Math.random() * 2.2; // fast

      return {
        x: Math.random() * width,
        y: Math.random() * height,
        radius,
        depth: 0.12 + Math.random() * 0.88,
        baseAlpha: 0.35 + Math.random() * 0.65,
        twinkleSpeed,
        twinklePhase: Math.random() * Math.PI * 2,
        color: STAR_COLORS[Math.floor(Math.random() * STAR_COLORS.length)],
        hasSpike: radius > 2.35,
      };
    });

    // Floating stardust motes
    const dustCount = width < 640 ? 30 : 60;
    const dust: DustMote[] = Array.from({ length: dustCount }, () => ({
      x: Math.random() * width,
      y: Math.random() * height,
      vx: (Math.random() - 0.5) * 8,
      vy: -3 - Math.random() * 10,
      radius: 1.0 + Math.random() * 1.8,
      alpha: 0.16 + Math.random() * 0.36,
      color: DUST_COLORS[Math.floor(Math.random() * DUST_COLORS.length)],
      depth: 0.4 + Math.random() * 0.8,
    }));

    // Pre-render the spiral galaxy once onto an offscreen canvas (single drawImage per frame!)
    const galaxySprite = document.createElement('canvas');
    galaxySprite.width = 420;
    galaxySprite.height = 420;
    const gctx = galaxySprite.getContext('2d');
    if (gctx) {
      gctx.translate(210, 210);
      const coreGrad = gctx.createRadialGradient(0, 0, 2, 0, 0, 175);
      coreGrad.addColorStop(0, 'rgba(255, 246, 209, 0.55)');
      coreGrad.addColorStop(0.24, 'rgba(192, 132, 252, 0.3)');
      coreGrad.addColorStop(0.58, 'rgba(34, 211, 238, 0.14)');
      coreGrad.addColorStop(1, 'rgba(4, 7, 20, 0)');
      gctx.fillStyle = coreGrad;
      gctx.beginPath();
      gctx.arc(0, 0, 175, 0, Math.PI * 2);
      gctx.fill();

      const armCount = 3;
      for (let arm = 0; arm < armCount; arm++) {
        const baseAngle = (arm * Math.PI * 2) / armCount;
        for (let step = 1; step < 75; step++) {
          const t = step / 75;
          const angle = baseAngle + t * Math.PI * 2.85;
          const dist = t * 185;
          const px = Math.cos(angle) * dist + (Math.random() - 0.5) * 10;
          const py = Math.sin(angle) * dist + (Math.random() - 0.5) * 10;
          const size = (1 - t) * 3.1 + 0.7;
          gctx.fillStyle =
            step % 3 === 0
              ? `rgba(247, 226, 154, ${(1 - t) * 0.58})`
              : step % 2 === 0
              ? `rgba(192, 132, 252, ${(1 - t) * 0.48})`
              : `rgba(103, 232, 249, ${(1 - t) * 0.36})`;
          gctx.fillRect(px - size / 2, py - size / 2, size, size);
        }
      }
    }

    let comets: Comet[] = [];
    let nextCometAt = performance.now() + 2600;
    let smoothScrollY = window.scrollY;
    let galaxyAngle = 0;
    let lastTime = performance.now();
    let rafId = 0;

    const spawnComet = () => {
      const fromLeft = Math.random() > 0.35;
      const startX = fromLeft ? -120 : width + 120;
      const startY = Math.random() * (height * 0.52);
      const speed = 155 + Math.random() * 95;
      const angle = fromLeft ? 0.18 + Math.random() * 0.22 : Math.PI - (0.18 + Math.random() * 0.22);
      comets.push({
        x: startX,
        y: startY,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        length: 120 + Math.random() * 95,
        life: 0,
        maxLife: 4.5 + Math.random() * 2.4,
        hue: Math.random() > 0.45 ? 'rgba(247, 226, 154,' : 'rgba(103, 232, 249,',
      });
    };

    const drawSpiralGalaxy = (timeSec: number, scrollY: number) => {
      const gx = width * 0.79;
      const gy = height * 0.25 - ((scrollY * 0.08) % (height * 0.6));
      const drawSize = Math.min(width, height) * 0.42;

      ctx.save();
      ctx.translate(gx, gy);
      ctx.rotate(-0.42);
      ctx.scale(1, 0.44);
      if (!prefersReducedMotion) {
        ctx.rotate(timeSec * 0.02 + galaxyAngle);
      }
      ctx.drawImage(galaxySprite, -drawSize / 2, -drawSize / 2, drawSize, drawSize);
      ctx.restore();
    };

    const drawFrame = (now: number) => {
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;
      const timeSec = now / 1000;

      // Smooth scroll parallax interpolation
      const targetScroll = window.scrollY;
      smoothScrollY += (targetScroll - smoothScrollY) * Math.min(1, dt * 8);

      if (nebulaLayerRef.current) {
        nebulaLayerRef.current.style.transform = `translate3d(0, ${-smoothScrollY * 0.08}px, 0)`;
      }
      if (planetLayerRef.current) {
        planetLayerRef.current.style.transform = `translate3d(0, ${-smoothScrollY * 0.16}px, 0)`;
      }

      ctx.clearRect(0, 0, width, height);

      // Distant spiral galaxy (single cached sprite!)
      drawSpiralGalaxy(timeSec, smoothScrollY);

      // Multi-speed twinkling stars with parallax
      for (let i = 0; i < stars.length; i++) {
        const s = stars[i];
        const twinkle = prefersReducedMotion
          ? 0.85
          : 0.42 + 0.58 * (0.5 + 0.5 * Math.sin(timeSec * s.twinkleSpeed + s.twinklePhase));
        const alpha = s.baseAlpha * twinkle;
        let py = (s.y - smoothScrollY * (0.04 + s.depth * 0.22)) % height;
        if (py < 0) py += height;

        ctx.globalAlpha = alpha;
        ctx.fillStyle = s.color;
        if (s.radius <= 1.35) {
          const d = s.radius * 1.75;
          ctx.fillRect(s.x - d / 2, py - d / 2, d, d);
        } else {
          ctx.beginPath();
          ctx.arc(s.x, py, s.radius, 0, Math.PI * 2);
          ctx.fill();

          if (s.hasSpike && alpha > 0.45) {
            ctx.globalAlpha = alpha * 0.48;
            ctx.strokeStyle = s.color;
            ctx.lineWidth = 0.75;
            const spikeLen = s.radius * 3.8;
            ctx.beginPath();
            ctx.moveTo(s.x - spikeLen, py);
            ctx.lineTo(s.x + spikeLen, py);
            ctx.moveTo(s.x, py - spikeLen);
            ctx.lineTo(s.x, py + spikeLen);
            ctx.stroke();
          }
        }
      }

      // Floating stardust
      for (let i = 0; i < dust.length; i++) {
        const d = dust[i];
        if (!prefersReducedMotion) {
          d.x += d.vx * dt;
          d.y += d.vy * dt;
          if (d.x < -10) d.x = width + 10;
          if (d.x > width + 10) d.x = -10;
          if (d.y < -10) d.y = height + 10;
          if (d.y > height + 10) d.y = -10;
        }
        let py = (d.y - smoothScrollY * d.depth * 0.14) % height;
        if (py < 0) py += height;

        ctx.globalAlpha = d.alpha * (0.72 + 0.28 * Math.sin(timeSec * 1.4 + i));
        ctx.fillStyle = d.color;
        const size = d.radius * 1.9;
        ctx.fillRect(d.x - size / 2, py - size / 2, size, size);
      }

      // Periodic graceful comets
      if (!prefersReducedMotion && now >= nextCometAt) {
        spawnComet();
        nextCometAt = now + 5200 + Math.random() * 5800;
      }

      const nextComets: Comet[] = [];
      for (let i = 0; i < comets.length; i++) {
        const c = comets[i];
        c.life += dt;
        c.x += c.vx * dt;
        c.y += c.vy * dt;
        if (c.life >= c.maxLife) continue;

        const progress = c.life / c.maxLife;
        const opacity = Math.sin(progress * Math.PI) * 0.85;
        const speed = Math.hypot(c.vx, c.vy) || 1;
        const tailX = c.x - (c.vx / speed) * c.length;
        const tailY = c.y - (c.vy / speed) * c.length;

        const grad = ctx.createLinearGradient(c.x, c.y, tailX, tailY);
        grad.addColorStop(0, `${c.hue}${opacity})`);
        grad.addColorStop(0.28, `${c.hue}${opacity * 0.45})`);
        grad.addColorStop(1, `${c.hue}0)`);

        ctx.globalAlpha = 1;
        ctx.strokeStyle = grad;
        ctx.lineWidth = 2.1;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(c.x, c.y);
        ctx.lineTo(tailX, tailY);
        ctx.stroke();

        ctx.fillStyle = '#fff9e6';
        ctx.globalAlpha = opacity;
        ctx.beginPath();
        ctx.arc(c.x, c.y, 2.3, 0, Math.PI * 2);
        ctx.fill();

        nextComets.push(c);
      }
      comets = nextComets;
      ctx.globalAlpha = 1;

      galaxyAngle += dt * 0.002;
      rafId = window.requestAnimationFrame(drawFrame);
    };

    rafId = window.requestAnimationFrame(drawFrame);
    window.addEventListener('resize', resize);

    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
    };
  }, []);

  return (
    <div
      className="fixed inset-0 z-0 overflow-hidden pointer-events-none"
      aria-hidden="true"
    >
      {/* Deep cosmic base gradient */}
      <div
        className="absolute inset-0"
        style={{
          background:
            'radial-gradient(ellipse 110% 75% at 50% 0%, #161d44 0%, #090e26 44%, #040714 100%)',
        }}
      />

      {/* Slowly drifting translucent nebula clouds (smooth radial gradients, zero software blur/rotate thrash) */}
      <div ref={nebulaLayerRef} className="absolute inset-0 will-change-transform">
        <div
          className="absolute -top-[18%] -left-[12%] h-[64vmax] w-[64vmax] rounded-full opacity-60"
          style={{
            background:
              'radial-gradient(circle, rgba(168,60,120,0.3) 0%, rgba(76,29,149,0.22) 34%, rgba(35,18,63,0.12) 58%, rgba(4,7,20,0) 76%)',
          }}
        />
        <div
          className="absolute top-[16%] -right-[14%] h-[62vmax] w-[62vmax] rounded-full opacity-55"
          style={{
            background:
              'radial-gradient(circle, rgba(34,211,238,0.18) 0%, rgba(30,58,138,0.28) 36%, rgba(15,23,42,0.12) 58%, rgba(4,7,20,0) 76%)',
          }}
        />
        <div
          className="absolute bottom-[-20%] left-[14%] h-[58vmax] w-[72vmax] rounded-full opacity-50"
          style={{
            background:
              'radial-gradient(circle, rgba(212,175,55,0.2) 0%, rgba(134,25,143,0.18) 36%, rgba(35,18,63,0.1) 58%, rgba(4,7,20,0) 74%)',
          }}
        />
      </div>

      {/* Ringed planets parallax layer */}
      <div ref={planetLayerRef} className="absolute inset-0 will-change-transform">
        {/* Distant golden-ringed gas giant (left mid-sky) */}
        <div className="hidden sm:block absolute top-[18%] left-[4%] opacity-90">
          <svg width="190" height="140" viewBox="0 0 160 120" fill="none">
            <defs>
              <radialGradient id="planetBodyGold" cx="38%" cy="32%" r="70%">
                <stop offset="0%" stopColor="#6b4e90" />
                <stop offset="48%" stopColor="#1e1b4b" />
                <stop offset="100%" stopColor="#070a1c" />
              </radialGradient>
              <linearGradient id="planetRingGold" x1="0" y1="0" x2="160" y2="120">
                <stop offset="0%" stopColor="rgba(247,226,154,0.05)" />
                <stop offset="35%" stopColor="rgba(247,226,154,0.52)" />
                <stop offset="68%" stopColor="rgba(203,213,225,0.34)" />
                <stop offset="100%" stopColor="rgba(34,211,238,0.06)" />
              </linearGradient>
            </defs>
            <ellipse
              cx="80"
              cy="62"
              rx="68"
              ry="16"
              transform="rotate(-16 80 62)"
              stroke="url(#planetRingGold)"
              strokeWidth="5"
              opacity="0.72"
            />
            <circle cx="80" cy="60" r="28" fill="url(#planetBodyGold)" />
            <path
              d="M54 53 A28 28 0 0 1 99 42"
              stroke="rgba(247,226,154,0.45)"
              strokeWidth="1.2"
              strokeLinecap="round"
            />
            <path
              d="M16 79 Q80 99 144 45"
              stroke="url(#planetRingGold)"
              strokeWidth="3"
              strokeLinecap="round"
            />
          </svg>
        </div>

        {/* Distant cyan-silver moon/planet (bottom right horizon) */}
        <div className="absolute bottom-[10%] right-[7%] opacity-55">
          <svg width="96" height="96" viewBox="0 0 96 96" fill="none">
            <defs>
              <radialGradient id="planetMoon" cx="30%" cy="28%" r="72%">
                <stop offset="0%" stopColor="#cbd5e1" />
                <stop offset="40%" stopColor="#1e3a5f" />
                <stop offset="100%" stopColor="#050817" />
              </radialGradient>
            </defs>
            <circle cx="48" cy="48" r="22" fill="url(#planetMoon)" />
            <ellipse
              cx="48"
              cy="48"
              rx="40"
              ry="9"
              transform="rotate(24 48 48)"
              stroke="rgba(103,232,249,0.28)"
              strokeWidth="2"
            />
          </svg>
        </div>
      </div>

      {/* Main animated canvas: stars, spiral galaxy, stardust, comets */}
      <canvas ref={canvasRef} className="absolute inset-0 h-full w-full" />

      {/* Subtle vignette for text legibility */}
      <div
        className="absolute inset-0"
        style={{
          background:
            'radial-gradient(ellipse 85% 75% at 50% 42%, rgba(4,7,20,0) 0%, rgba(4,7,20,0.45) 100%)',
        }}
      />
    </div>
  );
}
