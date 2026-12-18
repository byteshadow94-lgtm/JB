import type { ToolDefinition } from '../agent/types';
import { runDesktopAction } from './_bridge';

export const wingetTool: ToolDefinition = {
  name: 'winget_manage',
  description: 'Searches, lists, installs, or uninstalls Windows software via winget (install/uninstall always ask for confirmation).',
  category: 'apps',
  riskLevel: 'confirm',
  desktopOnly: true,
  parameters: {
    type: 'object',
    properties: {
      action: {
        type: 'string',
        enum: ['search', 'list', 'install', 'uninstall'],
        description: 'winget command to execute.',
      },
      package: {
        type: 'string',
        description: 'Package name or exact winget ID (e.g. Mozilla.Firefox, VideoLAN.VLC). Required for search/install/uninstall.',
      },
    },
    required: ['action'],
  },
  execute: (args, ctx) =>
    runDesktopAction(
      'winget_manage',
      args,
      ctx,
      `Desktop-only: winget "${String(args.action ?? '')}" runs in JB Electron on Windows.`
    ),
};
