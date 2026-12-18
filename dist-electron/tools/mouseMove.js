"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.mouseMoveTool = void 0;
const _bridge_1 = require("./_bridge");
exports.mouseMoveTool = {
    name: 'mouse_move',
    description: 'Moves the mouse cursor to DPI-scaled screen coordinates (x, y) on the specified monitor.',
    category: 'input',
    riskLevel: 'safe',
    desktopOnly: true,
    parameters: {
        type: 'object',
        properties: {
            x: { type: 'number', description: 'Horizontal coordinate in pixels.' },
            y: { type: 'number', description: 'Vertical coordinate in pixels.' },
            monitorIndex: { type: 'number', description: 'Zero-based monitor index (default 0).' },
        },
        required: ['x', 'y'],
    },
    execute: (args, ctx) => (0, _bridge_1.runDesktopAction)('mouse_move', args, ctx, `Desktop-only: would move cursor to (${args.x}, ${args.y}) in JB Electron.`),
};
