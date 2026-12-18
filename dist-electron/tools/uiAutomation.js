"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.uiClickElementTool = exports.uiGetTreeTool = void 0;
const _bridge_1 = require("./_bridge");
exports.uiGetTreeTool = {
    name: 'ui_get_tree',
    description: 'Reads the real Windows UI Automation element tree (buttons, inputs, menus, tabs, names, automation IDs, bounding boxes) of the active or named window. Prefer this over blind coordinate clicking.',
    category: 'screen',
    riskLevel: 'safe',
    desktopOnly: true,
    parameters: {
        type: 'object',
        properties: {
            windowTitle: { type: 'string', description: 'Optional partial window title (defaults to active window).' },
            maxElements: { type: 'number', description: 'Maximum elements to return (default 80, max 200).' },
            clickableOnly: { type: 'boolean', description: 'When true (default), focuses on interactive/named controls.' },
        },
    },
    execute: (args, ctx) => (0, _bridge_1.runDesktopAction)('ui_get_tree', args, ctx, 'Desktop-only: Windows UI Automation reads real window controls inside JB Electron.'),
};
exports.uiClickElementTool = {
    name: 'ui_click_element',
    description: 'Clicks a Windows UI element by name, automationId, controlType, or markId via UI Automation (more reliable than raw pixel coordinates). Falls back to screenshot + vision if not found.',
    category: 'input',
    riskLevel: 'confirm',
    desktopOnly: true,
    parameters: {
        type: 'object',
        properties: {
            name: { type: 'string', description: 'Visible label or partial name of the button/input/menu item.' },
            automationId: { type: 'string', description: 'Optional UI Automation ID.' },
            controlType: { type: 'string', description: 'Optional control type (e.g. Button, Edit, MenuItem, TabItem).' },
            markId: { type: 'number', description: 'Optional mark number from ui_get_tree or screenshot_som.' },
            windowTitle: { type: 'string', description: 'Optional partial window title.' },
        },
    },
    execute: (args, ctx) => (0, _bridge_1.runDesktopAction)('ui_click_element', args, ctx, `Desktop-only: clicking UI element "${String(args.name ?? args.automationId ?? args.markId ?? '')}" runs in JB Electron.`),
};
