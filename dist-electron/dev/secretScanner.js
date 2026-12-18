"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.scanTextForSecrets = scanTextForSecrets;
exports.scanFilesForSecrets = scanFilesForSecrets;
const SECRET_RULES = [
    {
        rule: 'Private Key Header',
        severity: 'high',
        regex: /-----BEGIN (?:RSA |EC |DSA |OPENSSH )?PRIVATE KEY-----/g,
    },
    {
        rule: 'AWS Access Key ID',
        severity: 'high',
        regex: /\bAKIA[0-9A-Z]{16}\b/g,
    },
    {
        rule: 'GitHub Personal Access Token',
        severity: 'high',
        regex: /\bgh[pousr]_[A-Za-z0-9_]{30,}\b/g,
    },
    {
        rule: 'OpenAI / Provider API Key',
        severity: 'high',
        regex: /\bsk-[A-Za-z0-9_-]{24,}\b/g,
    },
    {
        rule: 'Google API Key',
        severity: 'high',
        regex: /\bAIza[0-9A-Za-z\-_]{35}\b/g,
    },
    {
        rule: 'Slack Bot/User Token',
        severity: 'high',
        regex: /\bxox[baprs]-[0-9A-Za-z-]{16,}\b/g,
    },
    {
        rule: 'Stripe Secret Key',
        severity: 'high',
        regex: /\bsk_(?:live|test)_[0-9a-zA-Z]{20,}\b/g,
    },
    {
        rule: 'Database URI With Embedded Password',
        severity: 'high',
        regex: /\b(?:postgres|postgresql|mongodb(?:\+srv)?|mysql):\/\/[^:\s'"]+:[^@\s'"]{4,}@[^\s'"]+/gi,
    },
    {
        rule: 'JSON Web Token (JWT)',
        severity: 'medium',
        regex: /\beyJ[A-Za-z0-9_-]{12,}\.eyJ[A-Za-z0-9_-]{12,}\.[A-Za-z0-9_-]{10,}\b/g,
    },
    {
        rule: 'Hardcoded Secret / Token Assignment',
        severity: 'medium',
        regex: /\b(?:api[_-]?key|client[_-]?secret|auth[_-]?token|password)\s*[:=]\s*['"][A-Za-z0-9_./+\-=]{16,}['"]/gi,
    },
];
function redactMatch(raw) {
    if (raw.length <= 10)
        return '[REDACTED]';
    return `${raw.slice(0, 5)}••••${raw.slice(-3)}`;
}
/**
 * Defensive local credential/secret scanner for source code files prior to git push.
 * Always redacts matched values so plaintext secrets are never exposed in logs or reports.
 */
function scanTextForSecrets(content, filePath = 'snippet') {
    const findings = [];
    const lines = content.split(/\r?\n/);
    for (let i = 0; i < lines.length; i++) {
        const line = lines[i] ?? '';
        // Skip obvious placeholder examples
        if (/MY_.*_KEY|your[_-]?api[_-]?key|example\.com|process\.env\./i.test(line) && !line.includes('BEGIN ')) {
            continue;
        }
        for (const def of SECRET_RULES) {
            def.regex.lastIndex = 0;
            const match = def.regex.exec(line);
            if (match) {
                findings.push({
                    id: `sec_${i + 1}_${findings.length}_${Math.random().toString(36).slice(2, 6)}`,
                    rule: def.rule,
                    severity: def.severity,
                    filePath,
                    line: i + 1,
                    preview: redactMatch(match[0]),
                });
            }
        }
    }
    return findings;
}
function scanFilesForSecrets(files) {
    const results = [];
    for (const file of files) {
        if (file.path.endsWith('.example') || file.path.endsWith('.md'))
            continue;
        results.push(...scanTextForSecrets(file.content, file.path));
    }
    return results;
}
