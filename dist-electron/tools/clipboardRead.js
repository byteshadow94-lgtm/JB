"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.clipboardReadTool = void 0;
const _bridge_1 = require("./_bridge");
exports.clipboardReadTool = {
    name: 'clipboard_read',
    description: 'Reads the current text content from the system clipboard.',
    category: 'system',
    riskLevel: 'safe',
    parameters: {
        type: 'object',
        properties: {},
    },
    execute: async (args, ctx) => {
        if (ctx.platform === 'electron') {
            return (0, _bridge_1.runDesktopAction)('clipboard_read', args, ctx, 'Electron clipboard unavailable.');
        }
        if (typeof navigator !== 'undefined' && navigator.clipboard?.readText) {
            try {
                const text = await navigator.clipboard.readText();
                return {
                    ok: true,
                    summary: `Read ${text.length} character(s) from clipboard.`,
                    data: { text: text.slice(0, 4000) },
                };
            }
            catch (err) {
                return {
                    ok: false,
                    summary: 'Browser denied clipboard read permission.',
                    error: err instanceof Error ? err.message : String(err),
                };
            }
        }
        return (0, _bridge_1.runDesktopAction)('clipboard_read', args, ctx, 'Clipboard access unavailable in this browser.');
    },
};
