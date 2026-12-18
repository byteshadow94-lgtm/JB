"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.listRunningAppsTool = void 0;
const _bridge_1 = require("./_bridge");
exports.listRunningAppsTool = {
    name: 'list_running_apps',
    description: 'Lists currently running desktop applications and visible window titles.',
    category: 'apps',
    riskLevel: 'safe',
    desktopOnly: true,
    parameters: {
        type: 'object',
        properties: {},
    },
    execute: (args, ctx) => (0, _bridge_1.runDesktopAction)('list_running_apps', args, ctx, 'Desktop-only: lists running Windows apps in JB Electron.'),
};
