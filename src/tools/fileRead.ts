import type { ToolDefinition } from '../agent/types';
import { runDesktopAction } from './_bridge';

export const fileReadTool: ToolDefinition = {
  name: 'file_read',
  description: 'Reads UTF-8 text content from a local file path.',
  category: 'files',
  riskLevel: 'safe',
  desktopOnly: true,
  parameters: {
    type: 'object',
    properties: {
      path: { type: 'string', description: 'Path to the file to read.' },
    },
    required: ['path'],
  },
  execute: (args, ctx) =>
    runDesktopAction('file_read', args, ctx, `Desktop-only: reads local file "${args.path}" in JB Electron.`),
};
