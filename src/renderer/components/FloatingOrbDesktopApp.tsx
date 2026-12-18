import { useEffect, useRef, useState } from 'react';
import {
  Camera,
  Check,
  Copy,
  Maximize2,
  MessageSquareText,
  Mic,
  MicOff,
  MoreHorizontal,
  OctagonX,
  Send,
  VolumeX,
  X,
} from 'lucide-react';

interface OrbStatePayload {
  orbState: string;
  isListening: boolean;
  isRunning: boolean;
  activeSpeechText: string;
  lastReplyText: string;
  liveUserTranscript: string;
  audioLevel: number;
}

const DEFAULT_STATE: OrbStatePayload = {
  orbState: 'idle',
  isListening: false,
  isRunning: false,
  activeSpeechText: '',
  lastReplyText: '',
  liveUserTranscript: '',
  audioLevel: 0,
};

const RING_STYLE: Record<string, string> = {
  listening: 'border-emerald-400 shadow-[0_0_24px_rgba(52,211,153,0.65)]',
  thinking: 'border-blue-400 shadow-[0_0_22px_rgba(59,130,246,0.55)]',
  acting: 'border-cyan-300 shadow-[0_0_24px_rgba(34,211,238,0.6)]',
  speaking: 'border-sky-300 shadow-[0_0_26px_rgba(56,189,248,0.65)]',
  confirming: 'border-amber-400 shadow-[0_0_22px_rgba(245,158,11,0.55)]',
  error: 'border-rose-500 shadow-[0_0_20px_rgba(244,63,94,0.5)]',
};

/**
 * Standalone always-on-top Floating Orb UI rendered inside Electron's separate fabWindow
 * so JB's floating button floats OUTSIDE the main window across the entire PC desktop & monitors.
 */
export default function FloatingOrbDesktopApp() {
  const [st, setSt] = useState<OrbStatePayload>(DEFAULT_STATE);
  const [panel, setPanel] = useState<'none' | 'text' | 'menu'>('none');
  const [quickPrompt, setQuickPrompt] = useState('');
  const [copied, setCopied] = useState(false);

  const dragRef = useRef<{
    id: number;
    startX: number;
    startY: number;
    lastX: number;
    lastY: number;
    moved: boolean;
  } | null>(null);

  useEffect(() => {
    window.jbElectron?.onFabState?.((next: OrbStatePayload) => {
      if (next && typeof next === 'object') {
        setSt((prev) => ({ ...prev, ...next }));
      }
    });
  }, []);

  const setExpandedPanel = (next: 'none' | 'text' | 'menu') => {
    setPanel(next);
    window.jbElectron?.resizeFabWindow?.(next !== 'none');
  };

  const act = (action: string, payload?: unknown) => {
    window.jbElectron?.sendFabAction?.(action, payload);
  };

  const isSpeaking = st.orbState === 'speaking' || Boolean(st.activeSpeechText);
  const displayText = st.isListening
    ? st.liveUserTranscript || 'Listening… speak now (tap orb again to stop & send).'
    : st.activeSpeechText || st.lastReplyText || 'No reply yet. Tap the orb to talk directly to JB.';

  const handlePointerDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (e.button !== 0) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    dragRef.current = {
      id: e.pointerId,
      startX: e.screenX,
      startY: e.screenY,
      lastX: e.screenX,
      lastY: e.screenY,
      moved: false,
    };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLButtonElement>) => {
    const d = dragRef.current;
    if (!d || d.id !== e.pointerId) return;
    const stepX = e.screenX - d.lastX;
    const stepY = e.screenY - d.lastY;
    if (Math.abs(e.screenX - d.startX) > 4 || Math.abs(e.screenY - d.startY) > 4) {
      d.moved = true;
    }
    if (d.moved && (stepX !== 0 || stepY !== 0)) {
      window.jbElectron?.moveFabWindow?.(stepX, stepY);
    }
    d.lastX = e.screenX;
    d.lastY = e.screenY;
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLButtonElement>) => {
    const d = dragRef.current;
    if (!d || d.id !== e.pointerId) return;
    dragRef.current = null;
    if (d.moved) return;

    // Direct, intuitive tap behavior:
    // - Tap when listening -> stop listening & send immediately!
    // - Tap when idle/thinking/speaking -> start listening directly (no wake word)!
    act('toggle-listen');
  };

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(displayText);
      setCopied(true);
      setTimeout(() => setCopied(false), 1400);
    } catch {
      // ignore
    }
  };

  const handleQuickSend = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = quickPrompt.trim();
    if (!trimmed) return;
    setQuickPrompt('');
    act('send-prompt', trimmed);
    setExpandedPanel('text');
  };

  const ringClass =
    RING_STYLE[st.orbState] || 'border-cyan-400/50 shadow-[0_0_18px_rgba(34,211,238,0.3)]';

  if (panel === 'none') {
    return (
      <div className="w-screen h-screen bg-[#070d19] flex items-center justify-center relative select-none overflow-hidden border border-cyan-400/25">
        <button
          type="button"
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onContextMenu={(e) => {
            e.preventDefault();
            setExpandedPanel('menu');
          }}
          title={st.isListening ? 'Tap to stop listening & send' : 'Tap to speak to JB (no wake word) · Drag anywhere'}
          className={`w-14 h-14 rounded-full bg-[#091224] border-2 flex items-center justify-center transition-all cursor-pointer active:scale-95 ${ringClass} ${
            st.isListening ? 'animate-pulse' : ''
          }`}
        >
          {st.isListening ? (
            <MicOff className="w-6 h-6 text-emerald-300" />
          ) : isSpeaking ? (
            <MessageSquareText className="w-6 h-6 text-sky-200" />
          ) : (
            <Mic className="w-6 h-6 text-cyan-200" />
          )}
        </button>

        {/* Small quick-caption / menu corners */}
        <button
          type="button"
          onClick={() => setExpandedPanel('text')}
          title="Show what JB is saying"
          aria-label="Show reply text"
          className="absolute top-1 left-1 w-5 h-5 rounded-full bg-[#0d182d] border border-cyan-400/40 text-sky-200 hover:bg-cyan-500/25 flex items-center justify-center cursor-pointer"
        >
          <MessageSquareText className="w-3 h-3" />
        </button>
        <button
          type="button"
          onClick={() => setExpandedPanel('menu')}
          title="Quick actions"
          aria-label="Quick actions"
          className="absolute top-1 right-1 w-5 h-5 rounded-full bg-[#0d182d] border border-cyan-400/40 text-cyan-200 hover:bg-cyan-500/25 flex items-center justify-center cursor-pointer"
        >
          <MoreHorizontal className="w-3 h-3" />
        </button>
      </div>
    );
  }

  return (
    <div className="w-screen h-screen bg-[#070d19] text-slate-100 flex flex-col border border-cyan-400/35 overflow-hidden select-none">
      {/* Draggable mini header */}
      <div className="jb-drag h-9 px-3 flex items-center justify-between border-b border-cyan-400/15 bg-[#05080f]">
        <span
          className="text-[11px] font-semibold tracking-[0.2em] text-cyan-200"
          style={{ fontFamily: 'Orbitron, sans-serif' }}
        >
          JB · {st.isListening ? 'LISTENING' : st.orbState.toUpperCase()}
        </span>
        <div className="jb-no-drag flex items-center gap-1">
          <button
            type="button"
            onClick={() => setExpandedPanel(panel === 'text' ? 'menu' : 'text')}
            title={panel === 'text' ? 'Quick actions' : 'Show reply text'}
            className="p-1 text-slate-400 hover:text-cyan-200 cursor-pointer"
          >
            {panel === 'text' ? <MoreHorizontal className="w-3.5 h-3.5" /> : <MessageSquareText className="w-3.5 h-3.5" />}
          </button>
          <button
            type="button"
            onClick={() => setExpandedPanel('none')}
            title="Collapse to floating orb"
            className="p-1 text-slate-400 hover:text-white cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {panel === 'text' ? (
        <div className="flex-1 flex flex-col p-3 gap-2.5 overflow-hidden">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-bold uppercase tracking-wider text-cyan-300">
              {st.isListening ? 'Hearing you live' : isSpeaking ? 'JB is saying' : 'Latest reply'}
            </span>
            <button
              type="button"
              onClick={() => void handleCopy()}
              className="text-[11px] text-slate-400 hover:text-cyan-200 flex items-center gap-1 cursor-pointer"
            >
              {copied ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
              {copied ? 'Copied' : 'Copy'}
            </button>
          </div>
          <p className="flex-1 text-xs leading-relaxed text-slate-100 overflow-y-auto jb-scroll whitespace-pre-wrap break-words bg-slate-950/60 border border-slate-800 rounded-lg p-2.5">
            {displayText}
          </p>
        </div>
      ) : (
        <div className="flex-1 flex flex-col p-3 gap-2.5 overflow-y-auto jb-scroll">
          <form onSubmit={handleQuickSend} className="flex items-center gap-1.5">
            <input
              type="text"
              value={quickPrompt}
              onChange={(e) => setQuickPrompt(e.target.value)}
              placeholder="Ask or command JB..."
              className="flex-1 min-w-0 px-2.5 py-2 text-xs rounded-lg bg-slate-950/80 border border-slate-700 text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-cyan-400"
            />
            <button
              type="submit"
              aria-label="Send"
              className="p-2 rounded-lg bg-cyan-500/20 border border-cyan-400/40 text-cyan-100 hover:bg-cyan-500/30 cursor-pointer"
            >
              <Send className="w-3.5 h-3.5" />
            </button>
          </form>

          <div className="grid grid-cols-2 gap-2 text-xs">
            <button
              type="button"
              onClick={() => act('capture-screen')}
              className="px-2.5 py-2 rounded-lg border border-slate-700 bg-slate-950/60 text-slate-200 hover:border-cyan-400/40 flex items-center gap-1.5 cursor-pointer"
            >
              <Camera className="w-3.5 h-3.5" />
              Screen
            </button>
            <button
              type="button"
              onClick={() => act('open-hud')}
              className="px-2.5 py-2 rounded-lg border border-slate-700 bg-slate-950/60 text-slate-200 hover:border-cyan-400/40 flex items-center gap-1.5 cursor-pointer"
            >
              <Maximize2 className="w-3.5 h-3.5" />
              Open JB
            </button>
            <button
              type="button"
              onClick={() => (st.isRunning ? act('emergency-stop') : act('stop-speaking'))}
              className="px-2.5 py-2 rounded-lg border border-rose-500/40 bg-rose-950/35 text-rose-200 hover:bg-rose-900/45 flex items-center gap-1.5 cursor-pointer col-span-2 justify-center"
            >
              {st.isRunning ? <OctagonX className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
              {st.isRunning ? 'Stop Agent & Voice' : 'Mute Voice'}
            </button>
          </div>
        </div>
      )}

      {/* Persistent bottom voice toggle bar */}
      <div className="p-2.5 border-t border-cyan-400/15 bg-[#05080f] flex items-center gap-2">
        <button
          type="button"
          onClick={() => act('toggle-listen')}
          className={`flex-1 py-2 rounded-lg border text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer ${
            st.isListening
              ? 'border-emerald-400 bg-emerald-500/25 text-emerald-100 animate-pulse'
              : 'border-cyan-400/45 bg-cyan-500/15 text-cyan-100 hover:bg-cyan-500/25'
          }`}
        >
          {st.isListening ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
          {st.isListening ? 'Tap to Stop & Send' : 'Tap to Talk'}
        </button>
        {isSpeaking && (
          <button
            type="button"
            onClick={() => act('stop-speaking')}
            title="Mute JB voice"
            className="p-2 rounded-lg border border-amber-400/45 bg-amber-500/15 text-amber-100 cursor-pointer"
          >
            <VolumeX className="w-4 h-4" />
          </button>
        )}
      </div>
    </div>
  );
}
