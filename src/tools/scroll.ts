import type { ToolDefinition } from '../agent/types';
import { runDesktopAction } from './_bridge';

export const scrollTool: ToolDefinition = {
  name: 'scroll',
  description: 'Scrolls the mouse wheel vertically or horizontally.',
  category: 'input',
  riskLevel: 'safe',
  desktopOnly: true,
  parameters: {
    type: 'object',
    properties: {
      deltaY: { type: 'number', description: 'Vertical scroll amount (negative scrolls up, positive scrolls down).' },
      deltaX: { type: 'number', description: 'Optional horizontal scroll amount.' },
    },
    required: ['deltaY'],
  },
  execute: (args, ctx) =>
    runDesktopAction(
      'scroll',
      args,
      ctx,
      `Desktop-only: would scroll by (${args.deltaX ?? 0}, ${args.deltaY}) in JB Electron.`
    ),
};
