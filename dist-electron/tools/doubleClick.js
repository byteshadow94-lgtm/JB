"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.doubleClickTool = void 0;
const _bridge_1 = require("./_bridge");
exports.doubleClickTool = {
    name: 'double_click',
    description: 'Double-clicks the left mouse button at the given DPI-scaled coordinates (x, y).',
    category: 'input',
    riskLevel: 'confirm',
    desktopOnly: true,
    parameters: {
        type: 'object',
        properties: {
            x: { type: 'number', description: 'X coordinate.' },
            y: { type: 'number', description: 'Y coordinate.' },
            monitorIndex: { type: 'number', description: 'Zero-based monitor index.' },
        },
        required: ['x', 'y'],
    },
    execute: (args, ctx) => (0, _bridge_1.runDesktopAction)('double_click', args, ctx, `Desktop-only: would double-click (${args.x}, ${args.y}) in JB Electron.`),
};
