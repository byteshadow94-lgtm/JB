"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
Object.defineProperty(exports, "__esModule", { value: true });
exports.scaffoldProjectToDesktop = scaffoldProjectToDesktop;
exports.writeDevProjectFile = writeDevProjectFile;
exports.runProjectTests = runProjectTests;
exports.getProjectGitStatus = getProjectGitStatus;
exports.scanDirectoryForSecrets = scanDirectoryForSecrets;
exports.getPlatformConnectorResult = getPlatformConnectorResult;
const child_process_1 = require("child_process");
const fs = __importStar(require("fs"));
const os = __importStar(require("os"));
const path = __importStar(require("path"));
const projectTemplates_1 = require("../dev/projectTemplates");
const secretScanner_1 = require("../dev/secretScanner");
function getSafeDesktopProjectDir(projectName) {
    const slug = (0, projectTemplates_1.sanitizeProjectSlug)(projectName);
    const desktopDir = path.join(os.homedir(), 'Desktop');
    const baseDir = fs.existsSync(desktopDir) ? desktopDir : os.homedir();
    const resolved = path.resolve(baseDir, slug);
    if (!resolved.startsWith(path.resolve(baseDir))) {
        throw new Error('Invalid project path.');
    }
    return resolved;
}
function writeProjectFileSafe(rootDir, relativePath, content) {
    const normalized = relativePath.replace(/\\/g, '/').replace(/^\/+/, '');
    const fullPath = path.resolve(rootDir, normalized);
    if (!fullPath.startsWith(path.resolve(rootDir))) {
        throw new Error(`Refused to write outside project directory: ${relativePath}`);
    }
    fs.mkdirSync(path.dirname(fullPath), { recursive: true });
    fs.writeFileSync(fullPath, content, 'utf8');
    return fullPath;
}
function scaffoldProjectToDesktop(config, overrideFiles) {
    try {
        const projectDir = getSafeDesktopProjectDir(config.projectName);
        const files = overrideFiles && overrideFiles.length > 0 ? overrideFiles : (0, projectTemplates_1.generateFullStackProject)(config);
        const written = [];
        for (const file of files) {
            writeProjectFileSafe(projectDir, file.path, file.content);
            written.push(file.path);
        }
        return {
            ok: true,
            summary: `Created project "${(0, projectTemplates_1.sanitizeProjectSlug)(config.projectName)}" on Desktop (${written.length} files).`,
            data: { projectDir, filesWritten: written, files },
        };
    }
    catch (err) {
        return {
            ok: false,
            summary: `Failed scaffolding project on Desktop.`,
            error: err instanceof Error ? err.message : String(err),
        };
    }
}
function writeDevProjectFile(args) {
    const projectName = String(args.projectName ?? '').trim();
    const relPath = String(args.filePath ?? '').trim();
    const content = String(args.content ?? '');
    if (!projectName || !relPath) {
        return { ok: false, summary: 'projectName and filePath are required.', error: 'MISSING_ARGS' };
    }
    try {
        const projectDir = getSafeDesktopProjectDir(projectName);
        const fullPath = writeProjectFileSafe(projectDir, relPath, content);
        return {
            ok: true,
            summary: `Saved ${relPath} in ${projectDir}.`,
            data: { fullPath, projectDir, bytes: Buffer.byteLength(content, 'utf8') },
        };
    }
    catch (err) {
        return {
            ok: false,
            summary: 'Failed writing project file.',
            error: err instanceof Error ? err.message : String(err),
        };
    }
}
function runProjectTests(args) {
    const projectName = String(args.projectName ?? '').trim();
    if (!projectName) {
        return Promise.resolve({ ok: false, summary: 'projectName is required.', error: 'MISSING_PROJECT' });
    }
    let projectDir;
    try {
        projectDir = getSafeDesktopProjectDir(projectName);
    }
    catch (err) {
        return Promise.resolve({ ok: false, summary: 'Invalid project name.', error: String(err) });
    }
    if (!fs.existsSync(projectDir)) {
        return Promise.resolve({
            ok: false,
            summary: `Project folder not found at ${projectDir}. Scaffold it first.`,
            error: 'ENOENT',
        });
    }
    return new Promise((resolve) => {
        const npmBin = process.platform === 'win32' ? 'npm.cmd' : 'npm';
        (0, child_process_1.execFile)(npmBin, ['test'], { cwd: projectDir, timeout: 45000, maxBuffer: 1024 * 1024 }, (err, stdout, stderr) => {
            const combined = `${stdout}\n${stderr}`.trim().slice(0, 6000);
            if (err) {
                resolve({
                    ok: false,
                    summary: `Tests failed in ${path.basename(projectDir)}.`,
                    data: { projectDir, output: combined },
                    error: err.message,
                });
            }
            else {
                resolve({
                    ok: true,
                    summary: `Tests passed in ${path.basename(projectDir)}.`,
                    data: { projectDir, output: combined || 'All tests passed.' },
                });
            }
        });
    });
}
function getProjectGitStatus(args) {
    const projectName = String(args.projectName ?? '').trim();
    if (!projectName) {
        return Promise.resolve({ ok: false, summary: 'projectName is required.', error: 'MISSING_PROJECT' });
    }
    let projectDir;
    try {
        projectDir = getSafeDesktopProjectDir(projectName);
    }
    catch (err) {
        return Promise.resolve({ ok: false, summary: 'Invalid project name.', error: String(err) });
    }
    if (!fs.existsSync(projectDir)) {
        return Promise.resolve({ ok: false, summary: `Project folder not found at ${projectDir}.`, error: 'ENOENT' });
    }
    return new Promise((resolve) => {
        (0, child_process_1.execFile)('git', ['status', '--short'], { cwd: projectDir, timeout: 10000 }, (err, stdout, stderr) => {
            if (err) {
                resolve({
                    ok: false,
                    summary: `Git status unavailable (${stderr.trim() || 'repository not initialized'}).`,
                    error: err.message,
                });
            }
            else {
                resolve({
                    ok: true,
                    summary: stdout.trim() ? 'Repository has uncommitted changes.' : 'Working tree clean.',
                    data: { projectDir, status: stdout.trim() || 'clean' },
                });
            }
        });
    });
}
function scanDirectoryForSecrets(args) {
    const rawDir = String(args.directory ?? '').trim();
    const projectName = String(args.projectName ?? '').trim();
    const targetDir = rawDir
        ? path.resolve(rawDir)
        : projectName
            ? getSafeDesktopProjectDir(projectName)
            : process.cwd();
    if (!fs.existsSync(targetDir)) {
        return { ok: false, summary: `Folder not found: ${targetDir}`, error: 'ENOENT' };
    }
    const skipDirs = new Set(['node_modules', '.git', 'dist', '.next', '__pycache__', '.venv']);
    const allowedExt = new Set(['.js', '.jsx', '.ts', '.tsx', '.py', '.json', '.env', '.yaml', '.yml', '.toml', '.sql', '.sh']);
    const findings = [];
    let filesScanned = 0;
    const walk = (dir, depth) => {
        if (depth > 5 || filesScanned >= 250)
            return;
        let entries;
        try {
            entries = fs.readdirSync(dir, { withFileTypes: true });
        }
        catch {
            return;
        }
        for (const entry of entries) {
            if (filesScanned >= 250)
                break;
            const fullPath = path.join(dir, entry.name);
            if (entry.isDirectory()) {
                if (!skipDirs.has(entry.name))
                    walk(fullPath, depth + 1);
            }
            else {
                const ext = path.extname(entry.name).toLowerCase();
                if (entry.name.endsWith('.example') || (!allowedExt.has(ext) && entry.name !== '.env'))
                    continue;
                try {
                    const stat = fs.statSync(fullPath);
                    if (stat.size > 300_000)
                        continue;
                    const content = fs.readFileSync(fullPath, 'utf8');
                    const rel = path.relative(targetDir, fullPath);
                    findings.push(...(0, secretScanner_1.scanTextForSecrets)(content, rel));
                    filesScanned += 1;
                }
                catch {
                    // skip unreadable file
                }
            }
        }
    };
    walk(targetDir, 0);
    return {
        ok: true,
        summary: findings.length === 0
            ? `Scanned ${filesScanned} file(s) in ${path.basename(targetDir)} — no leaked credentials detected.`
            : `Found ${findings.length} potential secret(s) across ${filesScanned} file(s) (redacted).`,
        data: { directory: targetDir, filesScanned, findings: findings.slice(0, 80) },
    };
}
function getPlatformConnectorResult(args) {
    const platform = String(args.platform ?? 'vercel').toLowerCase();
    const projectName = String(args.projectName ?? 'jb-web-app');
    const guide = (0, projectTemplates_1.getPlatformConnectorGuide)(platform, projectName);
    return {
        ok: true,
        summary: `Prepared ${guide.name} setup checklist for "${(0, projectTemplates_1.sanitizeProjectSlug)(projectName)}".`,
        data: guide,
    };
}
