import type { ToolDefinition } from '../agent/types';
import { runDesktopAction } from './_bridge';

export const volumeControlTool: ToolDefinition = {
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
  execute: (args, ctx) =>
    runDesktopAction('volume_control', args, ctx, `Desktop-only: volume "${args.action}" runs in JB Electron.`),
};
