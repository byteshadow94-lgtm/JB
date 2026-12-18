"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.openUrlTool = void 0;
const _bridge_1 = require("./_bridge");
exports.openUrlTool = {
    name: 'open_url',
    description: 'Opens an HTTP or HTTPS URL in the default browser.',
    category: 'web',
    riskLevel: 'safe',
    parameters: {
        type: 'object',
        properties: {
            url: { type: 'string', description: 'Valid http:// or https:// URL.' },
        },
        required: ['url'],
    },
    execute: async (args, ctx) => {
        const raw = String(args.url ?? '').trim();
        let parsed;
        try {
            parsed = new URL(raw);
        }
        catch {
            return { ok: false, summary: `Invalid URL: "${raw}"`, error: 'INVALID_URL' };
        }
        if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
            return {
                ok: false,
                summary: `Blocked unsafe protocol "${parsed.protocol}". Only http/https allowed.`,
                error: 'UNSAFE_PROTOCOL',
            };
        }
        if (ctx.platform === 'electron') {
            return (0, _bridge_1.runDesktopAction)('open_url', { url: parsed.toString() }, ctx, 'Electron shell unavailable.');
        }
        // In web preview iframe, return a safe clickable link without calling window.open
        return {
            ok: true,
            summary: `Prepared safe link to ${parsed.hostname} (click in chat to open).`,
            data: { url: parsed.toString() },
        };
    },
};
