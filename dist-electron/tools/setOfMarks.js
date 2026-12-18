"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.uiClickMarkTool = exports.screenshotSomTool = void 0;
const _bridge_1 = require("./_bridge");
exports.screenshotSomTool = {
    name: 'screenshot_som',
    description: 'Captures a screenshot with Set-of-Marks: detects interactive UI elements via Windows UI Automation and overlays numbered labels so you can call ui_click_mark with the exact element number.',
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
    execute: (args, ctx) => (0, _bridge_1.runDesktopAction)('screenshot_som', args, ctx, 'Desktop-only: Set-of-Marks screenshot annotation runs in JB Electron on Windows.'),
};
exports.uiClickMarkTool = {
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
    execute: (args, ctx) => (0, _bridge_1.runDesktopAction)('ui_click_mark', args, ctx, `Desktop-only: clicking Set-of-Marks element [${String(args.markId ?? '')}] runs in JB Electron.`),
};
