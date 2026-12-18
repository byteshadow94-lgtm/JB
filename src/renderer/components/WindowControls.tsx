import { useEffect, useState } from 'react';
import { Copy, Minus, Square, X } from 'lucide-react';
import { isElectronRuntime } from '../storage';

interface WindowControlsProps {
  /** Optional fallback handler for Minimize in web preview (e.g., switch to Mini Orb). */
  onFallbackMinimize?: () => void;
  /** Optional fallback handler for Close in web preview (e.g., collapse / exit Mini Orb). */
  onFallbackClose?: () => void;
  compact?: boolean;
}

/**
 * Displays familiar Windows-style caption buttons (-  □  X) on non-native environments.
 * On Windows Electron, real OS caption buttons are rendered by titleBarOverlay across every screen,
 * so this component yields to them to avoid duplicate controls.
 */
export function WindowControls({
  onFallbackMinimize,
  onFallbackClose,
  compact = false,
}: WindowControlsProps) {
  const inElectron = isElectronRuntime();
  const hasNativeControls = Boolean(inElectron && window.jbElectron?.hasNativeWindowControls);
  const [isMaximizedOrFull, setIsMaximizedOrFull] = useState(false);

  useEffect(() => {
    const onFullscreen = () => {
      setIsMaximizedOrFull(Boolean(document.fullscreenElement));
    };
    document.addEventListener('fullscreenchange', onFullscreen);
    window.jbElectron?.onMaximizedChange?.((max: boolean) => setIsMaximizedOrFull(Boolean(max)));
    return () => {
      document.removeEventListener('fullscreenchange', onFullscreen);
    };
  }, []);

  // Windows Electron renders real native -  □  X overlay controls (with Snap Layouts) over every screen
  if (hasNativeControls) {
    return null;
  }

  const handleMinimize = () => {
    if (inElectron) {
      window.jbElectron?.minimizeWindow();
    } else {
      onFallbackMinimize?.();
    }
  };

  const handleMaximize = () => {
    if (inElectron) {
      window.jbElectron?.toggleMaximizeWindow();
    } else if (document.fullscreenElement) {
      void document.exitFullscreen().catch(() => {});
    } else {
      void document.documentElement.requestFullscreen?.().catch(() => {});
    }
  };

  const handleClose = () => {
    if (inElectron) {
      window.jbElectron?.closeWindow();
    } else if (document.fullscreenElement) {
      void document.exitFullscreen().catch(() => {});
    } else {
      onFallbackClose?.();
    }
  };

  const btnSize = compact ? 'w-8 h-7' : 'w-11 h-9';

  return (
    <div
      className="jb-no-drag flex items-center shrink-0 select-none"
      role="group"
      aria-label="Window controls"
    >
      <button
        type="button"
        onClick={handleMinimize}
        title={inElectron ? 'Minimize to taskbar' : 'Minimize to Mini Orb'}
        aria-label="Minimize window"
        className={`${btnSize} flex items-center justify-center text-slate-300 hover:bg-slate-800/90 hover:text-white transition-colors cursor-pointer`}
      >
        <Minus className="w-3.5 h-3.5" />
      </button>
      <button
        type="button"
        onClick={handleMaximize}
        title={isMaximizedOrFull ? 'Restore window size' : 'Maximize window'}
        aria-label={isMaximizedOrFull ? 'Restore window' : 'Maximize window'}
        className={`${btnSize} flex items-center justify-center text-slate-300 hover:bg-slate-800/90 hover:text-white transition-colors cursor-pointer`}
      >
        {isMaximizedOrFull ? (
          <Copy className="w-3 h-3" />
        ) : (
          <Square className="w-3 h-3" />
        )}
      </button>
      <button
        type="button"
        onClick={handleClose}
        title={inElectron ? 'Hide to system tray' : 'Exit fullscreen or return'}
        aria-label={inElectron ? 'Hide window to tray' : 'Close view'}
        className={`${btnSize} flex items-center justify-center text-slate-300 hover:bg-rose-600 hover:text-white transition-colors cursor-pointer`}
      >
        <X className="w-3.5 h-3.5" />
      </button>
    </div>
  );
}
