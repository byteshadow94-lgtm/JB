import { useEffect, useRef, useState } from 'react';
import {
  Camera,
  Check,
  Code2,
  Copy,
  EyeOff,
  MessageSquareText,
  Mic,
  MicOff,
  Minimize2,
  MoreHorizontal,
  OctagonX,
  Send,
  Settings,
  Terminal,
  VolumeX,
  X,
} from 'lucide-react';
import type { OrbState } from '../../agent/types';

export interface FloatingAssistantButtonProps {
  orbState: OrbState;
  isListening: boolean;
  isRunning: boolean;
  activeSpeechText: string;
  lastReplyText: string;
  liveUserTranscript: string;
  onToggleListening: () => void;
  onStopSpeaking: () => void;
  onEmergencyStop: () => void;
  onSendPrompt: (text: string) => void;
  onCaptureScreen: () => void;
  onEnterMiniMode: () => void;
  onNavigate: (tab: 'console' | 'dev' | 'settings') => void;
  onHideButton: () => void;
}

const POS_KEY = 'jb_floating_btn_pos_v1';

const STATE_RING: Record<OrbState, string> = {
  booting: 'border-cyan-400/60 shadow-[0_0_24px_rgba(34,211,238,0.35)]',
  idle: 'border-cyan-400/45 shadow-[0_0_20px_rgba(34,211,238,0.28)]',
  listening: 'border-emerald-400 shadow-[0_0_28px_rgba(52,211,153,0.55)] animate-pulse',
  thinking: 'border-blue-400 shadow-[0_0_26px_rgba(59,130,246,0.45)]',
  acting: 'border-cyan-300 shadow-[0_0_28px_rgba(34,211,238,0.55)]',
  speaking: 'border-sky-300 shadow-[0_0_30px_rgba(56,189,248,0.6)]',
  confirming: 'border-amber-400 shadow-[0_0_26px_rgba(245,158,11,0.45)]',
  stopped: 'border-rose-400 shadow-[0_0_20px_rgba(244,63,94,0.35)]',
  error: 'border-rose-500 shadow-[0_0_24px_rgba(244,63,94,0.45)]',
};

function clampPos(x: number, y: number): { x: number; y: number } {
  const maxX = Math.max(12, window.innerWidth - 76);
  const maxY = Math.max(70, window.innerHeight - 76);
  return {
    x: Math.max(12, Math.min(x, maxX)),
    y: Math.max(70, Math.min(y, maxY)),
  };
}

export function FloatingAssistantButton({
  orbState,
  isListening,
  isRunning,
  activeSpeechText,
  lastReplyText,
  liveUserTranscript,
  onToggleListening,
  onStopSpeaking,
  onEmergencyStop,
  onSendPrompt,
  onCaptureScreen,
  onEnterMiniMode,
  onNavigate,
  onHideButton,
}: FloatingAssistantButtonProps) {
  const [pos, setPos] = useState<{ x: number; y: number }>(() => {
    try {
      const saved = localStorage.getItem(POS_KEY);
      if (saved) {
        const parsed = JSON.parse(saved) as { x: number; y: number };
        if (typeof parsed.x === 'number' && typeof parsed.y === 'number') {
          return clampPos(parsed.x, parsed.y);
        }
      }
    } catch {
      // ignore
    }
    return clampPos(window.innerWidth - 84, window.innerHeight - 92);
  });

  const [menuOpen, setMenuOpen] = useState(false);
  const [transcriptOpen, setTranscriptOpen] = useState(false);
  const [quickPrompt, setQuickPrompt] = useState('');
  const [copied, setCopied] = useState(false);

  const dragRef = useRef<{
    pointerId: number;
    startX: number;
    startY: number;
    origX: number;
    origY: number;
    moved: boolean;
  } | null>(null);

  useEffect(() => {
    const onResize = () => setPos((prev) => clampPos(prev.x, prev.y));
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  const isSpeaking = orbState === 'speaking' || Boolean(activeSpeechText);
  const displayText = isListening
    ? liveUserTranscript || 'Listening… speak now (tap button again to stop).'
    : activeSpeechText || lastReplyText || 'No reply yet. Tap the button to speak directly to JB.';

  // Place popover cleanly above/left or below/right depending on screen edge
  const openLeft = pos.x > window.innerWidth / 2;
  const openUp = pos.y > 260;

  const handlePointerDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (e.button !== 0) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    dragRef.current = {
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      origX: pos.x,
      origY: pos.y,
      moved: false,
    };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLButtonElement>) => {
    const d = dragRef.current;
    if (!d || d.pointerId !== e.pointerId) return;
    const dx = e.clientX - d.startX;
    const dy = e.clientY - d.startY;
    if (Math.abs(dx) > 5 || Math.abs(dy) > 5) d.moved = true;
    if (d.moved) {
      setPos(clampPos(d.origX + dx, d.origY + dy));
    }
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLButtonElement>) => {
    const d = dragRef.current;
    if (!d || d.pointerId !== e.pointerId) return;
    dragRef.current = null;
    if (d.moved) {
      const finalPos = clampPos(d.origX + (e.clientX - d.startX), d.origY + (e.clientY - d.startY));
      setPos(finalPos);
      try {
        localStorage.setItem(POS_KEY, JSON.stringify(finalPos));
      } catch {
        // ignore
      }
      return;
    }

    // Direct tap behavior requested by user:
    // - Tap when listening -> stop listening & send immediately
    // - Tap when not listening -> start listening immediately (no wake word!)
    if (isSpeaking && !isListening) {
      onStopSpeaking();
    }
    onToggleListening();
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

  const handleQuickSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = quickPrompt.trim();
    if (!trimmed) return;
    setQuickPrompt('');
    setMenuOpen(false);
    setTranscriptOpen(true);
    onSendPrompt(trimmed);
  };

  const buttonTitle = isListening
    ? 'Tap to stop listening & send'
    : isSpeaking
    ? 'Tap to interrupt and speak · Click text icon to read reply'
    : 'Tap to talk directly to JB (no wake word)';

  return (
    <div
      className="jb-no-drag fixed z-50 select-none"
      style={{ left: `${pos.x}px`, top: `${pos.y}px` }}
    >
      {/* Compact live caption chip while JB is replying */}
      {isSpeaking && !transcriptOpen && !menuOpen && (
        <button
          type="button"
          onClick={() => setTranscriptOpen(true)}
          title="Click to read full text of what JB is saying"
          className={`absolute max-w-[230px] px-3 py-1.5 rounded-lg border border-sky-400/50 bg-[#061224]/95 text-[11px] text-sky-100 shadow-xl truncate cursor-pointer hover:border-sky-300 ${
            openLeft ? 'right-16' : 'left-16'
          } bottom-3`}
        >
          {activeSpeechText || 'JB is replying…'}
        </button>
      )}
      {/* Live reply / listening transcript bubble */}
      {transcriptOpen && (
        <div
          className={`absolute w-80 max-w-[calc(100vw-2rem)] jb-panel-strong rounded-xl p-3.5 shadow-2xl shadow-cyan-950/50 space-y-2.5 ${
            openLeft ? 'right-0' : 'left-0'
          } ${openUp ? 'bottom-16' : 'top-16'}`}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-semibold tracking-wider uppercase text-cyan-300 flex items-center gap-1.5">
              <MessageSquareText className="w-3.5 h-3.5" />
              {isListening ? 'Listening live' : isSpeaking ? 'JB is saying' : 'Latest reply'}
            </span>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => void handleCopy()}
                title="Copy text"
                aria-label="Copy reply text"
                className="p-1 text-slate-400 hover:text-cyan-200 cursor-pointer"
              >
                {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
              </button>
              <button
                type="button"
                onClick={() => setTranscriptOpen(false)}
                title="Close"
                aria-label="Close transcript"
                className="p-1 text-slate-400 hover:text-slate-100 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          <p className="text-xs leading-relaxed text-slate-100 max-h-48 overflow-y-auto jb-scroll whitespace-pre-wrap break-words">
            {displayText}
          </p>

          <div className="flex flex-wrap items-center gap-1.5 pt-1 border-t border-cyan-400/15">
            <button
              type="button"
              onClick={onToggleListening}
              className={`px-2.5 py-1 text-[11px] font-medium rounded-lg border flex items-center gap-1 cursor-pointer ${
                isListening
                  ? 'border-emerald-400/60 bg-emerald-500/20 text-emerald-100'
                  : 'border-cyan-400/35 bg-slate-950/60 text-cyan-100 hover:bg-cyan-500/15'
              }`}
            >
              {isListening ? <MicOff className="w-3 h-3" /> : <Mic className="w-3 h-3" />}
              {isListening ? 'Stop' : 'Talk'}
            </button>
            {isSpeaking && (
              <button
                type="button"
                onClick={onStopSpeaking}
                className="px-2.5 py-1 text-[11px] font-medium rounded-lg border border-amber-400/45 bg-amber-500/15 text-amber-100 hover:bg-amber-500/25 flex items-center gap-1 cursor-pointer"
              >
                <VolumeX className="w-3 h-3" />
                Mute
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                setTranscriptOpen(false);
                onNavigate('console');
              }}
              className="ml-auto px-2.5 py-1 text-[11px] font-medium rounded-lg border border-slate-700 text-slate-300 hover:text-white cursor-pointer"
            >
              Open Console
            </button>
          </div>
        </div>
      )}

      {/* Quick features menu */}
      {menuOpen && (
        <div
          className={`absolute w-72 max-w-[calc(100vw-2rem)] jb-panel-strong rounded-xl p-3 shadow-2xl shadow-cyan-950/50 space-y-2.5 ${
            openLeft ? 'right-0' : 'left-0'
          } ${openUp ? 'bottom-16' : 'top-16'}`}
        >
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold tracking-wider uppercase text-cyan-300">
              JB Quick Actions
            </span>
            <button
              type="button"
              onClick={() => setMenuOpen(false)}
              aria-label="Close quick actions"
              className="p-0.5 text-slate-400 hover:text-white cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>

          <form onSubmit={handleQuickSubmit} className="flex items-center gap-1.5">
            <input
              type="text"
              value={quickPrompt}
              onChange={(e) => setQuickPrompt(e.target.value)}
              placeholder="Quick command..."
              className="flex-1 min-w-0 px-2.5 py-1.5 text-xs rounded-lg bg-slate-950/80 border border-slate-700 text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-cyan-400"
            />
            <button
              type="submit"
              aria-label="Send quick command"
              className="p-1.5 rounded-lg bg-cyan-500/20 border border-cyan-400/40 text-cyan-100 hover:bg-cyan-500/30 cursor-pointer"
            >
              <Send className="w-3.5 h-3.5" />
            </button>
          </form>

          <div className="grid grid-cols-2 gap-1.5 text-[11px]">
            <button
              type="button"
              onClick={() => {
                setMenuOpen(false);
                onToggleListening();
              }}
              className={`px-2.5 py-2 rounded-lg border flex items-center gap-1.5 cursor-pointer ${
                isListening
                  ? 'border-emerald-400/60 bg-emerald-500/20 text-emerald-100'
                  : 'border-slate-700 bg-slate-950/60 text-slate-200 hover:border-cyan-400/40'
              }`}
            >
              {isListening ? <MicOff className="w-3.5 h-3.5" /> : <Mic className="w-3.5 h-3.5" />}
              {isListening ? 'Stop Mic' : 'Talk Now'}
            </button>

            <button
              type="button"
              onClick={() => {
                setMenuOpen(false);
                setTranscriptOpen(true);
              }}
              className="px-2.5 py-2 rounded-lg border border-slate-700 bg-slate-950/60 text-slate-200 hover:border-cyan-400/40 flex items-center gap-1.5 cursor-pointer"
            >
              <MessageSquareText className="w-3.5 h-3.5" />
              Reply Text
            </button>

            <button
              type="button"
              onClick={() => {
                setMenuOpen(false);
                onCaptureScreen();
              }}
              className="px-2.5 py-2 rounded-lg border border-slate-700 bg-slate-950/60 text-slate-200 hover:border-cyan-400/40 flex items-center gap-1.5 cursor-pointer"
            >
              <Camera className="w-3.5 h-3.5" />
              Capture Screen
            </button>

            <button
              type="button"
              onClick={() => {
                setMenuOpen(false);
                onEnterMiniMode();
              }}
              className="px-2.5 py-2 rounded-lg border border-slate-700 bg-slate-950/60 text-slate-200 hover:border-cyan-400/40 flex items-center gap-1.5 cursor-pointer"
            >
              <Minimize2 className="w-3.5 h-3.5" />
              Mini Orb
            </button>

            <button
              type="button"
              onClick={() => {
                setMenuOpen(false);
                onNavigate('console');
              }}
              className="px-2.5 py-2 rounded-lg border border-slate-700 bg-slate-950/60 text-slate-200 hover:border-cyan-400/40 flex items-center gap-1.5 cursor-pointer"
            >
              <Terminal className="w-3.5 h-3.5" />
              Console
            </button>

            <button
              type="button"
              onClick={() => {
                setMenuOpen(false);
                onNavigate('dev');
              }}
              className="px-2.5 py-2 rounded-lg border border-slate-700 bg-slate-950/60 text-slate-200 hover:border-cyan-400/40 flex items-center gap-1.5 cursor-pointer"
            >
              <Code2 className="w-3.5 h-3.5" />
              Dev Studio
            </button>

            <button
              type="button"
              onClick={() => {
                setMenuOpen(false);
                onNavigate('settings');
              }}
              className="px-2.5 py-2 rounded-lg border border-slate-700 bg-slate-950/60 text-slate-200 hover:border-cyan-400/40 flex items-center gap-1.5 cursor-pointer"
            >
              <Settings className="w-3.5 h-3.5" />
              Settings
            </button>

            <button
              type="button"
              onClick={() => {
                setMenuOpen(false);
                if (isRunning) onEmergencyStop();
                else onStopSpeaking();
              }}
              className="px-2.5 py-2 rounded-lg border border-rose-500/40 bg-rose-950/35 text-rose-200 hover:bg-rose-900/45 flex items-center gap-1.5 cursor-pointer"
            >
              {isRunning ? <OctagonX className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
              {isRunning ? 'Stop Agent' : 'Mute Voice'}
            </button>
          </div>

          <button
            type="button"
            onClick={() => {
              setMenuOpen(false);
              onHideButton();
            }}
            className="w-full py-1.5 text-[11px] text-slate-400 hover:text-slate-200 flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <EyeOff className="w-3 h-3" />
            Hide floating button
          </button>
        </div>
      )}

      {/* Main Floating Orb Button + Quick Menu trigger badge */}
      <div className="relative">
        <button
          type="button"
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onContextMenu={(e) => {
            e.preventDefault();
            setTranscriptOpen(false);
            setMenuOpen((open) => !open);
          }}
          title={buttonTitle}
          aria-label={buttonTitle}
          className={`w-14 h-14 rounded-full bg-[#070d19]/95 border-2 flex items-center justify-center backdrop-blur-md transition-all cursor-pointer active:scale-95 ${STATE_RING[orbState]}`}
        >
          {isListening ? (
            <MicOff className="w-6 h-6 text-emerald-300" />
          ) : isSpeaking ? (
            <MessageSquareText className="w-6 h-6 text-sky-200" />
          ) : (
            <Mic className="w-6 h-6 text-cyan-200" />
          )}
        </button>

        {/* Quick actions trigger badge */}
        <button
          type="button"
          onClick={() => {
            setTranscriptOpen(false);
            setMenuOpen((open) => !open);
          }}
          title="Quick actions menu (or right-click button)"
          aria-label="Open JB quick actions"
          className="w-6 h-6 rounded-full bg-[#0b1324] border border-cyan-400/45 text-cyan-200 hover:bg-cyan-500/20 flex items-center justify-center absolute -top-1 -left-1 cursor-pointer shadow-md"
        >
          <MoreHorizontal className="w-3.5 h-3.5" />
        </button>

        {/* Dedicated live reply text badge */}
        <button
          type="button"
          onClick={() => {
            setMenuOpen(false);
            setTranscriptOpen((open) => !open);
          }}
          title="Show/hide text of what JB is saying"
          aria-label="Show reply text"
          className="w-6 h-6 rounded-full bg-[#0b1324] border border-sky-400/45 text-sky-200 hover:bg-sky-500/20 flex items-center justify-center absolute -top-1 -right-1 cursor-pointer shadow-md"
        >
          <MessageSquareText className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
}
