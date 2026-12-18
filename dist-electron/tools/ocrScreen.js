"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.ocrScreenTool = void 0;
const _bridge_1 = require("./_bridge");
exports.ocrScreenTool = {
    name: 'ocr_screen',
    description: 'Fallback OCR reader (powered by tesseract.js in Electron) that extracts visible text from the screen.',
    category: 'screen',
    riskLevel: 'safe',
    desktopOnly: true,
    parameters: {
        type: 'object',
        properties: {
            monitorIndex: { type: 'number', description: 'Zero-based monitor index (default 0).' },
            language: { type: 'string', description: 'Tesseract language code (default "eng").' },
        },
    },
    execute: (args, ctx) => (0, _bridge_1.runDesktopAction)('ocr_screen', args, ctx, 'Desktop-only: runs tesseract.js OCR over screen capture in JB Electron.'),
};
