"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.listMonitorsTool = void 0;
const _bridge_1 = require("./_bridge");
exports.listMonitorsTool = {
    name: 'list_monitors',
    description: 'Returns connected display count, bounds, DPI scale factors, and current mouse cursor coordinates.',
    category: 'screen',
    riskLevel: 'safe',
    desktopOnly: true,
    parameters: {
        type: 'object',
        properties: {},
    },
    execute: (args, ctx) => (0, _bridge_1.runDesktopAction)('list_monitors', args, ctx, 'Desktop-only: detects multi-monitor layout and DPI scaling in JB Electron.'),
};
