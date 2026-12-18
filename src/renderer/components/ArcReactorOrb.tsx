import { useEffect, useRef } from 'react';
import type { OrbState } from '../../agent/types';

interface ArcReactorOrbProps {
  state: OrbState;
  audioLevel?: number;
  size?: number;
  onClick?: () => void;
  title?: string;
}

const STATE_PALETTES: Record<OrbState, { primary: string; secondary: string; core: string; speed: number }> = {
  booting: { primary: '34, 211, 238', secondary: '59, 130, 246', core: '224, 242, 254', speed: 1.9 },
  idle: { primary: '34, 211, 238', secondary: '59, 130, 246', core: '186, 230, 253', speed: 0.55 },
  listening: { primary: '56, 189, 248', secondary: '14, 165, 233', core: '240, 249, 255', speed: 1.4 },
  thinking: { primary: '96, 165, 250', secondary: '34, 211, 238', core: '219, 234, 254', speed: 2.3 },
  acting: { primary: '34, 211, 238', secondary: '16, 185, 129', core: '209, 250, 229', speed: 2.1 },
  speaking: { primary: '103, 232, 249', secondary: '59, 130, 246', core: '236, 254, 255', speed: 1.65 },
  confirming: { primary: '245, 158, 11', secondary: '251, 191, 36', core: '254, 243, 199', speed: 0.9 },
  stopped: { primary: '244, 63, 94', secondary: '225, 29, 72', core: '255, 228, 230', speed: 0.12 },
  error: { primary: '244, 63, 94', secondary: '249, 115, 22', core: '254, 226, 226', speed: 0.35 },
};

export function ArcReactorOrb({ state, audioLevel = 0, size = 250, onClick, title }: ArcReactorOrbProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const stateRef = useRef(state);
  const levelRef = useRef(audioLevel);

  useEffect(() => {
    stateRef.current = state;
  }, [state]);

  useEffect(() => {
    levelRef.current = audioLevel;
  }, [audioLevel]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = size * dpr;
    canvas.height = size * dpr;
    ctx.scale(dpr, dpr);

    let rafId = 0;
    let phase = 0;
    let smoothLevel = 0;
    const cx = size / 2;
    const cy = size / 2;
    const baseR = size * 0.39;

    const reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    const render = () => {
      const palette = STATE_PALETTES[stateRef.current];
      const targetLevel =
        stateRef.current === 'speaking'
          ? 0.25 + Math.abs(Math.sin(phase * 4.7)) * 0.42
          : stateRef.current === 'thinking' || stateRef.current === 'acting'
            ? 0.18 + Math.abs(Math.sin(phase * 3.1)) * 0.2
            : levelRef.current;

      smoothLevel += (targetLevel - smoothLevel) * 0.16;
      phase += reducedMotion ? 0.002 : 0.014 * palette.speed;

      ctx.clearRect(0, 0, size, size);

      // Ambient outer bloom
      const glowRadius = baseR * (1.28 + smoothLevel * 0.22 + Math.sin(phase * 1.4) * 0.04);
      const glow = ctx.createRadialGradient(cx, cy, baseR * 0.1, cx, cy, glowRadius);
      glow.addColorStop(0, `rgba(${palette.primary}, ${0.28 + smoothLevel * 0.24})`);
      glow.addColorStop(0.52, `rgba(${palette.secondary}, ${0.09 + smoothLevel * 0.1})`);
      glow.addColorStop(1, 'rgba(5, 8, 15, 0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(cx, cy, glowRadius, 0, Math.PI * 2);
      ctx.fill();

      // Outer calibrated tick dial
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(phase * 0.22);
      const ticks = 48;
      for (let i = 0; i < ticks; i++) {
        const angle = (i / ticks) * Math.PI * 2;
        const isMajor = i % 6 === 0;
        const inner = baseR * (isMajor ? 0.96 : 1.01);
        const outer = baseR * (isMajor ? 1.09 : 1.055);
        ctx.strokeStyle = `rgba(${palette.primary}, ${isMajor ? 0.65 : 0.22})`;
        ctx.lineWidth = isMajor ? 1.6 : 1;
        ctx.beginPath();
        ctx.moveTo(Math.cos(angle) * inner, Math.sin(angle) * inner);
        ctx.lineTo(Math.cos(angle) * outer, Math.sin(angle) * outer);
        ctx.stroke();
      }
      ctx.restore();

      // Counter-rotating segmented arc ring
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(-phase * 0.72);
      const arcR = baseR * 0.84;
      const segments = [
        [0, 1.15],
        [1.55, 2.55],
        [3.15, 4.45],
        [4.9, 5.8],
      ];
      ctx.lineWidth = 2.6;
      ctx.lineCap = 'round';
      for (const [start, end] of segments) {
        ctx.strokeStyle = `rgba(${palette.primary}, 0.78)`;
        ctx.beginPath();
        ctx.arc(0, 0, arcR, start, end);
        ctx.stroke();
      }
      ctx.restore();

      // Inner harmonic plasma waveform ring (audio & thinking reactive)
      ctx.save();
      ctx.translate(cx, cy);
      ctx.beginPath();
      const wavePoints = 96;
      for (let i = 0; i <= wavePoints; i++) {
        const theta = (i / wavePoints) * Math.PI * 2;
        const wave =
          Math.sin(theta * 6 + phase * 3.8) * 0.55 +
          Math.cos(theta * 11 - phase * 2.6) * 0.45;
        const r =
          baseR * 0.64 +
          wave * (2.2 + smoothLevel * 12) +
          Math.sin(phase * 1.8) * 1.5;
        const x = Math.cos(theta) * r;
        const y = Math.sin(theta) * r;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.closePath();
      ctx.strokeStyle = `rgba(${palette.core}, ${0.5 + smoothLevel * 0.45})`;
      ctx.lineWidth = 1.6;
      ctx.stroke();
      ctx.restore();

      // 10 arc-reactor stator coils
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(phase * 0.48);
      for (let i = 0; i < 10; i++) {
        const angle = (i / 10) * Math.PI * 2;
        ctx.save();
        ctx.rotate(angle);
        ctx.fillStyle = `rgba(${palette.primary}, ${0.35 + (i % 2 === 0 ? 0.2 : 0)})`;
        ctx.fillRect(baseR * 0.44, -2.5, baseR * 0.13, 5);
        ctx.restore();
      }
      ctx.restore();

      // Bright inner core
      const coreR = baseR * (0.28 + smoothLevel * 0.09 + Math.sin(phase * 2.2) * 0.015);
      const coreGrad = ctx.createRadialGradient(cx, cy, 2, cx, cy, coreR * 1.45);
      coreGrad.addColorStop(0, `rgba(${palette.core}, 0.96)`);
      coreGrad.addColorStop(0.45, `rgba(${palette.primary}, 0.72)`);
      coreGrad.addColorStop(1, `rgba(${palette.secondary}, 0)`);
      ctx.fillStyle = coreGrad;
      ctx.beginPath();
      ctx.arc(cx, cy, coreR * 1.45, 0, Math.PI * 2);
      ctx.fill();

      // Crisp inner hairline circle
      ctx.strokeStyle = `rgba(${palette.core}, 0.78)`;
      ctx.lineWidth = 1.25;
      ctx.beginPath();
      ctx.arc(cx, cy, coreR * 0.72, 0, Math.PI * 2);
      ctx.stroke();

      rafId = requestAnimationFrame(render);
    };

    rafId = requestAnimationFrame(render);
    return () => cancelAnimationFrame(rafId);
  }, [size]);

  return (
    <button
      type="button"
      onClick={onClick}
      title={title}
      aria-label={title || 'JB Arc Reactor Core'}
      className="relative flex items-center justify-center rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400/70 transition-transform duration-200 hover:scale-[1.02] active:scale-[0.98] cursor-pointer"
      style={{ width: size, height: size }}
    >
      <canvas ref={canvasRef} style={{ width: size, height: size }} className="block" />
    </button>
  );
}
