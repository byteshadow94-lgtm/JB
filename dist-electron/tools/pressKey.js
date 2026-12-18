"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.pressKeyTool = void 0;
const _bridge_1 = require("./_bridge");
exports.pressKeyTool = {
    name: 'press_key',
    description: 'Presses a single keyboard key such as enter, escape, tab, backspace, up, down, left, right, space, or f1-f12.',
    category: 'input',
    riskLevel: 'confirm',
    desktopOnly: true,
    parameters: {
        type: 'object',
        properties: {
            key: { type: 'string', description: 'Key name to press.' },
        },
        required: ['key'],
    },
    execute: (args, ctx) => (0, _bridge_1.runDesktopAction)('press_key', args, ctx, `Desktop-only: would press key "${args.key}" in JB Electron.`),
};
