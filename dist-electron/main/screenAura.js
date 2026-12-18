"use strict";
// Full-screen glowing PC edge aura + compact floating status pill for Windows
// Uses 4 thin non-transparent solid-color edge bars + a solid dark pill so it is
// 100% visible & click-through on Windows 11 (avoids GPU transparency bugs).
Object.defineProperty(exports, "__esModule", { value: true });
exports.createScreenAuraController = createScreenAuraController;
const AURA_COLORS = {
    listening: { hex: '#10b981', border: '#34d399', label: 'Listening — speak now' },
    thinking: { hex: '#3b82f6', border: '#60a5fa', label: 'Thinking…' },
    acting: { hex: '#06b6d4', border: '#22d3ee', label: 'Processing task…' },
    speaking: { hex: '#38bdf8', border: '#7dd3fc', label: 'JB is replying' },
    confirming: { hex: '#f59e0b', border: '#fbbf24', label: 'Awaiting your approval' },
    error: { hex: '#f43f5e', border: '#fb7185', label: 'Attention needed' },
};
function createScreenAuraController(electron) {
    const { BrowserWindow, screen } = electron;
    let edges = [];
    let pill = null;
    let pulseTimer = null;
    let pulsePhase = 0;
    let active = false;
    let lastState = '';
    let lastCaption = '';
    const buildPillHtml = (label, caption, color) => {
        const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
        const detail = esc(caption || label).slice(0, 120);
        return `<!doctype html><html><body style="margin:0;background:#060c18;color:#f1f5f9;font-family:'Segoe UI',sans-serif;height:100vh;display:flex;align-items:center;padding:0 16px;box-sizing:border-box;border:2px solid ${color};overflow:hidden;">
      <span style="width:10px;height:10px;border-radius:999px;background:${color};box-shadow:0 0 12px ${color};margin-right:12px;flex-shrink:0;"></span>
      <div style="min-width:0;flex:1;overflow:hidden;">
        <div style="font-size:10px;letter-spacing:0.16em;text-transform:uppercase;color:${color};font-weight:700;">JB · ${esc(label)}</div>
        <div style="font-size:12px;color:#e2e8f0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${detail}</div>
      </div>
    </body></html>`;
    };
    const ensureWindows = () => {
        if (edges.length === 4 && pill && !pill.isDestroyed())
            return;
        destroy();
        const area = screen.getPrimaryDisplay().bounds;
        const thickness = 5;
        const specs = [
            { x: area.x, y: area.y, width: area.width, height: thickness }, // top
            { x: area.x, y: area.y + area.height - thickness, width: area.width, height: thickness }, // bottom
            { x: area.x, y: area.y, width: thickness, height: area.height }, // left
            { x: area.x + area.width - thickness, y: area.y, width: thickness, height: area.height }, // right
        ];
        edges = specs.map((s) => {
            const win = new BrowserWindow({
                ...s,
                show: false,
                frame: false,
                transparent: false,
                resizable: false,
                movable: false,
                minimizable: false,
                maximizable: false,
                focusable: false,
                skipTaskbar: true,
                hasShadow: false,
                alwaysOnTop: true,
                backgroundColor: '#22d3ee',
            });
            win.setAlwaysOnTop(true, 'screen-saver');
            win.setIgnoreMouseEvents(true);
            win.setOpacity(0.85);
            return win;
        });
        const pillW = 360;
        const pillH = 54;
        pill = new BrowserWindow({
            x: Math.round(area.x + (area.width - pillW) / 2),
            y: Math.round(area.y + area.height - pillH - 58),
            width: pillW,
            height: pillH,
            show: false,
            frame: false,
            transparent: false,
            resizable: false,
            movable: false,
            minimizable: false,
            maximizable: false,
            focusable: false,
            skipTaskbar: true,
            hasShadow: true,
            alwaysOnTop: true,
            backgroundColor: '#060c18',
        });
        pill.setAlwaysOnTop(true, 'screen-saver');
        pill.setIgnoreMouseEvents(true);
        pill.setOpacity(0.94);
    };
    const startPulse = () => {
        if (pulseTimer)
            return;
        pulseTimer = setInterval(() => {
            if (!active)
                return;
            pulsePhase += 0.25;
            const op = 0.55 + Math.sin(pulsePhase) * 0.35;
            for (const win of edges) {
                if (win && !win.isDestroyed())
                    win.setOpacity(op);
            }
        }, 90);
    };
    const hideAll = () => {
        active = false;
        if (pulseTimer) {
            clearInterval(pulseTimer);
            pulseTimer = null;
        }
        for (const win of edges) {
            if (win && !win.isDestroyed())
                win.hide();
        }
        if (pill && !pill.isDestroyed())
            pill.hide();
    };
    const update = (state, caption = '') => {
        const info = AURA_COLORS[state];
        if (!info) {
            hideAll();
            lastState = state;
            return;
        }
        try {
            ensureWindows();
            active = true;
            for (const win of edges) {
                if (win && !win.isDestroyed()) {
                    win.setBackgroundColor(info.hex);
                    if (!win.isVisible())
                        win.showInactive();
                }
            }
            if (pill && !pill.isDestroyed()) {
                if (state !== lastState || caption !== lastCaption) {
                    pill.loadURL(`data:text/html;charset=utf-8,${encodeURIComponent(buildPillHtml(info.label, caption, info.border))}`);
                    lastState = state;
                    lastCaption = caption;
                }
                if (!pill.isVisible())
                    pill.showInactive();
            }
            startPulse();
        }
        catch {
            // ignore aura display errors
        }
    };
    const destroy = () => {
        hideAll();
        for (const win of edges) {
            try {
                if (win && !win.isDestroyed())
                    win.destroy();
            }
            catch {
                // ignore
            }
        }
        edges = [];
        try {
            if (pill && !pill.isDestroyed())
                pill.destroy();
        }
        catch {
            // ignore
        }
        pill = null;
    };
    return { update, destroy };
}
