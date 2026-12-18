import type { ToolDefinition } from '../agent/types';
import { runDesktopAction } from './_bridge';

export const pressKeyTool: ToolDefinition = {
  name: 'press_key',
  description: 'Presses a single keyboard key such as enter, escape, tab, backspace, up, down, left, right, space, or f1-f12.',
  category: 'input',
  riskLevel: 'confirm',
  desktopOnly: true,
  parameters: {
    type: 'object',
    properties: {
      key: { type: 'string', description: 'Key name to press.' },
    },
    required: ['key'],
  },
  execute: (args, ctx) =>
    runDesktopAction(
      'press_key',
      args,
      ctx,
      `Desktop-only: would press key "${args.key}" in JB Electron.`
    ),
};
