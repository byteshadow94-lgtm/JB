import type { ToolDefinition } from '../agent/types';
import { runDesktopAction } from './_bridge';

export const rightClickTool: ToolDefinition = {
  name: 'right_click',
  description: 'Right-clicks at the given DPI-scaled coordinates (x, y) to open a context menu.',
  category: 'input',
  riskLevel: 'confirm',
  desktopOnly: true,
  parameters: {
    type: 'object',
    properties: {
      x: { type: 'number', description: 'X coordinate.' },
      y: { type: 'number', description: 'Y coordinate.' },
      monitorIndex: { type: 'number', description: 'Zero-based monitor index.' },
    },
    required: ['x', 'y'],
  },
  execute: (args, ctx) =>
    runDesktopAction(
      'right_click',
      args,
      ctx,
      `Desktop-only: would right-click (${args.x}, ${args.y}) in JB Electron.`
    ),
};
