import type { ToolDefinition } from '../agent/types';
import { runDesktopAction } from './_bridge';

export const fileMoveTool: ToolDefinition = {
  name: 'file_move',
  description: 'Moves or renames a file or directory from source path to destination path.',
  category: 'files',
  riskLevel: 'confirm',
  desktopOnly: true,
  parameters: {
    type: 'object',
    properties: {
      source: { type: 'string', description: 'Current file path.' },
      destination: { type: 'string', description: 'New file path.' },
    },
    required: ['source', 'destination'],
  },
  execute: (args, ctx) =>
    runDesktopAction('file_move', args, ctx, `Desktop-only: moves "${args.source}" to "${args.destination}" in JB Electron.`),
};
