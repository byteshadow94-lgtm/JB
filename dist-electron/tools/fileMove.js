"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.fileMoveTool = void 0;
const _bridge_1 = require("./_bridge");
exports.fileMoveTool = {
    name: 'file_move',
    description: 'Moves or renames a file or directory from source path to destination path.',
    category: 'files',
    riskLevel: 'confirm',
    desktopOnly: true,
    parameters: {
        type: 'object',
        properties: {
            source: { type: 'string', description: 'Current file path.' },
            destination: { type: 'string', description: 'New file path.' },
        },
        required: ['source', 'destination'],
    },
    execute: (args, ctx) => (0, _bridge_1.runDesktopAction)('file_move', args, ctx, `Desktop-only: moves "${args.source}" to "${args.destination}" in JB Electron.`),
};
