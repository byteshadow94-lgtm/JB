import type { ToolDefinition } from '../agent/types';
import { runDesktopAction } from './_bridge';

export const windowManageTool: ToolDefinition = {
  name: 'window_manage',
  description: 'Minimizes, maximizes, restores, or snaps (left/right) the active window or a matching titled window.',
  category: 'apps',
  riskLevel: 'safe',
  desktopOnly: true,
  parameters: {
    type: 'object',
    properties: {
      action: {
        type: 'string',
        enum: ['minimize', 'maximize', 'restore', 'snap_left', 'snap_right'],
        description: 'Window layout operation.',
      },
      title: { type: 'string', description: 'Optional partial window title (defaults to active window).' },
    },
    required: ['action'],
  },
  execute: (args, ctx) =>
    runDesktopAction('window_manage', args, ctx, `Desktop-only: window "${args.action}" runs in JB Electron.`),
};
