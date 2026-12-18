"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.dragTool = void 0;
const _bridge_1 = require("./_bridge");
exports.dragTool = {
    name: 'drag',
    description: 'Drags the mouse from (fromX, fromY) to (toX, toY) using left button hold.',
    category: 'input',
    riskLevel: 'confirm',
    desktopOnly: true,
    parameters: {
        type: 'object',
        properties: {
            fromX: { type: 'number', description: 'Start X coordinate.' },
            fromY: { type: 'number', description: 'Start Y coordinate.' },
            toX: { type: 'number', description: 'End X coordinate.' },
            toY: { type: 'number', description: 'End Y coordinate.' },
            monitorIndex: { type: 'number', description: 'Zero-based monitor index.' },
        },
        required: ['fromX', 'fromY', 'toX', 'toY'],
    },
    execute: (args, ctx) => (0, _bridge_1.runDesktopAction)('drag', args, ctx, `Desktop-only: would drag from (${args.fromX}, ${args.fromY}) to (${args.toX}, ${args.toY}).`),
};
