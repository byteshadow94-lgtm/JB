import type { ToolDefinition } from '../agent/types';
import { runDesktopAction } from './_bridge';

export const clickTool: ToolDefinition = {
  name: 'click',
  description: 'Clicks the left mouse button at the given DPI-scaled coordinates (x, y).',
  category: 'input',
  riskLevel: 'confirm',
  desktopOnly: true,
  parameters: {
    type: 'object',
    properties: {
      x: { type: 'number', description: 'X coordinate in logical screen pixels.' },
      y: { type: 'number', description: 'Y coordinate in logical screen pixels.' },
      monitorIndex: { type: 'number', description: 'Zero-based monitor index.' },
    },
    required: ['x', 'y'],
  },
  execute: (args, ctx) =>
    runDesktopAction(
      'click',
      args,
      ctx,
      `Desktop-only: would left-click (${args.x}, ${args.y}) in JB Electron.`
    ),
};
