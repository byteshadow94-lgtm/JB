"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.webSearchTool = void 0;
const _bridge_1 = require("./_bridge");
exports.webSearchTool = {
    name: 'web_search',
    description: 'Searches the web for live information and returns summarized results with source links.',
    category: 'web',
    riskLevel: 'safe',
    parameters: {
        type: 'object',
        properties: {
            query: { type: 'string', description: 'Search query string.' },
        },
        required: ['query'],
    },
    execute: async (args, ctx) => {
        const query = String(args.query ?? '').trim();
        if (!query) {
            return { ok: false, summary: 'Search query is required.', error: 'EMPTY_QUERY' };
        }
        if (ctx.platform === 'electron') {
            return (0, _bridge_1.runDesktopAction)('web_search', { query }, ctx, 'Electron web search bridge unavailable.');
        }
        try {
            const res = await fetch(`/api/web/search?q=${encodeURIComponent(query)}`, {
                signal: ctx.signal,
            });
            if (!res.ok) {
                throw new Error(`HTTP ${res.status}`);
            }
            const data = await res.json();
            return {
                ok: true,
                summary: `Found ${(data.results ?? []).length} result(s) for "${query}".`,
                data,
            };
        }
        catch (err) {
            return {
                ok: false,
                summary: `Web search failed for "${query}".`,
                error: err instanceof Error ? err.message : String(err),
            };
        }
    },
};
