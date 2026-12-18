import type { ToolDefinition } from '../agent/types';
import { runDesktopAction } from './_bridge';

export const screenshotSomTool: ToolDefinition = {
  name: 'screenshot_som',
  description:
    'Captures a screenshot with Set-of-Marks: detects interactive UI elements via Windows UI Automation and overlays numbered labels so you can call ui_click_mark with the exact element number.',
  category: 'screen',
  riskLevel: 'safe',
  desktopOnly: true,
  parameters: {
    type: 'object',
    properties: {
      monitorIndex: { type: 'number', description: 'Monitor index (default 0).' },
      windowTitle: { type: 'string', description: 'Optional partial window title to inspect.' },
      maxElements: { type: 'number', description: 'Max numbered marks to annotate (default 60).' },
    },
  },
  execute: (args, ctx) =>
    runDesktopAction(
      'screenshot_som',
      args,
      ctx,
      'Desktop-only: Set-of-Marks screenshot annotation runs in JB Electron on Windows.'
    ),
};

export const uiClickMarkTool: ToolDefinition = {
  name: 'ui_click_mark',
  description: 'Clicks a numbered element from the most recent screenshot_som or ui_get_tree capture (e.g. markId: 14).',
  category: 'input',
  riskLevel: 'confirm',
  desktopOnly: true,
  parameters: {
    type: 'object',
    properties: {
      markId: { type: 'number', description: 'Numbered mark label shown on the screenshot.' },
    },
    required: ['markId'],
  },
  execute: (args, ctx) =>
    runDesktopAction(
      'ui_click_mark',
      args,
      ctx,
      `Desktop-only: clicking Set-of-Marks element [${String(args.markId ?? '')}] runs in JB Electron.`
    ),
};
