import type { ToolDefinition } from '../agent/types';
import { runDesktopAction } from './_bridge';

export const openAppTool: ToolDefinition = {
  name: 'open_app',
  description: 'Launches an installed desktop application by name or executable path (e.g. "notepad", "chrome", "code").',
  category: 'apps',
  riskLevel: 'confirm',
  desktopOnly: true,
  parameters: {
    type: 'object',
    properties: {
      name: { type: 'string', description: 'Application name or executable path.' },
    },
    required: ['name'],
  },
  execute: (args, ctx) =>
    runDesktopAction('open_app', args, ctx, `Desktop-only: would launch "${args.name}" in JB Electron.`),
};
