import type { ToolDefinition } from '../agent/types';
import { runDesktopAction } from './_bridge';

export const ocrScreenTool: ToolDefinition = {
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
  execute: (args, ctx) =>
    runDesktopAction('ocr_screen', args, ctx, 'Desktop-only: runs tesseract.js OCR over screen capture in JB Electron.'),
};
