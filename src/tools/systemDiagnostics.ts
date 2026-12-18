import type { ToolDefinition } from '../agent/types';
import { runDesktopAction } from './_bridge';

export const systemDiagnosticsTool: ToolDefinition = {
  name: 'system_diagnostics',
  description: 'Returns a snapshot of PC health including CPU, RAM, GPU, battery, uptime, active window, and LAN IPs.',
  category: 'system',
  riskLevel: 'safe',
  parameters: {
    type: 'object',
    properties: {},
  },
  execute: async (args, ctx) => {
    if (ctx.platform === 'electron') {
      return runDesktopAction('system_diagnostics', args, ctx, 'Electron diagnostics unavailable.');
    }
    try {
      const res = await fetch('/api/system/stats', { signal: ctx.signal });
      const data = await res.json();
      return {
        ok: true,
        summary: `CPU ${data.cpuPercent}%, RAM ${data.ramUsedGb}/${data.ramTotalGb} GB (${data.ramPercent}%).`,
        data,
      };
    } catch (err) {
      return {
        ok: false,
        summary: 'Unable to fetch diagnostics.',
        error: err instanceof Error ? err.message : String(err),
      };
    }
  },
};
