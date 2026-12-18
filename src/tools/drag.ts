import type { ToolDefinition } from '../agent/types';
import { runDesktopAction } from './_bridge';

export const dragTool: ToolDefinition = {
  name: 'drag',
  description: 'Drags the mouse from (fromX, fromY) to (toX, toY) using left button hold.',
  category: 'input',
  riskLevel: 'confirm',
  desktopOnly: true,
  parameters: {
    type: 'object',
    properties: {
      fromX: { type: 'number', description: 'Start X coordinate.' },
      fromY: { type: 'number', description: 'Start Y coordinate.' },
      toX: { type: 'number', description: 'End X coordinate.' },
      toY: { type: 'number', description: 'End Y coordinate.' },
      monitorIndex: { type: 'number', description: 'Zero-based monitor index.' },
    },
    required: ['fromX', 'fromY', 'toX', 'toY'],
  },
  execute: (args, ctx) =>
    runDesktopAction(
      'drag',
      args,
      ctx,
      `Desktop-only: would drag from (${args.fromX}, ${args.fromY}) to (${args.toX}, ${args.toY}).`
    ),
};
