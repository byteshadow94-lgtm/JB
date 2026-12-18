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
const fs = __importStar(require("fs"));
const path = __importStar(require("path"));
const llmClient_1 = require("../agent/llmClient");
const projectTemplates_1 = require("../dev/projectTemplates");
const configStore_1 = require("./configStore");
const memoryStore_1 = require("./memoryStore");
const systemControl_1 = require("./systemControl");
const tray_1 = require("./tray");
// Dynamically loaded so web builds compile without requiring the Electron binary
const electron = eval('require')('electron');
const { app, BrowserWindow, globalShortcut, ipcMain, Menu, nativeImage, Notification, safeStorage, screen, session, desktopCapturer, clipboard, shell, Tray, } = electron;
let mainWindow = null;
let tray = null;
let configStore;
let memoryStore;
let isMiniMode = false;
let windowStatePath = '';
let lastNormalBounds = null;
let saveBoundsTimer = null;
function loadSavedWindowBounds() {
    try {
        if (!windowStatePath || !fs.existsSync(windowStatePath))
            return null;
        const raw = JSON.parse(fs.readFileSync(windowStatePath, 'utf-8'));
        if (typeof raw.width !== 'number' || typeof raw.height !== 'number')
            return null;
        return {
            width: raw.width,
            height: raw.height,
            x: typeof raw.x === 'number' ? raw.x : undefined,
            y: typeof raw.y === 'number' ? raw.y : undefined,
            maximized: Boolean(raw.maximized),
        };
    }
    catch {
        return null;
    }
}
function persistWindowBoundsNow() {
    if (!mainWindow || mainWindow.isDestroyed() || isMiniMode || !windowStatePath)
        return;
    try {
        const maximized = Boolean(mainWindow.isMaximized());
        if (maximized && lastNormalBounds) {
            fs.writeFileSync(windowStatePath, JSON.stringify({ ...lastNormalBounds, maximized: true }, null, 2), 'utf-8');
            return;
        }
        if (!mainWindow.isMinimized()) {
            const b = mainWindow.getBounds();
            if (b.width >= 360 && b.height >= 260) {
                lastNormalBounds = { width: b.width, height: b.height, x: b.x, y: b.y, maximized: false };
                fs.writeFileSync(windowStatePath, JSON.stringify(lastNormalBounds, null, 2), 'utf-8');
            }
        }
    }
    catch {
        // ignore write failures
    }
}
function scheduleSaveWindowBounds() {
    if (isMiniMode)
        return;
    if (saveBoundsTimer)
        clearTimeout(saveBoundsTimer);
    saveBoundsTimer = setTimeout(() => {
        saveBoundsTimer = null;
        persistWindowBoundsNow();
    }, 350);
}
function getWorkArea() {
    try {
        if (mainWindow && !mainWindow.isDestroyed()) {
            const display = screen.getDisplayMatching(mainWindow.getBounds());
            if (display?.workArea)
                return display.workArea;
        }
    }
    catch {
        // fallback to primary
    }
    return screen.getPrimaryDisplay().workArea;
}
function clampWindowBounds(bounds, area) {
    const w = Math.max(360, Math.min(Math.round(bounds.width), area.width));
    const h = Math.max(260, Math.min(Math.round(bounds.height), area.height));
    let x = typeof bounds.x === 'number' ? Math.round(bounds.x) : Math.round(area.x + (area.width - w) / 2);
    let y = typeof bounds.y === 'number' ? Math.round(bounds.y) : Math.round(area.y + (area.height - h) / 2);
    if (x < area.x - w + 120 || x > area.x + area.width - 120) {
        x = Math.round(area.x + (area.width - w) / 2);
    }
    if (y < area.y || y > area.y + area.height - 80) {
        y = Math.round(area.y + (area.height - h) / 2);
    }
    return { width: w, height: h, x, y };
}
function getPresetBounds(preset, area) {
    if (preset === 'compact') {
        return clampWindowBounds({ width: Math.min(980, area.width - 40), height: Math.min(640, area.height - 40) }, area);
    }
    if (preset === 'large') {
        return clampWindowBounds({ width: area.width - 24, height: area.height - 24 }, area);
    }
    return clampWindowBounds({ width: Math.min(1380, area.width - 80), height: Math.min(860, area.height - 60) }, area);
}
function mapWeatherCode(code) {
    if (code === 0)
        return 'Clear';
    if (code <= 3)
        return 'Partly Cloudy';
    if (code <= 48)
        return 'Fog';
    if (code <= 57)
        return 'Drizzle';
    if (code <= 67)
        return 'Rain';
    if (code <= 77)
        return 'Snow';
    if (code <= 82)
        return 'Rain Showers';
    if (code <= 86)
        return 'Snow Showers';
    if (code >= 95)
        return 'Thunderstorm';
    return 'Fair';
}
function createMainWindow() {
    const primaryArea = screen.getPrimaryDisplay().workArea;
    const savedBounds = loadSavedWindowBounds();
    const initialBounds = savedBounds
        ? clampWindowBounds(savedBounds, primaryArea)
        : getPresetBounds('standard', primaryArea);
    lastNormalBounds = { ...initialBounds, maximized: Boolean(savedBounds?.maximized) };
    const isWin = process.platform === 'win32';
    const startHidden = process.argv.includes('--hidden');
    mainWindow = new BrowserWindow({
        width: initialBounds.width,
        height: initialBounds.height,
        x: initialBounds.x,
        y: initialBounds.y,
        minWidth: 220,
        minHeight: 220,
        show: false,
        title: 'JB Assistant',
        ...(isWin
            ? {
                titleBarStyle: 'hidden',
                titleBarOverlay: {
                    color: '#05080f',
                    symbolColor: '#e2e8f0',
                    height: 56,
                },
            }
            : {
                frame: false,
            }),
        resizable: true,
        minimizable: true,
        maximizable: true,
        thickFrame: true,
        transparent: false,
        hasShadow: true,
        alwaysOnTop: false,
        backgroundColor: '#05080f',
        webPreferences: {
            preload: path.join(__dirname, 'preload.js'),
            contextIsolation: true,
            nodeIntegration: false,
            sandbox: true,
            backgroundThrottling: false,
        },
    });
    if (savedBounds?.maximized) {
        mainWindow.maximize();
    }
    mainWindow.once('ready-to-show', () => {
        const savedCfg = configStore?.load?.();
        if (savedCfg) {
            if (typeof savedCfg.windowOpacity === 'number') {
                const op = Math.max(0.65, Math.min(1, savedCfg.windowOpacity));
                mainWindow?.setOpacity(op);
            }
            if (typeof savedCfg.uiScale === 'number') {
                const zoom = Math.max(0.8, Math.min(1.25, savedCfg.uiScale));
                mainWindow?.webContents?.setZoomFactor?.(zoom);
            }
            if (savedCfg.alwaysOnTop) {
                mainWindow?.setAlwaysOnTop(true, 'floating');
            }
        }
        if (!startHidden && mainWindow && !mainWindow.isDestroyed()) {
            mainWindow.show();
            mainWindow.focus();
        }
    });
    mainWindow.on('resize', scheduleSaveWindowBounds);
    mainWindow.on('move', scheduleSaveWindowBounds);
    mainWindow.on('maximize', () => {
        if (!isMiniMode && lastNormalBounds) {
            lastNormalBounds = { ...lastNormalBounds, maximized: true };
            scheduleSaveWindowBounds();
        }
        mainWindow?.webContents?.send('jb:window:maximized', true);
    });
    mainWindow.on('unmaximize', () => {
        if (!isMiniMode && lastNormalBounds) {
            lastNormalBounds = { ...lastNormalBounds, maximized: false };
            scheduleSaveWindowBounds();
        }
        mainWindow?.webContents?.send('jb:window:maximized', false);
    });
    mainWindow.webContents.on('did-fail-load', (_e, code, desc, url) => {
        if (!mainWindow || mainWindow.isDestroyed())
            return;
        const html = `<!doctype html><html><body style="margin:0;background:#05080f;color:#e2e8f0;font-family:Segoe UI,sans-serif;display:flex;align-items:center;justify-content:center;height:100vh;"><div style="max-width:560px;padding:32px;border:1px solid #22d3ee55;border-radius:12px;background:#0b1220;"><h2 style="margin:0 0 12px;color:#67e8f9;">JB failed to load UI</h2><p style="margin:0 0 8px;">Error ${code}: ${desc}</p><p style="margin:0;font-size:12px;color:#94a3b8;word-break:break-all;">${url}</p></div></body></html>`;
        mainWindow.loadURL(`data:text/html;charset=utf-8,${encodeURIComponent(html)}`);
        mainWindow.show();
    });
    mainWindow.webContents.on('render-process-gone', (_e, details) => {
        if (!mainWindow || mainWindow.isDestroyed())
            return;
        const html = `<!doctype html><html><body style="margin:0;background:#05080f;color:#e2e8f0;font-family:Segoe UI,sans-serif;display:flex;align-items:center;justify-content:center;height:100vh;"><div style="max-width:520px;padding:32px;border:1px solid #f43f5e66;border-radius:12px;background:#0b1220;"><h2 style="margin:0 0 10px;color:#fda4af;">JB renderer stopped</h2><p style="margin:0;">Reason: ${details?.reason || 'unknown'}</p></div></body></html>`;
        mainWindow.loadURL(`data:text/html;charset=utf-8,${encodeURIComponent(html)}`);
        mainWindow.show();
    });
    const devUrl = process.env.JB_DEV_URL;
    if (devUrl) {
        mainWindow.loadURL(devUrl);
    }
    else {
        const indexPath = path.join(__dirname, '../../dist/index.html');
        if (fs.existsSync(indexPath)) {
            mainWindow.loadFile(indexPath);
        }
        else {
            const html = `<!doctype html><html><body style="margin:0;background:#05080f;color:#e2e8f0;font-family:Segoe UI,sans-serif;display:flex;align-items:center;justify-content:center;height:100vh;"><div style="max-width:520px;padding:32px;border:1px solid #f59e0b66;border-radius:12px;background:#0b1220;"><h2 style="margin:0 0 10px;color:#fcd34d;">UI bundle missing</h2><p style="margin:0;font-size:13px;">Could not find: ${indexPath}</p></div></body></html>`;
            mainWindow.loadURL(`data:text/html;charset=utf-8,${encodeURIComponent(html)}`);
            mainWindow.show();
        }
    }
    // Fallback show timer in case ready-to-show is delayed on slow Windows GPUs
    if (!startHidden) {
        setTimeout(() => {
            if (mainWindow && !mainWindow.isDestroyed() && !mainWindow.isVisible()) {
                mainWindow.show();
            }
        }, 1800);
    }
    mainWindow.on('close', (event) => {
        persistWindowBoundsNow();
        if (!app.isQuitting) {
            event.preventDefault();
            mainWindow.hide();
        }
    });
}
function setOverlayHeight(height) {
    if (process.platform !== 'win32' || !mainWindow || mainWindow.isDestroyed())
        return;
    try {
        mainWindow.setTitleBarOverlay?.({
            color: '#05080f',
            symbolColor: '#e2e8f0',
            height,
        });
    }
    catch {
        // ignore if unsupported
    }
}
function applyMiniMode(enabled) {
    if (!mainWindow || mainWindow.isDestroyed())
        return;
    if (enabled && !isMiniMode) {
        // Capture normal window bounds before shrinking to Mini Orb
        if (!mainWindow.isMaximized() && !mainWindow.isMinimized()) {
            const b = mainWindow.getBounds();
            if (b.width >= 360 && b.height >= 260) {
                lastNormalBounds = { width: b.width, height: b.height, x: b.x, y: b.y, maximized: false };
            }
        }
        else if (mainWindow.isMaximized()) {
            if (lastNormalBounds)
                lastNormalBounds = { ...lastNormalBounds, maximized: true };
            mainWindow.unmaximize();
        }
        isMiniMode = true;
        setOverlayHeight(32);
        mainWindow.setSize(220, 220, true);
        mainWindow.setAlwaysOnTop(true, 'floating');
    }
    else if (!enabled && isMiniMode) {
        isMiniMode = false;
        setOverlayHeight(56);
        const savedCfg = configStore?.load?.();
        mainWindow.setAlwaysOnTop(Boolean(savedCfg?.alwaysOnTop), 'floating');
        const area = getWorkArea();
        const restore = lastNormalBounds
            ? clampWindowBounds(lastNormalBounds, area)
            : getPresetBounds('standard', area);
        mainWindow.setBounds(restore, true);
        if (lastNormalBounds?.maximized) {
            mainWindow.maximize();
        }
    }
}
function registerHotkeys(settings) {
    globalShortcut.unregisterAll();
    const stopKey = settings?.emergencyHotkey || 'CommandOrControl+Shift+Escape';
    const summonKey = settings?.summonHotkey || 'CommandOrControl+Shift+J';
    try {
        globalShortcut.register(stopKey, () => {
            mainWindow?.webContents.send('jb:hotkey:emergency-stop');
        });
    }
    catch {
        // fallback if OS reserves key
    }
    try {
        globalShortcut.register(summonKey, () => {
            if (!mainWindow)
                return;
            if (mainWindow.isVisible())
                mainWindow.hide();
            else {
                mainWindow.show();
                mainWindow.focus();
                mainWindow.webContents.send('jb:hotkey:summon');
            }
        });
    }
    catch {
        // ignore
    }
}
function syncLoginItem(enabled) {
    try {
        app.setLoginItemSettings({
            openAtLogin: enabled,
            args: enabled ? ['--hidden'] : [],
        });
    }
    catch {
        // ignore on unsupported environments
    }
}
function isSafePublicUrl(rawUrl) {
    let parsed;
    try {
        parsed = new URL(rawUrl);
    }
    catch {
        return { ok: false, error: 'Invalid URL format.' };
    }
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
        return { ok: false, error: 'Only http:// and https:// URLs are permitted.' };
    }
    const host = parsed.hostname.toLowerCase();
    if (host === '169.254.169.254' ||
        host === 'metadata.google.internal' ||
        host === '0.0.0.0' ||
        host === '127.0.0.1' ||
        host === 'localhost' ||
        host === '::1' ||
        host.startsWith('10.') ||
        host.startsWith('192.168.') ||
        /^172\.(1[6-9]|2\d|3[0-1])\./.test(host)) {
        return { ok: false, error: 'Refused to fetch local or private network address.' };
    }
    return { ok: true, parsed };
}
function registerIpcHandlers() {
    ipcMain.handle('jb:config:load', () => configStore.load());
    ipcMain.handle('jb:config:save', (_e, settings) => {
        const result = configStore.save(settings);
        mainWindow?.setAlwaysOnTop(Boolean(settings.alwaysOnTop), 'floating');
        syncLoginItem(Boolean(settings.startOnBoot));
        registerHotkeys(settings);
        return result;
    });
    ipcMain.handle('jb:memory:load', () => memoryStore.getAll());
    ipcMain.handle('jb:memory:save', (_e, entry) => memoryStore.saveMemory(entry));
    ipcMain.handle('jb:memory:delete', (_e, id) => memoryStore.deleteMemory(id));
    ipcMain.handle('jb:reminders:save', (_e, items) => memoryStore.saveReminders(items));
    ipcMain.handle('jb:conversations:save', (_e, msgs) => memoryStore.saveConversations(msgs));
    ipcMain.handle('jb:system:stats', async () => {
        const activeWindow = await (0, systemControl_1.getActiveWindowTitle)();
        return (0, systemControl_1.collectSystemStats)(activeWindow);
    });
    ipcMain.handle('jb:tool:execute', async (_e, toolName, args) => {
        return (0, systemControl_1.executeDesktopTool)(toolName, args, {
            screen,
            desktopCapturer,
            clipboard,
            shell,
            Notification,
        });
    });
    // Standalone LLM calls directly from Node main process (works in packaged .exe without Express!)
    ipcMain.handle('jb:llm:test', async (_e, config) => {
        return (0, llmClient_1.testProviderConnection)(config);
    });
    ipcMain.handle('jb:llm:chat', async (_e, payload) => {
        return (0, llmClient_1.callLLM)(payload);
    });
    ipcMain.handle('jb:weather:fetch', async (_e, city) => {
        const geoRes = await fetch(`https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(city)}&count=1&language=en&format=json`);
        const geo = (await geoRes.json());
        const hit = geo.results?.[0];
        if (!hit)
            throw new Error(`Location "${city}" not found.`);
        const wxRes = await fetch(`https://api.open-meteo.com/v1/forecast?latitude=${hit.latitude}&longitude=${hit.longitude}&current=temperature_2m,relative_humidity_2m,weather_code,wind_speed_10m`);
        const wx = (await wxRes.json());
        return {
            city: hit.country_code ? `${hit.name}, ${hit.country_code}` : hit.name,
            temperatureC: Math.round(wx.current.temperature_2m),
            condition: mapWeatherCode(wx.current.weather_code),
            humidity: Math.round(wx.current.relative_humidity_2m),
            windKmh: Math.round(wx.current.wind_speed_10m),
            updatedAt: Date.now(),
        };
    });
    ipcMain.handle('jb:web:search', async (_e, query) => {
        const ddgRes = await fetch(`https://api.duckduckgo.com/?q=${encodeURIComponent(query)}&format=json&no_redirect=1&no_html=1`);
        const ddg = (await ddgRes.json());
        const results = [];
        if (ddg.AbstractText && ddg.AbstractURL) {
            results.push({ title: ddg.Heading || query, snippet: ddg.AbstractText, url: ddg.AbstractURL });
        }
        for (const topic of ddg.RelatedTopics ?? []) {
            if (topic.Text && topic.FirstURL && results.length < 6) {
                results.push({
                    title: topic.Text.split(' - ')[0]?.slice(0, 80) || query,
                    snippet: topic.Text,
                    url: topic.FirstURL,
                });
            }
        }
        return { query, results };
    });
    ipcMain.handle('jb:web:fetch', async (_e, rawUrl) => {
        const parsed = new URL(rawUrl);
        if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
            throw new Error('Only http:// and https:// URLs are permitted.');
        }
        const res = await fetch(parsed.toString());
        const html = await res.text();
        const text = html
            .replace(/<script[\s\S]*?<\/script>/gi, ' ')
            .replace(/<style[\s\S]*?<\/style>/gi, ' ')
            .replace(/<[^>]+>/g, ' ')
            .replace(/\s+/g, ' ')
            .trim()
            .slice(0, 6000);
        return { url: parsed.toString(), status: res.status, text };
    });
    ipcMain.handle('jb:notify', (_e, title, body) => {
        if (Notification?.isSupported?.()) {
            new Notification({ title, body }).show();
        }
    });
    ipcMain.handle('jb:window:mini', (_e, enabled) => {
        applyMiniMode(enabled);
    });
    ipcMain.handle('jb:window:mini-size', (_e, expanded) => {
        if (!mainWindow || mainWindow.isDestroyed() || !isMiniMode)
            return;
        if (expanded) {
            mainWindow.setSize(320, 390, true);
        }
        else {
            mainWindow.setSize(220, 220, true);
        }
    });
    ipcMain.handle('jb:window:pin', (_e, enabled) => {
        mainWindow?.setAlwaysOnTop(Boolean(enabled), 'floating');
    });
    ipcMain.handle('jb:window:set-size', (_e, payload) => {
        if (!mainWindow || mainWindow.isDestroyed())
            return;
        if (isMiniMode)
            applyMiniMode(false);
        if (mainWindow.isMinimized())
            mainWindow.restore();
        const area = getWorkArea();
        if (payload?.preset === 'maximized') {
            mainWindow.maximize();
            return;
        }
        if (mainWindow.isMaximized())
            mainWindow.unmaximize();
        const target = typeof payload?.width === 'number' && typeof payload?.height === 'number'
            ? clampWindowBounds({ width: payload.width, height: payload.height }, area)
            : getPresetBounds(payload?.preset || 'standard', area);
        mainWindow.setBounds(target, true);
        lastNormalBounds = { ...target, maximized: false };
        scheduleSaveWindowBounds();
    });
    ipcMain.handle('jb:window:opacity', (_e, opacity) => {
        if (!mainWindow || mainWindow.isDestroyed())
            return;
        const clamped = Math.max(0.65, Math.min(1, Number(opacity) || 1));
        mainWindow.setOpacity(clamped);
    });
    ipcMain.handle('jb:window:zoom', (_e, factor) => {
        if (!mainWindow || mainWindow.isDestroyed())
            return;
        const clamped = Math.max(0.8, Math.min(1.25, Number(factor) || 1));
        mainWindow.webContents?.setZoomFactor?.(clamped);
    });
    ipcMain.handle('jb:dev:fetch-layout', async (_e, rawUrl, rightsConfirmed) => {
        if (!rightsConfirmed) {
            throw new Error('Explicit rights confirmation is required before importing a layout.');
        }
        const check = isSafePublicUrl(rawUrl);
        if (!check.ok || !check.parsed) {
            throw new Error(check.error || 'Invalid URL.');
        }
        const res = await fetch(check.parsed.toString(), {
            headers: { 'User-Agent': 'JB-Layout-Migration/1.0' },
        });
        if (!res.ok) {
            throw new Error(`Remote server returned HTTP ${res.status}.`);
        }
        const html = await res.text();
        const cleaned = (0, projectTemplates_1.sanitizeHtmlForLayoutReference)(html, check.parsed.toString());
        return { url: check.parsed.toString(), ...cleaned };
    });
    ipcMain.handle('jb:system:autostart', (_e, enabled) => {
        syncLoginItem(Boolean(enabled));
    });
    ipcMain.on('jb:window:summon', () => {
        if (!mainWindow)
            return;
        if (isMiniMode)
            applyMiniMode(false);
        mainWindow.show();
        mainWindow.focus();
    });
    ipcMain.on('jb:window:minimize', () => mainWindow?.minimize());
    ipcMain.on('jb:window:maximize', () => {
        if (!mainWindow)
            return;
        if (mainWindow.isMaximized())
            mainWindow.unmaximize();
        else
            mainWindow.maximize();
    });
    ipcMain.on('jb:window:hide', () => mainWindow?.hide());
    ipcMain.on('jb:app:quit', () => {
        persistWindowBoundsNow();
        app.isQuitting = true;
        app.quit();
    });
}
const gotSingleInstanceLock = app.requestSingleInstanceLock();
if (!gotSingleInstanceLock) {
    app.quit();
}
else {
    app.on('second-instance', () => {
        if (!mainWindow)
            return;
        if (mainWindow.isMinimized())
            mainWindow.restore();
        mainWindow.show();
        mainWindow.focus();
        mainWindow.webContents.send('jb:hotkey:summon');
    });
}
app.whenReady().then(() => {
    if (!gotSingleInstanceLock)
        return;
    const userDataDir = app.getPath('userData');
    windowStatePath = path.join(userDataDir, 'jb-window.json');
    configStore = new configStore_1.ConfigStore(userDataDir, safeStorage);
    memoryStore = new memoryStore_1.MemoryStore(userDataDir);
    // Allow microphone capture automatically for background "Hey JB" wake word listening
    session?.defaultSession?.setPermissionRequestHandler?.((_wc, permission, callback) => {
        if (permission === 'media' || permission === 'notifications')
            callback(true);
        else
            callback(false);
    });
    registerIpcHandlers();
    createMainWindow();
    const saved = configStore.load();
    syncLoginItem(saved ? Boolean(saved.startOnBoot) : true);
    registerHotkeys(saved);
    try {
        tray = (0, tray_1.createTrayController)({
            Tray,
            Menu,
            nativeImage,
            onToggleShow: () => {
                if (!mainWindow)
                    return;
                if (mainWindow.isVisible())
                    mainWindow.hide();
                else {
                    mainWindow.show();
                    mainWindow.focus();
                }
            },
            onToggleMini: () => {
                const next = !isMiniMode;
                applyMiniMode(next);
                mainWindow?.show();
                mainWindow?.webContents.send('jb:window:mini-toggle', next);
            },
            onEmergencyStop: () => {
                mainWindow?.webContents.send('jb:hotkey:emergency-stop');
            },
            onQuit: () => {
                app.isQuitting = true;
                app.quit();
            },
        });
    }
    catch {
        tray = null;
    }
    void tray;
});
app.on('will-quit', () => {
    globalShortcut.unregisterAll();
});
app.on('window-all-closed', () => {
    if (process.platform !== 'darwin')
        app.quit();
});
