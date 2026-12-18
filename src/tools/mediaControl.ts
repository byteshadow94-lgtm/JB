import type { ToolDefinition } from '../agent/types';
import { runDesktopAction } from './_bridge';

export const mediaControlTool: ToolDefinition = {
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
  execute: (args, ctx) =>
    runDesktopAction('media_control', args, ctx, `Desktop-only: media "${args.action}" runs in JB Electron.`),
};
