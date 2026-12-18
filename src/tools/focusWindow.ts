import type { ToolDefinition } from '../agent/types';
import { runDesktopAction } from './_bridge';

export const focusWindowTool: ToolDefinition = {
  name: 'focus_window',
  description: 'Brings a running application window matching the given title or process name to the foreground.',
  category: 'apps',
  riskLevel: 'safe',
  desktopOnly: true,
  parameters: {
    type: 'object',
    properties: {
      title: { type: 'string', description: 'Partial window title or process name.' },
    },
    required: ['title'],
  },
  execute: (args, ctx) =>
    runDesktopAction('focus_window', args, ctx, `Desktop-only: would focus window "${args.title}" in JB Electron.`),
};
