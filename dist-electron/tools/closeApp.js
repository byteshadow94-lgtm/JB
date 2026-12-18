"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.closeAppTool = void 0;
const _bridge_1 = require("./_bridge");
exports.closeAppTool = {
    name: 'close_app',
    description: 'Closes a running desktop application by name or process identifier. May discard unsaved changes.',
    category: 'apps',
    riskLevel: 'dangerous',
    desktopOnly: true,
    parameters: {
        type: 'object',
        properties: {
            name: { type: 'string', description: 'Process or application name to close.' },
            force: { type: 'boolean', description: 'Force terminate if true (default false).', default: false },
        },
        required: ['name'],
    },
    execute: (args, ctx) => (0, _bridge_1.runDesktopAction)('close_app', args, ctx, `Desktop-only: would close "${args.name}" in JB Electron.`),
};
