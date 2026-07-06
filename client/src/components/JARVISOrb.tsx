import { useEffect, useRef } from 'react';

export type OrbState = 'idle' | 'listening' | 'processing' | 'speaking';

interface Props {
  state: OrbState;
  volume?: number;
}

// Stable star field (seeded so it doesn't flicker)
const STARS = Array.from({ length: 120 }, (_, i) => ({
  angle:  (i / 120) * Math.PI * 2 + i * 0.3,
  dist:   0.35 + (((i * 7919) % 100) / 100) * 0.55,
  size:   0.5 + (((i * 3571) % 100) / 100) * 1.5,
  speed:  0.0003 + (((i * 1777) % 100) / 100) * 0.001,
  hue:    180 + (((i * 2333) % 100) / 100) * 200, // cyan → violet
  twinkle: (i * 0.137) % (Math.PI * 2),
}));

export default function JARVISOrb({ state, volume = 0 }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const animRef   = useRef<number>(0);
  const phaseRef  = useRef(0);
  const starAnglesRef = useRef(STARS.map(s => s.angle));

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d')!;
    const SIZE = canvas.width;
    const CX   = SIZE / 2;
    const CY   = SIZE / 2;
    const R    = SIZE * 0.28;

    function draw() {
      ctx.clearRect(0, 0, SIZE, SIZE);
      phaseRef.current += state === 'speaking' ? 0.035 : 0.018;
      const ph = phaseRef.current;

      // ── SPEAKING: GALAXY MODE ────────────────────────────────────────────
      if (state === 'speaking') {
        // Outer nebula glow
        const nebula = ctx.createRadialGradient(CX, CY, 0, CX, CY, R * 2.4);
        nebula.addColorStop(0,   'rgba(120,0,255,0.18)');
        nebula.addColorStop(0.3, 'rgba(0,100,255,0.12)');
        nebula.addColorStop(0.6, 'rgba(255,0,150,0.08)');
        nebula.addColorStop(1,   'transparent');
        ctx.fillStyle = nebula;
        ctx.fillRect(0, 0, SIZE, SIZE);

        // Rotate stars (galaxy spin)
        starAnglesRef.current = starAnglesRef.current.map((a, i) => a + STARS[i].speed);

        // Draw stars (inside a clipping circle for galaxy effect)
        ctx.save();
        ctx.beginPath();
        ctx.arc(CX, CY, R * 2.2, 0, Math.PI * 2);
        ctx.clip();

        for (let i = 0; i < STARS.length; i++) {
          const a    = starAnglesRef.current[i];
          const dist = STARS[i].dist * R * (1.1 + Math.sin(ph * 0.5 + i) * 0.15);
          const x    = CX + Math.cos(a) * dist;
          const y    = CY + Math.sin(a) * dist * 0.6; // squish for perspective
          const twink = 0.5 + Math.sin(ph * 3 + STARS[i].twinkle) * 0.5;
          const sz   = STARS[i].size * twink;
          ctx.beginPath();
          ctx.arc(x, y, sz, 0, Math.PI * 2);
          ctx.fillStyle = `hsla(${STARS[i].hue}, 100%, 80%, ${twink * 0.9})`;
          ctx.fill();
        }
        ctx.restore();

        // Galaxy spiral arms (2 arms)
        for (let arm = 0; arm < 2; arm++) {
          ctx.save();
          ctx.translate(CX, CY);
          ctx.rotate(ph * 0.6 + arm * Math.PI);
          for (let p = 0; p < 40; p++) {
            const t     = p / 40;
            const angle = t * Math.PI * 2.5;
            const r     = t * R * 0.9;
            const x     = Math.cos(angle) * r;
            const y     = Math.sin(angle) * r * 0.65;
            const alpha = (1 - t) * 0.25;
            ctx.beginPath();
            ctx.arc(x, y, 1.5 - t, 0, Math.PI * 2);
            ctx.fillStyle = `hsla(${260 + t * 80}, 100%, 75%, ${alpha})`;
            ctx.fill();
          }
          ctx.restore();
        }

        // Central galaxy core — deep purple/blue gradient
        const core = ctx.createRadialGradient(CX - R * 0.15, CY - R * 0.1, 0, CX, CY, R);
        core.addColorStop(0,   '#ffffff');
        core.addColorStop(0.1, '#e0c8ff');
        core.addColorStop(0.3, '#8040ff');
        core.addColorStop(0.6, '#2010a0');
        core.addColorStop(0.85,'#050020');
        core.addColorStop(1,   '#000010');
        ctx.beginPath();
        ctx.arc(CX, CY, R, 0, Math.PI * 2);
        ctx.fillStyle = core;
        ctx.fill();

        // Pulsing corona rings
        for (let r = 1; r <= 3; r++) {
          const rr = R * (1.15 + r * 0.18 + Math.sin(ph * 3 + r) * 0.06);
          const alpha = 0.35 - r * 0.08;
          ctx.beginPath();
          ctx.arc(CX, CY, rr, 0, Math.PI * 2);
          ctx.strokeStyle = `hsla(${270 + r * 30}, 100%, 70%, ${alpha})`;
          ctx.lineWidth = 2;
          ctx.stroke();
        }

        // Glow overlay
        const glow = ctx.createRadialGradient(CX, CY, R * 0.3, CX, CY, R * 1.8);
        glow.addColorStop(0, 'rgba(140,60,255,0.2)');
        glow.addColorStop(1, 'transparent');
        ctx.fillStyle = glow;
        ctx.fillRect(0, 0, SIZE, SIZE);

      } else {
        // ── ALL OTHER STATES: standard JARVIS blue orb ───────────────────────

        // Background glow
        const bgGlow = ctx.createRadialGradient(CX, CY, R * 0.1, CX, CY, R * 2);
        bgGlow.addColorStop(0, state === 'listening' ? 'rgba(0,212,255,0.12)' : 'rgba(0,212,255,0.04)');
        bgGlow.addColorStop(1, 'transparent');
        ctx.fillStyle = bgGlow;
        ctx.fillRect(0, 0, SIZE, SIZE);

        // Outer rings
        const rings = state === 'idle' ? 2 : state === 'listening' ? 4 : 3;
        for (let i = 0; i < rings; i++) {
          const alpha  = 0.07 + Math.sin(ph + i) * 0.04;
          const radius = R * (1.4 + i * 0.25 + (state === 'listening' ? volume * 0.3 : 0));
          ctx.beginPath();
          ctx.arc(CX, CY, radius, 0, Math.PI * 2);
          ctx.strokeStyle = `rgba(0,212,255,${alpha})`;
          ctx.lineWidth = 1;
          ctx.stroke();
        }

        // Rotating dashed ring
        ctx.save();
        ctx.translate(CX, CY);
        ctx.rotate(ph * 0.5);
        ctx.beginPath();
        ctx.arc(0, 0, R * 1.6, 0, Math.PI * 2);
        ctx.strokeStyle = 'rgba(0,212,255,0.18)';
        ctx.lineWidth = 1;
        ctx.setLineDash([8, 16]);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.restore();

        // Counter-rotating ring
        ctx.save();
        ctx.translate(CX, CY);
        ctx.rotate(-ph * 0.3);
        ctx.beginPath();
        ctx.arc(0, 0, R * 1.85, 0, Math.PI * 2);
        ctx.strokeStyle = 'rgba(0,180,220,0.1)';
        ctx.lineWidth = 1;
        ctx.setLineDash([4, 20]);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.restore();

        // Main orb
        const orbGrad = ctx.createRadialGradient(CX - R * 0.3, CY - R * 0.3, R * 0.05, CX, CY, R);
        orbGrad.addColorStop(0,   state === 'processing' ? '#40e0ff' : '#20c8f0');
        orbGrad.addColorStop(0.4, '#0090b8');
        orbGrad.addColorStop(1,   '#001822');
        ctx.beginPath();
        ctx.arc(CX, CY, R * (1 + (state === 'listening' ? volume * 0.08 : 0)), 0, Math.PI * 2);
        ctx.fillStyle = orbGrad;
        ctx.fill();

        // Shine
        const shine = ctx.createRadialGradient(CX - R * 0.35, CY - R * 0.35, 0, CX - R * 0.15, CY - R * 0.15, R * 0.6);
        shine.addColorStop(0, 'rgba(255,255,255,0.22)');
        shine.addColorStop(1, 'transparent');
        ctx.beginPath();
        ctx.arc(CX, CY, R, 0, Math.PI * 2);
        ctx.fillStyle = shine;
        ctx.fill();

        // Edge glow
        ctx.beginPath();
        ctx.arc(CX, CY, R, 0, Math.PI * 2);
        ctx.strokeStyle = 'rgba(0,212,255,0.55)';
        ctx.lineWidth = 2;
        ctx.stroke();

        // Processing: scan arc
        if (state === 'processing') {
          ctx.save();
          ctx.translate(CX, CY);
          ctx.rotate(ph * 3);
          ctx.beginPath();
          ctx.arc(0, 0, R * 0.85, 0, Math.PI * 0.7);
          ctx.strokeStyle = 'rgba(0,255,220,0.7)';
          ctx.lineWidth = 2;
          ctx.stroke();
          ctx.restore();
        }

        // Listening: equalizer bars
        if (state === 'listening' && volume > 0.02) {
          const bars = 24;
          for (let b = 0; b < bars; b++) {
            const angle  = (b / bars) * Math.PI * 2;
            const barLen = R * 0.15 + Math.random() * R * 0.2 * volume;
            const x1 = CX + Math.cos(angle) * R * 1.05;
            const y1 = CY + Math.sin(angle) * R * 1.05;
            const x2 = CX + Math.cos(angle) * (R * 1.05 + barLen);
            const y2 = CY + Math.sin(angle) * (R * 1.05 + barLen);
            ctx.beginPath();
            ctx.moveTo(x1, y1);
            ctx.lineTo(x2, y2);
            ctx.strokeStyle = `rgba(0,212,255,${0.3 + volume * 0.5})`;
            ctx.lineWidth = 1.5;
            ctx.stroke();
          }
        }
      }

      animRef.current = requestAnimationFrame(draw);
    }

    draw();
    return () => cancelAnimationFrame(animRef.current);
  }, [state, volume]);

  const dropShadow = state === 'speaking'
    ? 'drop-shadow(0 0 30px rgba(140,60,255,0.7)) drop-shadow(0 0 60px rgba(80,0,200,0.4))'
    : state !== 'idle'
    ? 'drop-shadow(0 0 20px rgba(0,212,255,0.5))'
    : 'none';

  return (
    <canvas
      ref={canvasRef}
      width={320}
      height={320}
      className="w-full h-full max-w-[320px] max-h-[320px]"
      style={{ filter: dropShadow, transition: 'filter 0.5s ease' }}
    />
  );
}
