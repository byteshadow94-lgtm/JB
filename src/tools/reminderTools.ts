import type { ToolDefinition } from '../agent/types';

declare global {
  var __jbReminderHook:
    | {
        add: (title: string, kind: 'reminder' | 'timer' | 'alarm', dueAt: number) => void;
        list: () => Array<{ id: string; title: string; kind: string; dueAt: number; completed: boolean }>;
      }
    | undefined;
}

export const createReminderTool: ToolDefinition = {
  name: 'schedule_reminder',
  description: 'Creates a proactive reminder, countdown timer, or alarm.',
  category: 'schedule',
  riskLevel: 'safe',
  parameters: {
    type: 'object',
    properties: {
      title: { type: 'string', description: 'Short reminder title.' },
      kind: { type: 'string', enum: ['reminder', 'timer', 'alarm'], description: 'Type of scheduled alert.' },
      delaySeconds: { type: 'number', description: 'Seconds from now until the alert fires (e.g. 300 for 5 minutes).' },
    },
    required: ['title', 'delaySeconds'],
  },
  execute: async (args) => {
    const title = String(args.title ?? '').trim();
    const kind = (args.kind as 'reminder' | 'timer' | 'alarm') ?? 'reminder';
    const delaySeconds = Math.max(1, Number(args.delaySeconds ?? 60));
    const dueAt = Date.now() + delaySeconds * 1000;
    globalThis.__jbReminderHook?.add(title, kind, dueAt);
    return {
      ok: true,
      summary: `Scheduled ${kind} "${title}" in ${Math.round(delaySeconds)}s.`,
      data: { title, kind, dueAt },
    };
  },
};

export const listRemindersTool: ToolDefinition = {
  name: 'list_reminders',
  description: 'Lists active reminders, timers, and alarms.',
  category: 'schedule',
  riskLevel: 'safe',
  parameters: {
    type: 'object',
    properties: {},
  },
  execute: async () => {
    const items = globalThis.__jbReminderHook?.list() ?? [];
    return {
      ok: true,
      summary: `Found ${items.length} scheduled item(s).`,
      data: { items },
    };
  },
};
