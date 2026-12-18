"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.listNotesTool = exports.saveNoteTool = void 0;
exports.saveNoteTool = {
    name: 'note_save',
    description: 'Saves a quick voice or text note to JB scratchpad.',
    category: 'memory',
    riskLevel: 'safe',
    parameters: {
        type: 'object',
        properties: {
            title: { type: 'string', description: 'Short note title.' },
            content: { type: 'string', description: 'Body of the note.' },
        },
        required: ['title', 'content'],
    },
    execute: async (args) => {
        const title = String(args.title ?? '').trim();
        const content = String(args.content ?? '').trim();
        if (!title || !content) {
            return { ok: false, summary: 'Both title and content are required.', error: 'MISSING_ARGS' };
        }
        globalThis.__jbNotesHook?.add(title, content);
        return {
            ok: true,
            summary: `Saved note "${title}".`,
            data: { title, content },
        };
    },
};
exports.listNotesTool = {
    name: 'note_list',
    description: 'Lists saved quick notes from JB scratchpad.',
    category: 'memory',
    riskLevel: 'safe',
    parameters: {
        type: 'object',
        properties: {},
    },
    execute: async () => {
        const notes = globalThis.__jbNotesHook?.list() ?? [];
        return {
            ok: true,
            summary: `Retrieved ${notes.length} note(s).`,
            data: { notes },
        };
    },
};
