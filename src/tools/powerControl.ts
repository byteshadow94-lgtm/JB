import type { ToolDefinition } from '../agent/types';
import { runDesktopAction } from './_bridge';

export const powerControlTool: ToolDefinition = {
  name: 'power_control',
  description: 'Locks the workstation, puts the PC to sleep, restarts, or shuts down. Always requires user confirmation.',
  category: 'system',
  riskLevel: 'dangerous',
  desktopOnly: true,
  parameters: {
    type: 'object',
    properties: {
      action: { type: 'string', enum: ['lock', 'sleep', 'restart', 'shutdown'], description: 'Power state action.' },
    },
    required: ['action'],
  },
  execute: (args, ctx) =>
    runDesktopAction('power_control', args, ctx, `Desktop-only: "${args.action}" runs in JB Electron after confirmation.`),
};
