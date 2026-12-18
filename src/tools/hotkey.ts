import type { ToolDefinition } from '../agent/types';
import { runDesktopAction } from './_bridge';

export const hotkeyTool: ToolDefinition = {
  name: 'hotkey',
  description: 'Executes a keyboard shortcut combination such as ctrl+c, ctrl+v, alt+tab, win, ctrl+shift+s.',
  category: 'input',
  riskLevel: 'confirm',
  desktopOnly: true,
  parameters: {
    type: 'object',
    properties: {
      keys: { type: 'string', description: 'Plus-separated shortcut keys (e.g. "ctrl+c", "alt+tab", "win").' },
    },
    required: ['keys'],
  },
  execute: (args, ctx) =>
    runDesktopAction(
      'hotkey',
      args,
      ctx,
      `Desktop-only: would trigger hotkey "${args.keys}" in JB Electron.`
    ),
};
