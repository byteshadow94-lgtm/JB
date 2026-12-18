import { execFile } from 'child_process';
import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import type { DevProjectConfig, GeneratedProjectFile, ToolResult } from '../agent/types';
import {
  generateFullStackProject,
  getPlatformConnectorGuide,
  sanitizeProjectSlug,
} from '../dev/projectTemplates';
import { scanTextForSecrets } from '../dev/secretScanner';

function getSafeDesktopProjectDir(projectName: string): string {
  const slug = sanitizeProjectSlug(projectName);
  const desktopDir = path.join(os.homedir(), 'Desktop');
  const baseDir = fs.existsSync(desktopDir) ? desktopDir : os.homedir();
  const resolved = path.resolve(baseDir, slug);
  if (!resolved.startsWith(path.resolve(baseDir))) {
    throw new Error('Invalid project path.');
  }
  return resolved;
}

function writeProjectFileSafe(rootDir: string, relativePath: string, content: string): string {
  const normalized = relativePath.replace(/\\/g, '/').replace(/^\/+/, '');
  const fullPath = path.resolve(rootDir, normalized);
  if (!fullPath.startsWith(path.resolve(rootDir))) {
    throw new Error(`Refused to write outside project directory: ${relativePath}`);
  }
  fs.mkdirSync(path.dirname(fullPath), { recursive: true });
  fs.writeFileSync(fullPath, content, 'utf8');
  return fullPath;
}

export function scaffoldProjectToDesktop(
  config: DevProjectConfig,
  overrideFiles?: GeneratedProjectFile[]
): ToolResult {
  try {
    const projectDir = getSafeDesktopProjectDir(config.projectName);
    const files = overrideFiles && overrideFiles.length > 0 ? overrideFiles : generateFullStackProject(config);
    const written: string[] = [];
    for (const file of files) {
      writeProjectFileSafe(projectDir, file.path, file.content);
      written.push(file.path);
    }
    return {
      ok: true,
      summary: `Created project "${sanitizeProjectSlug(config.projectName)}" on Desktop (${written.length} files).`,
      data: { projectDir, filesWritten: written, files },
    };
  } catch (err) {
    return {
      ok: false,
      summary: `Failed scaffolding project on Desktop.`,
      error: err instanceof Error ? err.message : String(err),
    };
  }
}

export function writeDevProjectFile(args: Record<string, unknown>): ToolResult {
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
  } catch (err) {
    return {
      ok: false,
      summary: 'Failed writing project file.',
      error: err instanceof Error ? err.message : String(err),
    };
  }
}

export function runProjectTests(args: Record<string, unknown>): Promise<ToolResult> {
  const projectName = String(args.projectName ?? '').trim();
  if (!projectName) {
    return Promise.resolve({ ok: false, summary: 'projectName is required.', error: 'MISSING_PROJECT' });
  }
  let projectDir: string;
  try {
    projectDir = getSafeDesktopProjectDir(projectName);
  } catch (err) {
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
    execFile(npmBin, ['test'], { cwd: projectDir, timeout: 45000, maxBuffer: 1024 * 1024 }, (err, stdout, stderr) => {
      const combined = `${stdout}\n${stderr}`.trim().slice(0, 6000);
      if (err) {
        resolve({
          ok: false,
          summary: `Tests failed in ${path.basename(projectDir)}.`,
          data: { projectDir, output: combined },
          error: err.message,
        });
      } else {
        resolve({
          ok: true,
          summary: `Tests passed in ${path.basename(projectDir)}.`,
          data: { projectDir, output: combined || 'All tests passed.' },
        });
      }
    });
  });
}

export function getProjectGitStatus(args: Record<string, unknown>): Promise<ToolResult> {
  const projectName = String(args.projectName ?? '').trim();
  if (!projectName) {
    return Promise.resolve({ ok: false, summary: 'projectName is required.', error: 'MISSING_PROJECT' });
  }
  let projectDir: string;
  try {
    projectDir = getSafeDesktopProjectDir(projectName);
  } catch (err) {
    return Promise.resolve({ ok: false, summary: 'Invalid project name.', error: String(err) });
  }
  if (!fs.existsSync(projectDir)) {
    return Promise.resolve({ ok: false, summary: `Project folder not found at ${projectDir}.`, error: 'ENOENT' });
  }
  return new Promise((resolve) => {
    execFile('git', ['status', '--short'], { cwd: projectDir, timeout: 10000 }, (err, stdout, stderr) => {
      if (err) {
        resolve({
          ok: false,
          summary: `Git status unavailable (${stderr.trim() || 'repository not initialized'}).`,
          error: err.message,
        });
      } else {
        resolve({
          ok: true,
          summary: stdout.trim() ? 'Repository has uncommitted changes.' : 'Working tree clean.',
          data: { projectDir, status: stdout.trim() || 'clean' },
        });
      }
    });
  });
}

export function scanDirectoryForSecrets(args: Record<string, unknown>): ToolResult {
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
  const findings = [] as ReturnType<typeof scanTextForSecrets>;
  let filesScanned = 0;

  const walk = (dir: string, depth: number) => {
    if (depth > 5 || filesScanned >= 250) return;
    let entries: fs.Dirent[];
    try {
      entries = fs.readdirSync(dir, { withFileTypes: true });
    } catch {
      return;
    }
    for (const entry of entries) {
      if (filesScanned >= 250) break;
      const fullPath = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        if (!skipDirs.has(entry.name)) walk(fullPath, depth + 1);
      } else {
        const ext = path.extname(entry.name).toLowerCase();
        if (entry.name.endsWith('.example') || (!allowedExt.has(ext) && entry.name !== '.env')) continue;
        try {
          const stat = fs.statSync(fullPath);
          if (stat.size > 300_000) continue;
          const content = fs.readFileSync(fullPath, 'utf8');
          const rel = path.relative(targetDir, fullPath);
          findings.push(...scanTextForSecrets(content, rel));
          filesScanned += 1;
        } catch {
          // skip unreadable file
        }
      }
    }
  };

  walk(targetDir, 0);
  return {
    ok: true,
    summary:
      findings.length === 0
        ? `Scanned ${filesScanned} file(s) in ${path.basename(targetDir)} — no leaked credentials detected.`
        : `Found ${findings.length} potential secret(s) across ${filesScanned} file(s) (redacted).`,
    data: { directory: targetDir, filesScanned, findings: findings.slice(0, 80) },
  };
}

export function getPlatformConnectorResult(args: Record<string, unknown>): ToolResult {
  const platform = String(args.platform ?? 'vercel').toLowerCase();
  const projectName = String(args.projectName ?? 'jb-web-app');
  const guide = getPlatformConnectorGuide(platform, projectName);
  return {
    ok: true,
    summary: `Prepared ${guide.name} setup checklist for "${sanitizeProjectSlug(projectName)}".`,
    data: guide,
  };
}
