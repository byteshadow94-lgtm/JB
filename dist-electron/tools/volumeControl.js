"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.volumeControlTool = void 0;
const _bridge_1 = require("./_bridge");
exports.volumeControlTool = {
    name: 'volume_control',
    description: 'Gets, sets, adjusts, or mutes the PC master audio volume.',
    category: 'system',
    riskLevel: 'confirm',
    desktopOnly: true,
    parameters: {
        type: 'object',
        properties: {
            action: { type: 'string', enum: ['set', 'up', 'down', 'mute', 'unmute'], description: 'Volume operation.' },
            level: { type: 'number', description: 'Target volume percentage (0-100) when action is set.' },
        },
        required: ['action'],
    },
    execute: (args, ctx) => (0, _bridge_1.runDesktopAction)('volume_control', args, ctx, `Desktop-only: volume "${args.action}" runs in JB Electron.`),
};
