"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.processManagerTool = void 0;
const _bridge_1 = require("./_bridge");
exports.processManagerTool = {
    name: 'process_manager',
    description: 'Lists top running processes by RAM, kills a process by PID or name, starts a program with arguments, or launches as Administrator via UAC (destructive/admin actions require confirmation).',
    category: 'system',
    riskLevel: 'confirm',
    desktopOnly: true,
    parameters: {
        type: 'object',
        properties: {
            action: {
                type: 'string',
                enum: ['list', 'kill', 'kill_name', 'start', 'start_admin'],
                description: 'Process operation to perform.',
            },
            pid: { type: 'number', description: 'Process ID to terminate when action is "kill".' },
            name: { type: 'string', description: 'Process image name (e.g. notepad) for kill_name or start.' },
            command: { type: 'string', description: 'Executable name or full path for start/start_admin.' },
            args: { type: 'array', description: 'Optional CLI argument array for start/start_admin.' },
        },
        required: ['action'],
    },
    execute: (args, ctx) => (0, _bridge_1.runDesktopAction)('process_manager', args, ctx, `Desktop-only: process "${args.action}" runs in JB Electron.`),
};
