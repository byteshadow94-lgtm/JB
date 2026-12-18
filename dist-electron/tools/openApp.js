"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.openAppTool = void 0;
const _bridge_1 = require("./_bridge");
exports.openAppTool = {
    name: 'open_app',
    description: 'Launches an installed desktop application by name or executable path (e.g. "notepad", "chrome", "code").',
    category: 'apps',
    riskLevel: 'confirm',
    desktopOnly: true,
    parameters: {
        type: 'object',
        properties: {
            name: { type: 'string', description: 'Application name or executable path.' },
        },
        required: ['name'],
    },
    execute: (args, ctx) => (0, _bridge_1.runDesktopAction)('open_app', args, ctx, `Desktop-only: would launch "${args.name}" in JB Electron.`),
};
