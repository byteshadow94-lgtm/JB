"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.webFetchTool = void 0;
exports.webFetchTool = {
    name: 'web_fetch',
    description: 'Fetches clean readable text content from a public HTTP/HTTPS webpage URL.',
    category: 'web',
    riskLevel: 'safe',
    parameters: {
        type: 'object',
        properties: {
            url: { type: 'string', description: 'Public http:// or https:// URL to read.' },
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
            return { ok: false, summary: `Invalid URL "${raw}".`, error: 'INVALID_URL' };
        }
        if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
            return { ok: false, summary: 'Only http/https URLs are permitted.', error: 'UNSAFE_PROTOCOL' };
        }
        try {
            const bridge = typeof window !== 'undefined' ? window.jbElectron : undefined;
            if (ctx.platform === 'electron' && bridge?.webFetch) {
                const data = await bridge.webFetch(parsed.toString());
                return {
                    ok: true,
                    summary: `Fetched ${String(data.text ?? '').length} chars from ${parsed.hostname}.`,
                    data,
                };
            }
            const res = await fetch(`/api/web/fetch?url=${encodeURIComponent(parsed.toString())}`, {
                signal: ctx.signal,
            });
            if (!res.ok) {
                const err = await res.json().catch(() => ({ error: `HTTP ${res.status}` }));
                throw new Error(err.error || `HTTP ${res.status}`);
            }
            const data = await res.json();
            return {
                ok: true,
                summary: `Fetched ${String(data.text ?? '').length} chars from ${parsed.hostname}.`,
                data,
            };
        }
        catch (err) {
            return {
                ok: false,
                summary: `Failed to fetch ${parsed.hostname}.`,
                error: err instanceof Error ? err.message : String(err),
            };
        }
    },
};
