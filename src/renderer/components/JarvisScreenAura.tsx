import type { OrbState } from '../../agent/types';

interface JarvisScreenAuraProps {
  orbState: OrbState;
  caption: string;
  audioLevel: number;
}

const AURA_CONFIG: Partial<
  Record<
    OrbState,
    {
      label: string;
      borderClass: string;
      barClass: string;
      badgeClass: string;
      dotClass: string;
      edgeShadow: string;
    }
  >
> = {
  listening: {
    label: 'Listening — speak now',
    borderClass: 'border-emerald-400/80',
    barClass: 'bg-gradient-to-r from-emerald-500 via-cyan-300 to-emerald-400',
    badgeClass: 'border-emerald-400/60 bg-[#051412]/90 text-emerald-100',
    dotClass: 'bg-emerald-400 animate-ping',
    edgeShadow: 'inset 0 0 42px rgba(16,185,129,0.28), inset 0 0 8px rgba(52,211,153,0.45)',
  },
  thinking: {
    label: 'Thinking…',
    borderClass: 'border-blue-400/75',
    barClass: 'bg-gradient-to-r from-blue-600 via-cyan-300 to-blue-500',
    badgeClass: 'border-blue-400/55 bg-[#061021]/90 text-blue-100',
    dotClass: 'bg-blue-400 animate-pulse',
    edgeShadow: 'inset 0 0 42px rgba(59,130,246,0.26), inset 0 0 8px rgba(96,165,250,0.4)',
  },
  acting: {
    label: 'Processing task…',
    borderClass: 'border-cyan-300/80',
    barClass: 'bg-gradient-to-r from-cyan-500 via-sky-200 to-cyan-400',
    badgeClass: 'border-cyan-400/60 bg-[#051520]/90 text-cyan-100',
    dotClass: 'bg-cyan-300 animate-pulse',
    edgeShadow: 'inset 0 0 46px rgba(34,211,238,0.28), inset 0 0 9px rgba(103,232,249,0.45)',
  },
  speaking: {
    label: 'JB is replying',
    borderClass: 'border-sky-300/80',
    barClass: 'bg-gradient-to-r from-sky-500 via-cyan-200 to-sky-400',
    badgeClass: 'border-sky-400/60 bg-[#061221]/90 text-sky-100',
    dotClass: 'bg-sky-300 animate-ping',
    edgeShadow: 'inset 0 0 42px rgba(56,189,248,0.28), inset 0 0 8px rgba(125,211,252,0.42)',
  },
  confirming: {
    label: 'Awaiting your approval',
    borderClass: 'border-amber-400/80',
    barClass: 'bg-gradient-to-r from-amber-500 via-yellow-200 to-amber-400',
    badgeClass: 'border-amber-400/60 bg-[#1a1306]/90 text-amber-100',
    dotClass: 'bg-amber-400 animate-pulse',
    edgeShadow: 'inset 0 0 38px rgba(245,158,11,0.24)',
  },
};

export function JarvisScreenAura({ orbState, caption, audioLevel }: JarvisScreenAuraProps) {
  const cfg = AURA_CONFIG[orbState];
  if (!cfg) return null;

  const waveHeights = [0.35, 0.72, 0.5, 0.95, 0.62, 0.85, 0.44, 0.78, 0.52, 0.9, 0.4];
  const boost = orbState === 'listening' ? Math.max(0.35, audioLevel * 1.9) : orbState === 'speaking' ? 0.85 : 0.45;

  return (
    <div
      className={`pointer-events-none fixed inset-0 z-40 border-[3px] transition-all duration-300 ${cfg.borderClass}`}
      style={{ boxShadow: cfg.edgeShadow }}
      aria-hidden="true"
    >
      {/* Sweeping top beam */}
      <div className={`h-[3px] w-full animate-pulse ${cfg.barClass}`} />

      {/* Bottom ambient reactive voice/activity pill */}
      <div className="fixed bottom-4 left-1/2 -translate-x-1/2 max-w-[min(92vw,520px)]">
        <div
          className={`flex items-center gap-3 px-4 py-2 rounded-full border backdrop-blur-md shadow-2xl ${cfg.badgeClass}`}
        >
          <span className="relative flex h-2.5 w-2.5 shrink-0">
            <span className={`absolute inline-flex h-full w-full rounded-full opacity-75 ${cfg.dotClass}`} />
            <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-current" />
          </span>

          <div className="flex items-end gap-[2px] h-4 shrink-0">
            {waveHeights.map((h, i) => (
              <span
                key={i}
                className={`w-[2px] rounded-full bg-current transition-all duration-150 ${
                  orbState === 'listening' || orbState === 'speaking' ? 'animate-pulse' : ''
                }`}
                style={{ height: `${Math.max(3, Math.round(h * boost * 16))}px` }}
              />
            ))}
          </div>

          <div className="min-w-0 flex-1">
            <span className="block text-[10px] font-bold uppercase tracking-[0.16em] opacity-85">
              {cfg.label}
            </span>
            {caption && (
              <span className="block text-xs text-slate-100 truncate">{caption}</span>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
