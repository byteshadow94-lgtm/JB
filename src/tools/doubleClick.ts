import type { ToolDefinition } from '../agent/types';
import { runDesktopAction } from './_bridge';

export const doubleClickTool: ToolDefinition = {
  name: 'double_click',
  description: 'Double-clicks the left mouse button at the given DPI-scaled coordinates (x, y).',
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
      'double_click',
      args,
      ctx,
      `Desktop-only: would double-click (${args.x}, ${args.y}) in JB Electron.`
    ),
};
