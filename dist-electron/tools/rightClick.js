"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.rightClickTool = void 0;
const _bridge_1 = require("./_bridge");
exports.rightClickTool = {
    name: 'right_click',
    description: 'Right-clicks at the given DPI-scaled coordinates (x, y) to open a context menu.',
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
    execute: (args, ctx) => (0, _bridge_1.runDesktopAction)('right_click', args, ctx, `Desktop-only: would right-click (${args.x}, ${args.y}) in JB Electron.`),
};
