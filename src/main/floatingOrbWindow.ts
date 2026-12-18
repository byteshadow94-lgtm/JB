import * as fs from 'fs';
import * as path from 'path';

export interface FloatingOrbState {
  orbState: string;
  isListening: boolean;
  isRunning: boolean;
  activeSpeechText: string;
  lastReplyText: string;
  liveUserTranscript: string;
  audioLevel: number;
}

export interface FloatingOrbController {
  show: () => void;
  hide: () => void;
  setVisible: (visible: boolean) => void;
  sendState: (state: FloatingOrbState) => void;
  setExpanded: (expanded: boolean) => void;
  moveBy: (dx: number, dy: number) => void;
  destroy: () => void;
}

export function createFloatingOrbController(
  electron: any,
  userDataDir: string,
  preloadPath: string,
  devUrl?: string
): FloatingOrbController {
  const { BrowserWindow, screen } = electron;
  const posPath = path.join(userDataDir, 'jb-fab.json');
  let fabWindow: any = null;
  let expanded = false;
  let lastState: FloatingOrbState | null = null;
  let saveTimer: NodeJS.Timeout | null = null;

  const COMPACT_W = 86;
  const COMPACT_H = 86;
  const EXPANDED_W = 340;
  const EXPANDED_H = 400;

  const loadPos = (): { x: number; y: number } => {
    const area = screen.getPrimaryDisplay().workArea;
    try {
      if (fs.existsSync(posPath)) {
        const raw = JSON.parse(fs.readFileSync(posPath, 'utf-8')) as { x?: number; y?: number };
        if (typeof raw.x === 'number' && typeof raw.y === 'number') {
          return { x: Math.round(raw.x), y: Math.round(raw.y) };
        }
      }
    } catch {
      // ignore
    }
    return {
      x: Math.round(area.x + area.width - COMPACT_W - 24),
      y: Math.round(area.y + area.height - COMPACT_H - 28),
    };
  };

  const savePos = () => {
    if (!fabWindow || fabWindow.isDestroyed()) return;
    if (saveTimer) clearTimeout(saveTimer);
    saveTimer = setTimeout(() => {
      try {
        const [x, y] = fabWindow.getPosition();
        fs.writeFileSync(posPath, JSON.stringify({ x, y }, null, 2), 'utf-8');
      } catch {
        // ignore
      }
    }, 300);
  };

  const ensureWindow = () => {
    if (fabWindow && !fabWindow.isDestroyed()) return fabWindow;
    const pos = loadPos();
    fabWindow = new BrowserWindow({
      x: pos.x,
      y: pos.y,
      width: COMPACT_W,
      height: COMPACT_H,
      frame: false,
      transparent: false,
      resizable: false,
      minimizable: false,
      maximizable: false,
      skipTaskbar: true,
      alwaysOnTop: true,
      hasShadow: true,
      show: false,
      backgroundColor: '#070d19',
      webPreferences: {
        preload: preloadPath,
        contextIsolation: true,
        nodeIntegration: false,
        sandbox: true,
        backgroundThrottling: false,
      },
    });
    fabWindow.setAlwaysOnTop(true, 'screen-saver');

    fabWindow.on('moved', savePos);
    fabWindow.once('ready-to-show', () => {
      if (fabWindow && !fabWindow.isDestroyed()) {
        fabWindow.showInactive();
        if (lastState) {
          fabWindow.webContents.send('jb:fab:state', lastState);
        }
      }
    });

    if (devUrl) {
      fabWindow.loadURL(`${devUrl}#floating`);
    } else {
      const indexPath = path.join(__dirname, '../../dist/index.html');
      if (fs.existsSync(indexPath)) {
        fabWindow.loadFile(indexPath, { hash: 'floating' });
      }
    }
    return fabWindow;
  };

  const show = () => {
    const win = ensureWindow();
    if (win && !win.isDestroyed()) {
      win.setAlwaysOnTop(true, 'screen-saver');
      win.showInactive();
    }
  };

  const hide = () => {
    if (fabWindow && !fabWindow.isDestroyed()) {
      fabWindow.hide();
    }
  };

  const setVisible = (visible: boolean) => {
    if (visible) show();
    else hide();
  };

  const sendState = (state: FloatingOrbState) => {
    lastState = state;
    if (fabWindow && !fabWindow.isDestroyed()) {
      fabWindow.webContents.send('jb:fab:state', state);
    }
  };

  const setExpanded = (nextExpanded: boolean) => {
    if (!fabWindow || fabWindow.isDestroyed()) return;
    if (expanded === nextExpanded) return;
    const [curX, curY] = fabWindow.getPosition();
    const curW = expanded ? EXPANDED_W : COMPACT_W;
    const curH = expanded ? EXPANDED_H : COMPACT_H;
    const targetW = nextExpanded ? EXPANDED_W : COMPACT_W;
    const targetH = nextExpanded ? EXPANDED_H : COMPACT_H;
    expanded = nextExpanded;

    // Anchor bottom-right corner so the orb stays near where user placed it
    const anchorRight = curX + curW;
    const anchorBottom = curY + curH;
    const display = screen.getDisplayNearestPoint({ x: anchorRight, y: anchorBottom }).workArea;
    const nextX = Math.max(display.x + 8, Math.min(anchorRight - targetW, display.x + display.width - targetW - 8));
    const nextY = Math.max(display.y + 8, Math.min(anchorBottom - targetH, display.y + display.height - targetH - 8));
    fabWindow.setBounds({ x: Math.round(nextX), y: Math.round(nextY), width: targetW, height: targetH }, true);
  };

  const moveBy = (dx: number, dy: number) => {
    if (!fabWindow || fabWindow.isDestroyed()) return;
    const [x, y] = fabWindow.getPosition();
    fabWindow.setPosition(Math.round(x + dx), Math.round(y + dy), false);
    savePos();
  };

  const destroy = () => {
    if (saveTimer) clearTimeout(saveTimer);
    try {
      if (fabWindow && !fabWindow.isDestroyed()) fabWindow.destroy();
    } catch {
      // ignore
    }
    fabWindow = null;
  };

  return { show, hide, setVisible, sendState, setExpanded, moveBy, destroy };
}
