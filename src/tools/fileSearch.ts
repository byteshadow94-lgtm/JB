import type { ToolDefinition } from '../agent/types';
import { runDesktopAction } from './_bridge';

export const fileSearchTool: ToolDefinition = {
  name: 'file_search',
  description:
    'Searches files across the whole PC instantly using Voidtools Everything CLI (es.exe) when installed, with a recursive directory scan fallback.',
  category: 'files',
  riskLevel: 'safe',
  desktopOnly: true,
  parameters: {
    type: 'object',
    properties: {
      query: { type: 'string', description: 'Filename text to search for.' },
      directory: { type: 'string', description: 'Root folder to search (defaults to user home directory).' },
      maxDepth: { type: 'number', description: 'Max recursion depth (default 4).' },
      maxResults: { type: 'number', description: 'Max matches to return (default 20).' },
    },
    required: ['query'],
  },
  execute: (args, ctx) =>
    runDesktopAction('file_search', args, ctx, `Desktop-only: searches local files for "${args.query}" in JB Electron.`),
};
