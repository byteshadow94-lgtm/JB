import type { ToolDefinition } from '../agent/types';
import { runDesktopAction } from './_bridge';

export const systemSettingsTool: ToolDefinition = {
  name: 'system_settings',
  description:
    'Reads or updates allowlisted Windows settings safely (dark_mode, power_plan, wifi) or opens Windows Settings pages (bluetooth, display, default_apps).',
  category: 'system',
  riskLevel: 'confirm',
  desktopOnly: true,
  parameters: {
    type: 'object',
    properties: {
      setting: {
        type: 'string',
        enum: ['dark_mode', 'power_plan', 'wifi', 'bluetooth', 'display', 'default_apps'],
        description: 'Target system setting.',
      },
      action: {
        type: 'string',
        enum: ['read', 'write'],
        description: 'Read current status or update the setting (bluetooth/display/default_apps open the Settings page).',
      },
      value: {
        type: 'string',
        description: 'New value when writing (dark_mode: on/off, power_plan: balanced/high_performance/power_saver, wifi: on/off).',
      },
    },
    required: ['setting'],
  },
  execute: (args, ctx) =>
    runDesktopAction(
      'system_settings',
      args,
      ctx,
      `Desktop-only: Windows setting "${String(args.setting ?? '')}" runs in JB Electron.`
    ),
};
