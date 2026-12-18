"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.securityScanSecretsTool = exports.devPlatformConnectTool = exports.devGitStatusTool = exports.devRunTestsTool = exports.devWriteFileTool = exports.devScaffoldProjectTool = void 0;
const projectTemplates_1 = require("../dev/projectTemplates");
const secretScanner_1 = require("../dev/secretScanner");
const _bridge_1 = require("./_bridge");
exports.devScaffoldProjectTool = {
    name: 'dev_scaffold_project',
    description: 'Scaffolds a full-stack website project (React/Vite or Next.js frontend, Express/FastAPI/none backend, SQLite/Postgres/MongoDB/none database, tests, and .env.example). Writes to Desktop in Electron and opens live preview in the Dev Studio panel.',
    category: 'files',
    riskLevel: 'confirm',
    parameters: {
        type: 'object',
        properties: {
            projectName: { type: 'string', description: 'Folder/app name (e.g. my-portfolio).' },
            description: { type: 'string', description: 'Short description of the app.' },
            frontend: { type: 'string', enum: ['react-vite', 'nextjs'], description: 'Frontend stack.' },
            backend: { type: 'string', enum: ['express', 'fastapi', 'none'], description: 'Backend stack.' },
            database: { type: 'string', enum: ['sqlite', 'postgres', 'mongodb', 'none'], description: 'Database choice.' },
        },
        required: ['projectName'],
    },
    execute: async (args, ctx) => {
        const config = {
            projectName: String(args.projectName ?? 'jb-web-app'),
            description: String(args.description ?? 'Full-stack web application scaffolded by JB Dev Studio.'),
            frontend: args.frontend === 'nextjs' ? 'nextjs' : 'react-vite',
            backend: args.backend === 'fastapi' ? 'fastapi' : args.backend === 'none' ? 'none' : 'express',
            database: args.database === 'postgres'
                ? 'postgres'
                : args.database === 'mongodb'
                    ? 'mongodb'
                    : args.database === 'none'
                        ? 'none'
                        : 'sqlite',
        };
        const files = (0, projectTemplates_1.generateFullStackProject)(config);
        globalThis.__jbDevHook?.loadProject(config, files);
        globalThis.__jbDevHook?.logAudit({
            category: 'dev',
            action: 'scaffold_project',
            target: config.projectName,
            status: 'completed',
            detail: `${config.frontend} + ${config.backend} + ${config.database} (${files.length} files)`,
        });
        if (ctx.platform === 'electron') {
            return (0, _bridge_1.runDesktopAction)('dev_scaffold_project', { ...config, files }, ctx, 'Scaffolded project in Dev Studio.');
        }
        return {
            ok: true,
            summary: `Generated "${config.projectName}" (${files.length} files) in Dev Studio with live preview. Run in JB Electron to write directly to your Desktop.`,
            data: { config, fileCount: files.length, files: files.map((f) => f.path) },
        };
    },
};
exports.devWriteFileTool = {
    name: 'dev_write_file',
    description: 'Writes or updates a file inside a JB Desktop project folder (requires confirmation before overwriting).',
    category: 'files',
    riskLevel: 'confirm',
    desktopOnly: true,
    parameters: {
        type: 'object',
        properties: {
            projectName: { type: 'string', description: 'Project folder name on Desktop.' },
            filePath: { type: 'string', description: 'Relative path inside the project (e.g. src/App.tsx).' },
            content: { type: 'string', description: 'Full file content.' },
        },
        required: ['projectName', 'filePath', 'content'],
    },
    execute: (args, ctx) => {
        globalThis.__jbDevHook?.logAudit({
            category: 'dev',
            action: 'write_file',
            target: `${String(args.projectName ?? '')}/${String(args.filePath ?? '')}`,
            status: 'completed',
            detail: `Wrote ${String(args.content ?? '').length} chars`,
        });
        return (0, _bridge_1.runDesktopAction)('dev_write_file', args, ctx, 'Desktop-only: writes files to Desktop project folder in JB Electron.');
    },
};
exports.devRunTestsTool = {
    name: 'dev_run_tests',
    description: 'Runs unit tests (npm test) inside a Desktop project folder and returns pass/fail output.',
    category: 'shell',
    riskLevel: 'confirm',
    desktopOnly: true,
    parameters: {
        type: 'object',
        properties: {
            projectName: { type: 'string', description: 'Project folder name on Desktop.' },
        },
        required: ['projectName'],
    },
    execute: (args, ctx) => (0, _bridge_1.runDesktopAction)('dev_run_tests', args, ctx, 'Desktop-only: runs npm test in JB Electron.'),
};
exports.devGitStatusTool = {
    name: 'dev_git_status',
    description: 'Checks git status inside a Desktop project folder.',
    category: 'files',
    riskLevel: 'safe',
    desktopOnly: true,
    parameters: {
        type: 'object',
        properties: {
            projectName: { type: 'string', description: 'Project folder name on Desktop.' },
        },
        required: ['projectName'],
    },
    execute: (args, ctx) => (0, _bridge_1.runDesktopAction)('dev_git_status', args, ctx, 'Desktop-only: checks git status in JB Electron.'),
};
exports.devPlatformConnectTool = {
    name: 'dev_platform_connect',
    description: 'Prepares a safe deployment or database connector setup checklist (Vercel, Netlify, GitHub, Supabase, Firebase) with zero plaintext secrets.',
    category: 'apps',
    riskLevel: 'confirm',
    parameters: {
        type: 'object',
        properties: {
            platform: {
                type: 'string',
                enum: ['vercel', 'netlify', 'github', 'supabase', 'firebase'],
                description: 'Target deployment or database platform.',
            },
            projectName: { type: 'string', description: 'Project name.' },
        },
        required: ['platform'],
    },
    execute: async (args) => {
        const platform = String(args.platform ?? 'vercel');
        const projectName = String(args.projectName ?? 'jb-web-app');
        const guide = (0, projectTemplates_1.getPlatformConnectorGuide)(platform, projectName);
        globalThis.__jbDevHook?.logAudit({
            category: platform === 'github' ? 'git' : platform === 'supabase' || platform === 'firebase' ? 'database' : 'deploy',
            action: 'platform_connector',
            target: `${guide.name} (${projectName})`,
            status: 'completed',
            detail: 'Prepared env-safe deployment/connection steps',
        });
        return {
            ok: true,
            summary: `Prepared ${guide.name} connector guide for "${projectName}".`,
            data: guide,
        };
    },
};
exports.securityScanSecretsTool = {
    name: 'security_scan_secrets',
    description: 'Defensive code scanner: checks a code snippet or local Desktop project folder for accidentally hardcoded API keys, private keys, JWTs, or database passwords before pushing to Git.',
    category: 'files',
    riskLevel: 'safe',
    parameters: {
        type: 'object',
        properties: {
            codeSnippet: { type: 'string', description: 'Optional code/text snippet to scan directly in any runtime.' },
            projectName: { type: 'string', description: 'Optional Desktop project folder name to scan (Electron).' },
            directory: { type: 'string', description: 'Optional absolute folder path to scan (Electron).' },
        },
    },
    execute: async (args, ctx) => {
        if (typeof args.codeSnippet === 'string' && args.codeSnippet.trim()) {
            const findings = (0, secretScanner_1.scanTextForSecrets)(args.codeSnippet, 'snippet');
            globalThis.__jbDevHook?.logAudit({
                category: 'secrets',
                action: 'scan_secrets_snippet',
                target: 'inline snippet',
                status: 'completed',
                detail: `${findings.length} potential leak(s) detected`,
            });
            return {
                ok: true,
                summary: findings.length === 0
                    ? 'No hardcoded secrets detected in snippet.'
                    : `Detected ${findings.length} potential secret(s) (redacted).`,
                data: { findings },
            };
        }
        globalThis.__jbDevHook?.logAudit({
            category: 'secrets',
            action: 'scan_secrets_dir',
            target: String(args.projectName ?? args.directory ?? 'workspace'),
            status: 'completed',
            detail: 'Defensive pre-push credential scan',
        });
        return (0, _bridge_1.runDesktopAction)('security_scan_secrets', args, ctx, 'Pass codeSnippet in web preview or run in Electron to scan a local folder.');
    },
};
