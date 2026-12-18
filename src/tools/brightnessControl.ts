import type { ToolDefinition } from '../agent/types';
import { runDesktopAction } from './_bridge';

export const brightnessControlTool: ToolDefinition = {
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
  execute: (args, ctx) =>
    runDesktopAction('brightness_control', args, ctx, `Desktop-only: sets brightness to ${args.level}% in JB Electron.`),
};
