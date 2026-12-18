import type { ToolDefinition } from '../agent/types';

declare global {
  var __jbNotesHook:
    | {
        add: (title: string, content: string) => void;
        list: () => Array<{ id: string; title: string; content: string; createdAt: number }>;
      }
    | undefined;
}

export const saveNoteTool: ToolDefinition = {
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

export const listNotesTool: ToolDefinition = {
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
