"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.fileReadTool = void 0;
const _bridge_1 = require("./_bridge");
exports.fileReadTool = {
    name: 'file_read',
    description: 'Reads UTF-8 text content from a local file path.',
    category: 'files',
    riskLevel: 'safe',
    desktopOnly: true,
    parameters: {
        type: 'object',
        properties: {
            path: { type: 'string', description: 'Path to the file to read.' },
        },
        required: ['path'],
    },
    execute: (args, ctx) => (0, _bridge_1.runDesktopAction)('file_read', args, ctx, `Desktop-only: reads local file "${args.path}" in JB Electron.`),
};
