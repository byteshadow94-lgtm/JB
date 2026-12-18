export interface VoiceControllerCallbacks {
  onTranscript: (text: string, isFinal: boolean) => void;
  onWakeWord?: () => void;
  onError?: (message: string) => void;
  onStateChange?: (listening: boolean) => void;
}

interface SpeechRecognitionInstance {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onresult: ((ev: any) => void) | null;
  onerror: ((ev: any) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}

export function getSpeechRecognitionCtor(): (new () => SpeechRecognitionInstance) | null {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as {
    SpeechRecognition?: new () => SpeechRecognitionInstance;
    webkitSpeechRecognition?: new () => SpeechRecognitionInstance;
  };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

export function listSystemVoices(): SpeechSynthesisVoice[] {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return [];
  return window.speechSynthesis.getVoices();
}

export function speakText(
  text: string,
  options: { voiceName?: string; rate?: number; onStart?: () => void; onEnd?: () => void }
): void {
  const clean = text.replace(/[`*_#>\[\]]/g, ' ').replace(/\s+/g, ' ').trim();
  if (!clean) {
    options.onEnd?.();
    return;
  }

  const rate = Math.max(0.6, Math.min(1.6, options.rate ?? 1.0));
  const useNativeFallback = () => {
    const speakNative = (typeof window !== 'undefined' && (window as any).jbElectron?.speakNative) as
      | ((t: string, r?: number) => Promise<boolean>)
      | undefined;
    if (!speakNative) {
      options.onEnd?.();
      return;
    }
    options.onStart?.();
    void speakNative(clean, rate).finally(() => options.onEnd?.());
  };

  if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
    useNativeFallback();
    return;
  }

  try {
    window.speechSynthesis.cancel();
    (window as any).jbElectron?.stopNativeSpeech?.();

    const voices = window.speechSynthesis.getVoices();
    // In fresh Electron windows with zero Chromium voices, jump straight to Windows SAPI voice
    if (voices.length === 0 && (window as any).jbElectron?.speakNative) {
      useNativeFallback();
      return;
    }

    const utter = new SpeechSynthesisUtterance(clean);
    utter.rate = rate;
    if (options.voiceName) {
      const match = voices.find((v) => v.name === options.voiceName);
      if (match) utter.voice = match;
    } else {
      const preferred = voices.find((v) => /en-GB|Daniel|George|Samantha|Microsoft David|Microsoft Zira/i.test(v.name));
      if (preferred) utter.voice = preferred;
    }

    let started = false;
    let settled = false;
    const guard = window.setTimeout(() => {
      if (!started && !settled) {
        settled = true;
        try {
          window.speechSynthesis.cancel();
        } catch {
          // ignore
        }
        useNativeFallback();
      }
    }, 900);

    utter.onstart = () => {
      started = true;
      window.clearTimeout(guard);
      options.onStart?.();
    };
    utter.onend = () => {
      window.clearTimeout(guard);
      if (!settled) {
        settled = true;
        options.onEnd?.();
      }
    };
    utter.onerror = () => {
      window.clearTimeout(guard);
      if (!settled) {
        settled = true;
        useNativeFallback();
      }
    };
    window.speechSynthesis.speak(utter);
  } catch {
    useNativeFallback();
  }
}

export function cancelSpeech(): void {
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    try {
      window.speechSynthesis.cancel();
    } catch {
      // ignore
    }
  }
  if (typeof window !== 'undefined') {
    try {
      (window as any).jbElectron?.stopNativeSpeech?.();
    } catch {
      // ignore
    }
  }
}

export class MicrophoneMeter {
  private stream: MediaStream | null = null;
  private ctx: AudioContext | null = null;
  private analyser: AnalyserNode | null = null;
  private data: Uint8Array<ArrayBuffer> | null = null;

  async start(): Promise<void> {
    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) return;
    try {
      this.stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const Ctor = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      this.ctx = new Ctor();
      const src = this.ctx.createMediaStreamSource(this.stream);
      this.analyser = this.ctx.createAnalyser();
      this.analyser.fftSize = 64;
      src.connect(this.analyser);
      this.data = new Uint8Array(new ArrayBuffer(this.analyser.frequencyBinCount));
    } catch {
      this.stop();
    }
  }

  getLevel(): number {
    if (!this.analyser || !this.data) return 0;
    this.analyser.getByteFrequencyData(this.data);
    let sum = 0;
    for (let i = 0; i < this.data.length; i++) {
      sum += this.data[i];
    }
    return Math.min(1, sum / (this.data.length * 145));
  }

  stop(): void {
    this.stream?.getTracks().forEach((t) => t.stop());
    this.stream = null;
    if (this.ctx) {
      void this.ctx.close();
      this.ctx = null;
    }
    this.analyser = null;
    this.data = null;
  }
}

export class WhisperRecorder {
  private recorder: MediaRecorder | null = null;
  private chunks: Blob[] = [];
  private stream: MediaStream | null = null;

  async start(): Promise<boolean> {
    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
      return false;
    }
    try {
      this.stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mimeType = MediaRecorder.isTypeSupported('audio/webm') ? 'audio/webm' : 'audio/mp4';
      this.chunks = [];
      this.recorder = new MediaRecorder(this.stream, { mimeType });
      this.recorder.ondataavailable = (e) => {
        if (e.data.size > 0) this.chunks.push(e.data);
      };
      this.recorder.start();
      return true;
    } catch {
      this.cleanup();
      return false;
    }
  }

  async stopAndEncode(): Promise<{ base64: string; mimeType: string } | null> {
    const rec = this.recorder;
    if (!rec) return null;
    const mimeType = rec.mimeType || 'audio/webm';
    return new Promise((resolve) => {
      rec.onstop = () => {
        const blob = new Blob(this.chunks, { type: mimeType });
        this.cleanup();
        const reader = new FileReader();
        reader.onloadend = () => {
          const dataUrl = String(reader.result ?? '');
          const base64 = dataUrl.split(',')[1] ?? '';
          resolve(base64 ? { base64, mimeType } : null);
        };
        reader.onerror = () => resolve(null);
        reader.readAsDataURL(blob);
      };
      rec.stop();
    });
  }

  private cleanup(): void {
    this.stream?.getTracks().forEach((t) => t.stop());
    this.stream = null;
    this.recorder = null;
    this.chunks = [];
  }
}
