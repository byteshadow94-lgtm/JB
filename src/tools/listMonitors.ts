import type { ToolDefinition } from '../agent/types';
import { runDesktopAction } from './_bridge';

export const listMonitorsTool: ToolDefinition = {
  name: 'list_monitors',
  description: 'Returns connected display count, bounds, DPI scale factors, and current mouse cursor coordinates.',
  category: 'screen',
  riskLevel: 'safe',
  desktopOnly: true,
  parameters: {
    type: 'object',
    properties: {},
  },
  execute: (args, ctx) =>
    runDesktopAction('list_monitors', args, ctx, 'Desktop-only: detects multi-monitor layout and DPI scaling in JB Electron.'),
};
