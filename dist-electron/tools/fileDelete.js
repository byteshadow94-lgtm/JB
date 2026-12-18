"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.fileDeleteTool = void 0;
const _bridge_1 = require("./_bridge");
exports.fileDeleteTool = {
    name: 'file_delete',
    description: 'Deletes a file or directory permanently. Always requires explicit user confirmation.',
    category: 'files',
    riskLevel: 'dangerous',
    desktopOnly: true,
    parameters: {
        type: 'object',
        properties: {
            path: { type: 'string', description: 'Path to delete.' },
            recursive: { type: 'boolean', description: 'Required for non-empty directories.' },
        },
        required: ['path'],
    },
    execute: (args, ctx) => (0, _bridge_1.runDesktopAction)('file_delete', args, ctx, `Desktop-only: deletes "${args.path}" in JB Electron.`),
};
