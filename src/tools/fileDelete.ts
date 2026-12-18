import type { ToolDefinition } from '../agent/types';
import { runDesktopAction } from './_bridge';

export const fileDeleteTool: ToolDefinition = {
  name: 'file_delete',
  description: 'Deletes a file or directory permanently. Always requires explicit user confirmation.',
  category: 'files',
  riskLevel: 'dangerous',
  desktopOnly: true,
  parameters: {
    type: 'object',
    properties: {
      path: { type: 'string', description: 'Path to delete.' },
      recursive: { type: 'boolean', description: 'Required for non-empty directories.' },
    },
    required: ['path'],
  },
  execute: (args, ctx) =>
    runDesktopAction('file_delete', args, ctx, `Desktop-only: deletes "${args.path}" in JB Electron.`),
};
