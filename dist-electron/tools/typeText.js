"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.typeTextTool = void 0;
const _bridge_1 = require("./_bridge");
exports.typeTextTool = {
    name: 'type_text',
    description: 'Types literal text into the currently focused window or input field.',
    category: 'input',
    riskLevel: 'confirm',
    desktopOnly: true,
    parameters: {
        type: 'object',
        properties: {
            text: { type: 'string', description: 'Text to type.' },
        },
        required: ['text'],
    },
    execute: (args, ctx) => (0, _bridge_1.runDesktopAction)('type_text', args, ctx, `Desktop-only: would type "${String(args.text ?? '').slice(0, 60)}" into the focused window.`),
};
