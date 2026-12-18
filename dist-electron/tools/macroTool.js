"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.macroRunTool = exports.macroListTool = void 0;
exports.macroListTool = {
    name: 'macro_list',
    description: 'Lists saved keyboard/mouse/UI macro skills recorded in JB.',
    category: 'schedule',
    riskLevel: 'safe',
    parameters: {
        type: 'object',
        properties: {},
    },
    execute: async () => {
        const macros = globalThis.__jbMacroHook?.list() ?? [];
        return {
            ok: true,
            summary: `Found ${macros.length} saved macro skill(s).`,
            data: {
                macros: macros.map((m) => ({
                    id: m.id,
                    name: m.name,
                    triggerPhrase: m.triggerPhrase,
                    description: m.description,
                    stepCount: m.steps.length,
                })),
            },
        };
    },
};
exports.macroRunTool = {
    name: 'macro_run',
    description: 'Replays a saved macro skill by its name or ID (asks for confirmation before executing recorded steps).',
    category: 'schedule',
    riskLevel: 'confirm',
    parameters: {
        type: 'object',
        properties: {
            name: { type: 'string', description: 'Macro name or ID to replay.' },
            id: { type: 'string', description: 'Optional exact macro ID.' },
        },
    },
    execute: async (args) => {
        const key = String(args.id ?? args.name ?? '').trim();
        if (!key)
            return { ok: false, summary: 'Macro name or ID is required.', error: 'MISSING_MACRO' };
        if (!globalThis.__jbMacroHook) {
            return { ok: false, summary: 'Macro runner is unavailable.', error: 'UNAVAILABLE' };
        }
        return globalThis.__jbMacroHook.run(key);
    },
};
