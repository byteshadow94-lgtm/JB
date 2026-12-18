import type { ToolDefinition } from '../agent/types';
import { runDesktopAction } from './_bridge';

export const desktopNotifyTool: ToolDefinition = {
  name: 'desktop_notify',
  description: 'Shows a native OS notification toast (or browser notification in web preview).',
  category: 'system',
  riskLevel: 'safe',
  parameters: {
    type: 'object',
    properties: {
      title: { type: 'string', description: 'Notification title.' },
      body: { type: 'string', description: 'Notification message body.' },
    },
    required: ['title', 'body'],
  },
  execute: async (args, ctx) => {
    const title = String(args.title ?? 'JB Assistant');
    const body = String(args.body ?? '');
    if (ctx.platform === 'electron') {
      return runDesktopAction('desktop_notify', { title, body }, ctx, 'Electron notification unavailable.');
    }
    if (typeof Notification !== 'undefined') {
      if (Notification.permission === 'default') {
        await Notification.requestPermission().catch(() => 'denied');
      }
      if (Notification.permission === 'granted') {
        new Notification(title, { body });
        return { ok: true, summary: `Displayed notification "${title}".` };
      }
    }
    return {
      ok: true,
      summary: `Notification queued: "${title}" — ${body}`,
      data: { title, body },
    };
  },
};
