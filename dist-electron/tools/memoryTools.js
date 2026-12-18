"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.recallMemoryTool = exports.rememberFactTool = void 0;
exports.rememberFactTool = {
    name: 'memory_save',
    description: 'Saves a persistent fact, name, or preference about the user into JB memory.',
    category: 'memory',
    riskLevel: 'safe',
    parameters: {
        type: 'object',
        properties: {
            key: { type: 'string', description: 'Short label for the memory (e.g. "preferred_browser").' },
            value: { type: 'string', description: 'Information to remember.' },
            category: {
                type: 'string',
                enum: ['profile', 'preference', 'fact', 'conversation'],
                description: 'Memory category.',
            },
        },
        required: ['key', 'value'],
    },
    execute: async (args) => {
        const key = String(args.key ?? '').trim();
        const value = String(args.value ?? '').trim();
        const category = args.category ?? 'fact';
        if (!key || !value) {
            return { ok: false, summary: 'Both key and value are required.', error: 'MISSING_ARGS' };
        }
        globalThis.__jbMemoryHook?.remember(key, value, category);
        return {
            ok: true,
            summary: `Saved memory "${key}".`,
            data: { key, value, category },
        };
    },
};
exports.recallMemoryTool = {
    name: 'memory_recall',
    description: 'Lists stored persistent memories about the user and their preferences.',
    category: 'memory',
    riskLevel: 'safe',
    parameters: {
        type: 'object',
        properties: {},
    },
    execute: async () => {
        const entries = globalThis.__jbMemoryHook?.list() ?? [];
        return {
            ok: true,
            summary: `Retrieved ${entries.length} memory item(s).`,
            data: { entries },
        };
    },
};
