"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.documentReadTool = void 0;
const _bridge_1 = require("./_bridge");
exports.documentReadTool = {
    name: 'document_read',
    description: 'Reads rich local documents and media: PDF (.pdf), Word (.docx), Excel (.xlsx/.xls), images (.png/.jpg/.webp/.bmp for vision), and plain text files.',
    category: 'files',
    riskLevel: 'safe',
    desktopOnly: true,
    parameters: {
        type: 'object',
        properties: {
            path: { type: 'string', description: 'Path to the local document or image file.' },
        },
        required: ['path'],
    },
    execute: (args, ctx) => (0, _bridge_1.runDesktopAction)('document_read', args, ctx, `Desktop-only: rich document parsing for "${String(args.path ?? '')}" runs in JB Electron.`),
};
