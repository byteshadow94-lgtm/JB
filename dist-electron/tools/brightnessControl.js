"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.brightnessControlTool = void 0;
const _bridge_1 = require("./_bridge");
exports.brightnessControlTool = {
    name: 'brightness_control',
    description: 'Sets the primary display brightness percentage (0-100) on supported PCs.',
    category: 'system',
    riskLevel: 'confirm',
    desktopOnly: true,
    parameters: {
        type: 'object',
        properties: {
            level: { type: 'number', description: 'Target brightness percentage from 0 to 100.' },
        },
        required: ['level'],
    },
    execute: (args, ctx) => (0, _bridge_1.runDesktopAction)('brightness_control', args, ctx, `Desktop-only: sets brightness to ${args.level}% in JB Electron.`),
};
