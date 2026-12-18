import type { ToolDefinition } from '../agent/types';
import { runDesktopAction } from './_bridge';

export const clipboardWriteTool: ToolDefinition = {
  name: 'clipboard_write',
  description: 'Writes text into the system clipboard.',
  category: 'system',
  riskLevel: 'safe',
  parameters: {
    type: 'object',
    properties: {
      text: { type: 'string', description: 'Text to place on the clipboard.' },
    },
    required: ['text'],
  },
  execute: async (args, ctx) => {
    const text = String(args.text ?? '');
    if (ctx.platform === 'electron') {
      return runDesktopAction('clipboard_write', { text }, ctx, 'Electron clipboard unavailable.');
    }
    if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
      try {
        await navigator.clipboard.writeText(text);
        return {
          ok: true,
          summary: `Copied ${text.length} character(s) to clipboard.`,
          data: { length: text.length },
        };
      } catch (err) {
        return {
          ok: false,
          summary: 'Browser denied clipboard write permission.',
          error: err instanceof Error ? err.message : String(err),
        };
      }
    }
    return runDesktopAction('clipboard_write', { text }, ctx, 'Clipboard access unavailable.');
  },
};
