"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.hotkeyTool = void 0;
const _bridge_1 = require("./_bridge");
exports.hotkeyTool = {
    name: 'hotkey',
    description: 'Executes a keyboard shortcut combination such as ctrl+c, ctrl+v, alt+tab, win, ctrl+shift+s.',
    category: 'input',
    riskLevel: 'confirm',
    desktopOnly: true,
    parameters: {
        type: 'object',
        properties: {
            keys: { type: 'string', description: 'Plus-separated shortcut keys (e.g. "ctrl+c", "alt+tab", "win").' },
        },
        required: ['keys'],
    },
    execute: (args, ctx) => (0, _bridge_1.runDesktopAction)('hotkey', args, ctx, `Desktop-only: would trigger hotkey "${args.keys}" in JB Electron.`),
};
