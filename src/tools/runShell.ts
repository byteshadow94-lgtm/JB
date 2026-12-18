import type { ToolDefinition } from '../agent/types';
import { runDesktopAction } from './_bridge';

export const runShellTool: ToolDefinition = {
  name: 'run_shell',
  description: 'Runs a PowerShell or CMD command on the host PC and returns stdout/stderr. System-modifying commands require user approval.',
  category: 'shell',
  riskLevel: 'confirm',
  desktopOnly: true,
  parameters: {
    type: 'object',
    properties: {
      command: { type: 'string', description: 'Command string to execute.' },
      shell: { type: 'string', enum: ['powershell', 'cmd'], description: 'Target shell (default powershell).' },
      cwd: { type: 'string', description: 'Optional working directory.' },
    },
    required: ['command'],
  },
  execute: (args, ctx) =>
    runDesktopAction(
      'run_shell',
      args,
      ctx,
      `Desktop-only: would run ${String(args.shell ?? 'powershell')} command in JB Electron.`
    ),
};
