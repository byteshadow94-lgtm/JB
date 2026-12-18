let audioCtx: AudioContext | null = null;

function getCtx(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Ctor = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  if (!Ctor) return null;
  if (!audioCtx) audioCtx = new Ctor();
  if (audioCtx.state === 'suspended') {
    void audioCtx.resume();
  }
  return audioCtx;
}

function playTone(
  freq: number,
  duration: number,
  type: OscillatorType = 'sine',
  gainPeak = 0.045,
  freqEnd?: number,
  delay = 0
): void {
  const ctx = getCtx();
  if (!ctx) return;
  const now = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, now);
  if (freqEnd !== undefined) {
    osc.frequency.exponentialRampToValueAtTime(Math.max(40, freqEnd), now + duration);
  }
  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.linearRampToValueAtTime(gainPeak, now + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + duration + 0.02);
}

export const soundFx = {
  boot(enabled: boolean) {
    if (!enabled) return;
    playTone(220, 0.25, 'sine', 0.035, 440, 0);
    playTone(440, 0.28, 'sine', 0.04, 660, 0.14);
    playTone(660, 0.4, 'triangle', 0.028, 880, 0.28);
  },
  activate(enabled: boolean) {
    if (!enabled) return;
    playTone(520, 0.12, 'sine', 0.04, 780, 0);
  },
  send(enabled: boolean) {
    if (!enabled) return;
    playTone(460, 0.08, 'sine', 0.025, 620, 0);
  },
  toolTick(enabled: boolean) {
    if (!enabled) return;
    playTone(720, 0.07, 'triangle', 0.022, 920, 0);
  },
  confirm(enabled: boolean) {
    if (!enabled) return;
    playTone(520, 0.14, 'triangle', 0.045, 520, 0);
    playTone(420, 0.18, 'triangle', 0.045, 420, 0.16);
  },
  stop(enabled: boolean) {
    if (!enabled) return;
    playTone(320, 0.2, 'sawtooth', 0.035, 110, 0);
  },
  reminder(enabled: boolean) {
    if (!enabled) return;
    playTone(660, 0.16, 'sine', 0.05, 660, 0);
    playTone(880, 0.24, 'sine', 0.05, 880, 0.2);
  },
};
