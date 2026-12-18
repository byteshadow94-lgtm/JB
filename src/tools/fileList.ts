import type { ToolDefinition } from '../agent/types';
import { runDesktopAction } from './_bridge';

export const fileListTool: ToolDefinition = {
  name: 'file_list',
  description: 'Lists files and subdirectories inside a local folder path.',
  category: 'files',
  riskLevel: 'safe',
  desktopOnly: true,
  parameters: {
    type: 'object',
    properties: {
      path: { type: 'string', description: 'Directory path to inspect.' },
    },
    required: ['path'],
  },
  execute: (args, ctx) =>
    runDesktopAction('file_list', args, ctx, `Desktop-only: lists directory "${args.path}" in JB Electron.`),
};
