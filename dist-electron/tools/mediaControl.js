"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.mediaControlTool = void 0;
const _bridge_1 = require("./_bridge");
exports.mediaControlTool = {
    name: 'media_control',
    description: 'Controls active media playback across Spotify, browsers, and Windows apps (play/pause, next, previous, stop).',
    category: 'system',
    riskLevel: 'safe',
    desktopOnly: true,
    parameters: {
        type: 'object',
        properties: {
            action: {
                type: 'string',
                enum: ['play_pause', 'next_track', 'prev_track', 'stop_media'],
                description: 'Media key command.',
            },
        },
        required: ['action'],
    },
    execute: (args, ctx) => (0, _bridge_1.runDesktopAction)('media_control', args, ctx, `Desktop-only: media "${args.action}" runs in JB Electron.`),
};
