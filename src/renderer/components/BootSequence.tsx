import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { ArcReactorOrb } from './ArcReactorOrb';
import { WindowControls } from './WindowControls';

interface BootSequenceProps {
  userName?: string;
  onComplete: () => void;
}

const BOOT_LINES = [
  'Initializing core interface',
  'Loading agent loop and tool registry',
  'Calibrating safety safeguards',
  'JB online. Good to see you.',
];

export function BootSequence({ userName, onComplete }: BootSequenceProps) {
  const [step, setStep] = useState(0);

  useEffect(() => {
    const t1 = setTimeout(() => setStep(1), 420);
    const t2 = setTimeout(() => setStep(2), 900);
    const t3 = setTimeout(() => setStep(3), 1380);
    const t4 = setTimeout(() => onComplete(), 2250);
    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
      clearTimeout(t3);
      clearTimeout(t4);
    };
  }, [onComplete]);

  const greeting = userName?.trim()
    ? `JB online. Good to see you, ${userName.trim()}.`
    : BOOT_LINES[3];

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.35 }}
      className="fixed inset-0 z-50 flex flex-col items-center justify-center jb-grid-bg px-6"
    >
      <div className="jb-drag fixed top-0 inset-x-0 z-10 h-14 flex items-center justify-end pr-1">
        <WindowControls onFallbackClose={onComplete} />
      </div>
      <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-cyan-400/50 to-transparent jb-scanline" />

      <div className="relative flex flex-col items-center text-center max-w-md w-full">
        <ArcReactorOrb state="booting" size={210} />

        <h1
          className="mt-4 text-3xl md:text-4xl font-semibold tracking-[0.22em] text-cyan-100"
          style={{ fontFamily: 'Orbitron, sans-serif' }}
        >
          JB
        </h1>

        <p className="mt-3 text-lg font-medium text-cyan-200/90 min-h-[28px]">
          {step === 3 ? greeting : BOOT_LINES[step]}
        </p>

        <div className="mt-6 w-64 h-[2px] bg-slate-800/90 overflow-hidden rounded-full">
          <motion.div
            initial={{ scaleX: 0 }}
            animate={{ scaleX: (step + 1) / BOOT_LINES.length }}
            transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
            style={{ transformOrigin: 'left' }}
            className="h-full bg-gradient-to-r from-blue-500 via-cyan-400 to-cyan-200"
          />
        </div>

        <button
          type="button"
          onClick={onComplete}
          className="mt-8 text-xs tracking-wider text-slate-400 hover:text-cyan-300 transition-colors cursor-pointer"
        >
          Skip boot sequence
        </button>
      </div>
    </motion.div>
  );
}
