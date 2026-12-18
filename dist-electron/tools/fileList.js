"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.fileListTool = void 0;
const _bridge_1 = require("./_bridge");
exports.fileListTool = {
    name: 'file_list',
    description: 'Lists files and subdirectories inside a local folder path.',
    category: 'files',
    riskLevel: 'safe',
    desktopOnly: true,
    parameters: {
        type: 'object',
        properties: {
            path: { type: 'string', description: 'Directory path to inspect.' },
        },
        required: ['path'],
    },
    execute: (args, ctx) => (0, _bridge_1.runDesktopAction)('file_list', args, ctx, `Desktop-only: lists directory "${args.path}" in JB Electron.`),
};
