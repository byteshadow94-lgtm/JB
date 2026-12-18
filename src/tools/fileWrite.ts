import type { ToolDefinition } from '../agent/types';
import { runDesktopAction } from './_bridge';

export const fileWriteTool: ToolDefinition = {
  name: 'file_write',
  description: 'Writes or overwrites UTF-8 text content to a local file path.',
  category: 'files',
  riskLevel: 'confirm',
  desktopOnly: true,
  parameters: {
    type: 'object',
    properties: {
      path: { type: 'string', description: 'Destination file path.' },
      content: { type: 'string', description: 'Text content to write.' },
      append: { type: 'boolean', description: 'Append instead of overwriting.' },
    },
    required: ['path', 'content'],
  },
  execute: (args, ctx) =>
    runDesktopAction('file_write', args, ctx, `Desktop-only: writes local file "${args.path}" in JB Electron.`),
};
