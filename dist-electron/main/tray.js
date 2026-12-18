"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.createTrayController = createTrayController;
function createTrayController(params) {
    // Minimal 16x16 cyan arc-reactor PNG data URL
    const svgIcon = `
    <svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 32 32">
      <rect width="32" height="32" rx="8" fill="#05080F"/>
      <circle cx="16" cy="16" r="10" fill="none" stroke="#22D3EE" stroke-width="2.5"/>
      <circle cx="16" cy="16" r="4" fill="#22D3EE"/>
    </svg>
  `.trim();
    const dataUrl = `data:image/svg+xml;base64,${Buffer.from(svgIcon).toString('base64')}`;
    const icon = params.nativeImage.createFromDataURL(dataUrl);
    const tray = new params.Tray(icon);
    tray.setToolTip('JB — Desktop AI Assistant');
    const menu = params.Menu.buildFromTemplate([
        { label: 'Show / Hide JB', click: params.onToggleShow },
        { label: 'Toggle Mini Orb Mode', click: params.onToggleMini },
        { type: 'separator' },
        { label: 'Emergency Stop Agent', click: params.onEmergencyStop },
        { type: 'separator' },
        { label: 'Quit JB', click: params.onQuit },
    ]);
    tray.setContextMenu(menu);
    tray.on('double-click', params.onToggleShow);
    return tray;
}
