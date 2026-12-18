"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.clickTool = void 0;
const _bridge_1 = require("./_bridge");
exports.clickTool = {
    name: 'click',
    description: 'Clicks the left mouse button at the given DPI-scaled coordinates (x, y).',
    category: 'input',
    riskLevel: 'confirm',
    desktopOnly: true,
    parameters: {
        type: 'object',
        properties: {
            x: { type: 'number', description: 'X coordinate in logical screen pixels.' },
            y: { type: 'number', description: 'Y coordinate in logical screen pixels.' },
            monitorIndex: { type: 'number', description: 'Zero-based monitor index.' },
        },
        required: ['x', 'y'],
    },
    execute: (args, ctx) => (0, _bridge_1.runDesktopAction)('click', args, ctx, `Desktop-only: would left-click (${args.x}, ${args.y}) in JB Electron.`),
};
