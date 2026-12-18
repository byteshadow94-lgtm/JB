"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.classifyToolRisk = classifyToolRisk;
exports.shouldRequestConfirmation = shouldRequestConfirmation;
exports.buildConfirmationRequest = buildConfirmationRequest;
const DANGEROUS_SHELL_PATTERNS = [
    { pattern: /\b(rm|del|erase|rmdir|rd|remove-item)\b/i, reason: 'Deletes files or directories' },
    { pattern: /\b(format|diskpart|chkdsk|bcdedit|sfc|dism)\b/i, reason: 'Modifies disk or OS system state' },
    { pattern: /\b(reg\s+(add|delete|import)|set-itemproperty.*hk)/i, reason: 'Modifies Windows registry' },
    { pattern: /\b(shutdown|restart-computer|stop-computer|logoff)\b/i, reason: 'Shuts down or restarts the system' },
    { pattern: /\b(taskkill|stop-process|kill)\b/i, reason: 'Terminates a running process' },
    { pattern: /\b(netsh|set-net|firewall|sc\s+(stop|delete|config))\b/i, reason: 'Modifies system services or network rules' },
    { pattern: /\b(curl|wget|invoke-webrequest|iwr)\b.*(\||iex|invoke-expression)/i, reason: 'Downloads and executes remote code' },
    { pattern: /\b(npm\s+install\s+-g|winget\s+(install|uninstall)|choco\s+(install|uninstall))\b/i, reason: 'Installs or removes software globally' },
    { pattern: /\b(git\s+push|vercel\s+--prod|netlify\s+deploy|firebase\s+deploy)\b/i, reason: 'Pushes code or deploys to production' },
    { pattern: /\b(drop\s+table|drop\s+database|truncate\s+table|prisma\s+migrate\s+reset)\b/i, reason: 'Modifies or deletes database data' },
    { pattern: /\b(sudo|chmod|chown|mkfs|dd)\b/i, reason: 'Privileged system command' },
];
const DANGEROUS_HOTKEYS = ['alt+f4', 'ctrl+w', 'ctrl+q', 'ctrl+shift+q', 'win+l', 'alt+shift+tab'];
const SENSITIVE_TEXT_HINTS = /\b(send|submit|pay|purchase|checkout|transfer|wire|delete account|confirm order)\b/i;
function classifyToolRisk(toolCall, toolDef) {
    const name = toolCall.name;
    const args = toolCall.arguments || {};
    if (name === 'file_delete') {
        return {
            risk: 'dangerous',
            reason: `Delete file or folder: ${String(args.path ?? 'target path')}`,
        };
    }
    if (name === 'file_write') {
        return {
            risk: 'confirm',
            reason: `Write or overwrite file: ${String(args.path ?? 'target path')}`,
        };
    }
    if (name === 'file_move') {
        return {
            risk: 'confirm',
            reason: `Move/rename ${String(args.source ?? '')} to ${String(args.destination ?? '')}`,
        };
    }
    if (name === 'run_shell') {
        const cmd = String(args.command ?? '');
        for (const rule of DANGEROUS_SHELL_PATTERNS) {
            if (rule.pattern.test(cmd)) {
                return {
                    risk: 'dangerous',
                    reason: `${rule.reason}: "${cmd.slice(0, 120)}"`,
                };
            }
        }
        return {
            risk: 'confirm',
            reason: `Execute shell command: "${cmd.slice(0, 120)}"`,
        };
    }
    if (name === 'close_app') {
        return {
            risk: 'dangerous',
            reason: `Close application "${String(args.name ?? 'unknown')}" (unsaved work may be lost)`,
        };
    }
    if (name === 'process_manager') {
        const action = String(args.action ?? 'list');
        if (action === 'kill' || action === 'kill_name') {
            const target = action === 'kill' ? `PID ${String(args.pid ?? 'unknown')}` : `"${String(args.name ?? 'unknown')}"`;
            return {
                risk: 'dangerous',
                reason: `Terminate process ${target} (unsaved work may be lost)`,
            };
        }
        if (action === 'start_admin') {
            return {
                risk: 'dangerous',
                reason: `Launch "${String(args.command ?? args.name ?? 'program')}" with administrator privileges (UAC)`,
            };
        }
        if (action === 'start') {
            return {
                risk: 'confirm',
                reason: `Start process "${String(args.command ?? args.name ?? 'program')}"`,
            };
        }
        return { risk: 'safe', reason: 'List running processes (read-only).' };
    }
    if (name === 'winget_manage') {
        const action = String(args.action ?? 'search');
        const pkg = String(args.package ?? '');
        if (action === 'install' || action === 'uninstall') {
            return {
                risk: 'dangerous',
                reason: `${action === 'install' ? 'Install' : 'Uninstall'} software package "${pkg}" via winget`,
            };
        }
        return { risk: 'safe', reason: `Query winget (${action}).` };
    }
    if (name === 'system_settings') {
        const action = String(args.action ?? 'read');
        if (action === 'write') {
            return {
                risk: 'confirm',
                reason: `Change Windows setting "${String(args.setting ?? 'unknown')}" to "${String(args.value ?? '')}"`,
            };
        }
        return { risk: 'safe', reason: `Read or open Windows setting "${String(args.setting ?? 'unknown')}".` };
    }
    if (name === 'macro_run') {
        return {
            risk: 'confirm',
            reason: `Replay recorded macro "${String(args.name ?? args.id ?? 'skill')}"`,
        };
    }
    if (name === 'power_control') {
        const action = String(args.action ?? 'power action');
        return {
            risk: action === 'lock' ? 'confirm' : 'dangerous',
            reason: `System power action: ${action}`,
        };
    }
    if (name === 'hotkey') {
        const keys = String(args.keys ?? '').toLowerCase().replace(/\s+/g, '');
        if (DANGEROUS_HOTKEYS.some((combo) => keys.includes(combo))) {
            return {
                risk: 'confirm',
                reason: `Press sensitive hotkey combo: ${String(args.keys)}`,
            };
        }
    }
    if (name === 'type_text') {
        const text = String(args.text ?? '');
        if (SENSITIVE_TEXT_HINTS.test(text)) {
            return {
                risk: 'confirm',
                reason: `Text input may confirm a sensitive action or message`,
            };
        }
    }
    const baseRisk = toolDef?.riskLevel ?? 'confirm';
    if (baseRisk === 'dangerous') {
        return { risk: 'dangerous', reason: `Tool "${name}" is marked high-risk.` };
    }
    if (baseRisk === 'confirm') {
        return { risk: 'confirm', reason: `Tool "${name}" modifies system or UI state.` };
    }
    return { risk: 'safe', reason: `Read-only or low-impact tool "${name}".` };
}
function shouldRequestConfirmation(safetyMode, risk) {
    if (safetyMode === 'ask_every')
        return true;
    if (safetyMode === 'autonomous')
        return risk === 'dangerous';
    return risk === 'confirm' || risk === 'dangerous';
}
function buildConfirmationRequest(toolCall, risk, reason) {
    const preview = JSON.stringify(toolCall.arguments ?? {}, null, 2);
    return {
        id: `confirm_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
        toolCall,
        risk,
        reason,
        preview: preview.length > 420 ? `${preview.slice(0, 420)}\n...` : preview,
    };
}
