import type { ToolDefinition } from '../agent/types';
import { runDesktopAction } from './_bridge';

export const windowManageTool: ToolDefinition = {
  name: 'window_manage',
  description:
    'Lists visible windows, moves/resizes/minimizes/maximizes/restores/snaps a window, or switches/creates Windows virtual desktops.',
  category: 'apps',
  riskLevel: 'safe',
  desktopOnly: true,
  parameters: {
    type: 'object',
    properties: {
      action: {
        type: 'string',
        enum: [
          'list',
          'move',
          'resize',
          'minimize',
          'maximize',
          'restore',
          'snap_left',
          'snap_right',
          'virtual_desktop_next',
          'virtual_desktop_prev',
          'virtual_desktop_new',
        ],
        description: 'Window or virtual desktop operation.',
      },
      title: { type: 'string', description: 'Optional partial window title (defaults to active window).' },
      x: { type: 'number', description: 'Target X position for move.' },
      y: { type: 'number', description: 'Target Y position for move.' },
      width: { type: 'number', description: 'Target width in pixels for resize.' },
      height: { type: 'number', description: 'Target height in pixels for resize.' },
    },
    required: ['action'],
  },
  execute: (args, ctx) =>
    runDesktopAction('window_manage', args, ctx, `Desktop-only: window "${args.action}" runs in JB Electron.`),
};
