import type { ToolDefinition } from '../agent/types';
import { runDesktopAction } from './_bridge';

export const processManagerTool: ToolDefinition = {
  name: 'process_manager',
  description: 'Lists top running processes by RAM usage or terminates a runaway process by PID (requires approval).',
  category: 'system',
  riskLevel: 'confirm',
  desktopOnly: true,
  parameters: {
    type: 'object',
    properties: {
      action: { type: 'string', enum: ['list', 'kill'], description: 'Operation to perform.' },
      pid: { type: 'number', description: 'Process ID to terminate when action is "kill".' },
    },
    required: ['action'],
  },
  execute: (args, ctx) =>
    runDesktopAction('process_manager', args, ctx, `Desktop-only: process "${args.action}" runs in JB Electron.`),
};
