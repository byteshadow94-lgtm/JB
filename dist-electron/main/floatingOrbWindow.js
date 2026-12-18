"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
Object.defineProperty(exports, "__esModule", { value: true });
exports.createFloatingOrbController = createFloatingOrbController;
const fs = __importStar(require("fs"));
const path = __importStar(require("path"));
function createFloatingOrbController(electron, userDataDir, preloadPath, devUrl) {
    const { BrowserWindow, screen } = electron;
    const posPath = path.join(userDataDir, 'jb-fab.json');
    let fabWindow = null;
    let expanded = false;
    let lastState = null;
    let saveTimer = null;
    const COMPACT_W = 86;
    const COMPACT_H = 86;
    const EXPANDED_W = 340;
    const EXPANDED_H = 400;
    const loadPos = () => {
        const area = screen.getPrimaryDisplay().workArea;
        try {
            if (fs.existsSync(posPath)) {
                const raw = JSON.parse(fs.readFileSync(posPath, 'utf-8'));
                if (typeof raw.x === 'number' && typeof raw.y === 'number') {
                    return { x: Math.round(raw.x), y: Math.round(raw.y) };
                }
            }
        }
        catch {
            // ignore
        }
        return {
            x: Math.round(area.x + area.width - COMPACT_W - 24),
            y: Math.round(area.y + area.height - COMPACT_H - 28),
        };
    };
    const savePos = () => {
        if (!fabWindow || fabWindow.isDestroyed())
            return;
        if (saveTimer)
            clearTimeout(saveTimer);
        saveTimer = setTimeout(() => {
            try {
                const [x, y] = fabWindow.getPosition();
                fs.writeFileSync(posPath, JSON.stringify({ x, y }, null, 2), 'utf-8');
            }
            catch {
                // ignore
            }
        }, 300);
    };
    const ensureWindow = () => {
        if (fabWindow && !fabWindow.isDestroyed())
            return fabWindow;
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
        }
        else {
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
    const setVisible = (visible) => {
        if (visible)
            show();
        else
            hide();
    };
    const sendState = (state) => {
        lastState = state;
        if (fabWindow && !fabWindow.isDestroyed()) {
            fabWindow.webContents.send('jb:fab:state', state);
        }
    };
    const setExpanded = (nextExpanded) => {
        if (!fabWindow || fabWindow.isDestroyed())
            return;
        if (expanded === nextExpanded)
            return;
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
    const moveBy = (dx, dy) => {
        if (!fabWindow || fabWindow.isDestroyed())
            return;
        const [x, y] = fabWindow.getPosition();
        fabWindow.setPosition(Math.round(x + dx), Math.round(y + dy), false);
        savePos();
    };
    const destroy = () => {
        if (saveTimer)
            clearTimeout(saveTimer);
        try {
            if (fabWindow && !fabWindow.isDestroyed())
                fabWindow.destroy();
        }
        catch {
            // ignore
        }
        fabWindow = null;
    };
    return { show, hide, setVisible, sendState, setExpanded, moveBy, destroy };
}
