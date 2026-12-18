"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.systemDiagnosticsTool = void 0;
const _bridge_1 = require("./_bridge");
exports.systemDiagnosticsTool = {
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
            return (0, _bridge_1.runDesktopAction)('system_diagnostics', args, ctx, 'Electron diagnostics unavailable.');
        }
        try {
            const res = await fetch('/api/system/stats', { signal: ctx.signal });
            const data = await res.json();
            return {
                ok: true,
                summary: `CPU ${data.cpuPercent}%, RAM ${data.ramUsedGb}/${data.ramTotalGb} GB (${data.ramPercent}%).`,
                data,
            };
        }
        catch (err) {
            return {
                ok: false,
                summary: 'Unable to fetch diagnostics.',
                error: err instanceof Error ? err.message : String(err),
            };
        }
    },
};
