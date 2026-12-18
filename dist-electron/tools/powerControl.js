"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.powerControlTool = void 0;
const _bridge_1 = require("./_bridge");
exports.powerControlTool = {
    name: 'power_control',
    description: 'Locks the workstation, puts the PC to sleep, restarts, or shuts down. Always requires user confirmation.',
    category: 'system',
    riskLevel: 'dangerous',
    desktopOnly: true,
    parameters: {
        type: 'object',
        properties: {
            action: { type: 'string', enum: ['lock', 'sleep', 'restart', 'shutdown'], description: 'Power state action.' },
        },
        required: ['action'],
    },
    execute: (args, ctx) => (0, _bridge_1.runDesktopAction)('power_control', args, ctx, `Desktop-only: "${args.action}" runs in JB Electron after confirmation.`),
};
