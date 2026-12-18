"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.wingetTool = void 0;
const _bridge_1 = require("./_bridge");
exports.wingetTool = {
    name: 'winget_manage',
    description: 'Searches, lists, installs, or uninstalls Windows software via winget (install/uninstall always ask for confirmation).',
    category: 'apps',
    riskLevel: 'confirm',
    desktopOnly: true,
    parameters: {
        type: 'object',
        properties: {
            action: {
                type: 'string',
                enum: ['search', 'list', 'install', 'uninstall'],
                description: 'winget command to execute.',
            },
            package: {
                type: 'string',
                description: 'Package name or exact winget ID (e.g. Mozilla.Firefox, VideoLAN.VLC). Required for search/install/uninstall.',
            },
        },
        required: ['action'],
    },
    execute: (args, ctx) => (0, _bridge_1.runDesktopAction)('winget_manage', args, ctx, `Desktop-only: winget "${String(args.action ?? '')}" runs in JB Electron on Windows.`),
};
