import type { ToolDefinition } from '../agent/types';
import { runDesktopAction } from './_bridge';

export const typeTextTool: ToolDefinition = {
  name: 'type_text',
  description: 'Types literal text into the currently focused window or input field.',
  category: 'input',
  riskLevel: 'confirm',
  desktopOnly: true,
  parameters: {
    type: 'object',
    properties: {
      text: { type: 'string', description: 'Text to type.' },
    },
    required: ['text'],
  },
  execute: (args, ctx) =>
    runDesktopAction(
      'type_text',
      args,
      ctx,
      `Desktop-only: would type "${String(args.text ?? '').slice(0, 60)}" into the focused window.`
    ),
};
