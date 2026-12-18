"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.fileSearchTool = void 0;
const _bridge_1 = require("./_bridge");
exports.fileSearchTool = {
    name: 'file_search',
    description: 'Searches files across the whole PC instantly using Voidtools Everything CLI (es.exe) when installed, with a recursive directory scan fallback.',
    category: 'files',
    riskLevel: 'safe',
    desktopOnly: true,
    parameters: {
        type: 'object',
        properties: {
            query: { type: 'string', description: 'Filename text to search for.' },
            directory: { type: 'string', description: 'Root folder to search (defaults to user home directory).' },
            maxDepth: { type: 'number', description: 'Max recursion depth (default 4).' },
            maxResults: { type: 'number', description: 'Max matches to return (default 20).' },
        },
        required: ['query'],
    },
    execute: (args, ctx) => (0, _bridge_1.runDesktopAction)('file_search', args, ctx, `Desktop-only: searches local files for "${args.query}" in JB Electron.`),
};
