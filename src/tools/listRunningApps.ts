import type { ToolDefinition } from '../agent/types';
import { runDesktopAction } from './_bridge';

export const listRunningAppsTool: ToolDefinition = {
  name: 'list_running_apps',
  description: 'Lists currently running desktop applications and visible window titles.',
  category: 'apps',
  riskLevel: 'safe',
  desktopOnly: true,
  parameters: {
    type: 'object',
    properties: {},
  },
  execute: (args, ctx) =>
    runDesktopAction('list_running_apps', args, ctx, 'Desktop-only: lists running Windows apps in JB Electron.'),
};
