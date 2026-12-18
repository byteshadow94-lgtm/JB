"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.focusWindowTool = void 0;
const _bridge_1 = require("./_bridge");
exports.focusWindowTool = {
    name: 'focus_window',
    description: 'Brings a running application window matching the given title or process name to the foreground.',
    category: 'apps',
    riskLevel: 'safe',
    desktopOnly: true,
    parameters: {
        type: 'object',
        properties: {
            title: { type: 'string', description: 'Partial window title or process name.' },
        },
        required: ['title'],
    },
    execute: (args, ctx) => (0, _bridge_1.runDesktopAction)('focus_window', args, ctx, `Desktop-only: would focus window "${args.title}" in JB Electron.`),
};
