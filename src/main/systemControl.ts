import { execFile, spawn } from 'child_process';
import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import type { SystemStats, ToolResult } from '../agent/types';
import {
  clickUIElement,
  fastFileSearchPC,
  getUIElementTree,
  handleDeepProcessManager,
  handleDeepWindowManage,
  handleSystemSettings,
  handleWinget,
  readRichDocument,
  setLatestMarkMap,
} from './deepControl';
import {
  getPlatformConnectorResult,
  getProjectGitStatus,
  runProjectTests,
  scaffoldProjectToDesktop,
  scanDirectoryForSecrets,
  writeDevProjectFile,
} from './devStudio';

function tryRequire(moduleName: string): Record<string, any> | null {
  try {
    // eslint-disable-next-line no-eval
    return eval('require')(moduleName) as Record<string, any>;
  } catch {
    return null;
  }
}

export interface DisplayInfo {
  index: number;
  x: number;
  y: number;
  width: number;
  height: number;
  scaleFactor: number;
  isPrimary?: boolean;
}

export function getAllDisplayInfo(electronScreen: any): DisplayInfo[] {
  try {
    const primary = electronScreen.getPrimaryDisplay?.();
    const displays = electronScreen.getAllDisplays() as Array<{
      id?: number;
      bounds: { x: number; y: number; width: number; height: number };
      scaleFactor: number;
    }>;
    return displays.map((d, index) => ({
      index,
      x: d.bounds.x,
      y: d.bounds.y,
      width: d.bounds.width,
      height: d.bounds.height,
      scaleFactor: d.scaleFactor || 1,
      isPrimary: primary ? d.id === primary.id : index === 0,
    }));
  } catch {
    return [{ index: 0, x: 0, y: 0, width: 1920, height: 1080, scaleFactor: 1, isPrimary: true }];
  }
}

export function getDisplayScaling(electronScreen: any, monitorIndex = 0): DisplayInfo {
  const all = getAllDisplayInfo(electronScreen);
  return all[Math.max(0, Math.min(monitorIndex, all.length - 1))] ?? all[0];
}

function psEscape(input: string): string {
  return input.replace(/'/g, "''");
}

export async function collectSystemStats(activeWindow = 'JB HUD'): Promise<SystemStats> {
  const totalMem = os.totalmem();
  const freeMem = os.freemem();
  const usedMem = totalMem - freeMem;
  const cpus = os.cpus();
  const cpuModel = cpus[0]?.model ?? 'Desktop CPU';
  const loadAvg = os.loadavg()[0] ?? 0;
  const cpuPercent = Math.min(100, Math.max(1, Math.round((loadAvg / Math.max(1, cpus.length)) * 100)));

  let gpuName = 'Integrated / Discrete GPU';
  let gpuPercent: number | null = null;
  let batteryPercent: number | null = null;
  let batteryCharging: boolean | null = null;
  let diskUsedPercent: number | null = null;

  const si = tryRequire('systeminformation');
  if (si) {
    try {
      const [graphics, battery, currentLoad, fsSize] = await Promise.all([
        si.graphics().catch(() => null),
        si.battery().catch(() => null),
        si.currentLoad().catch(() => null),
        si.fsSize().catch(() => null),
      ]);
      if (graphics?.controllers?.[0]) {
        gpuName = graphics.controllers[0].model || gpuName;
        if (typeof graphics.controllers[0].utilizationGpu === 'number') {
          gpuPercent = Math.round(graphics.controllers[0].utilizationGpu);
        }
      }
      if (battery?.hasBattery) {
        batteryPercent = Math.round(battery.percent);
        batteryCharging = Boolean(battery.isCharging);
      }
      if (Array.isArray(fsSize) && fsSize[0]?.use !== undefined) {
        diskUsedPercent = Math.round(Number(fsSize[0].use));
      }
      if (typeof currentLoad?.currentLoad === 'number') {
        return {
          cpuPercent: Math.round(currentLoad.currentLoad),
          cpuCores: cpus.length,
          cpuModel,
          ramUsedGb: Number((usedMem / 1024 ** 3).toFixed(1)),
          ramTotalGb: Number((totalMem / 1024 ** 3).toFixed(1)),
          ramPercent: Math.round((usedMem / totalMem) * 100),
          gpuName,
          gpuPercent,
          batteryPercent,
          batteryCharging,
          diskUsedPercent,
          networkStatus: 'Connected',
          networkDownMbps: null,
          uptimeSeconds: Math.round(os.uptime()),
          platform: `${os.platform()} ${os.release()}`,
          hostname: os.hostname(),
          activeWindow,
          runtimeMode: 'electron',
        };
      }
    } catch {
      // Fallback to Node os metrics below
    }
  }

  return {
    cpuPercent,
    cpuCores: cpus.length,
    cpuModel,
    ramUsedGb: Number((usedMem / 1024 ** 3).toFixed(1)),
    ramTotalGb: Number((totalMem / 1024 ** 3).toFixed(1)),
    ramPercent: Math.round((usedMem / totalMem) * 100),
    gpuName,
    gpuPercent,
    batteryPercent,
    batteryCharging,
    diskUsedPercent,
    networkStatus: 'Connected',
    networkDownMbps: null,
    uptimeSeconds: Math.round(os.uptime()),
    platform: `${os.platform()} ${os.release()}`,
    hostname: os.hostname(),
    activeWindow,
    runtimeMode: 'electron',
  };
}

export async function getActiveWindowTitle(): Promise<string> {
  const activeWin = tryRequire('active-win');
  if (activeWin) {
    try {
      const fn = activeWin.default ?? activeWin;
      const win = await fn();
      if (win?.title) return `${win.owner?.name ?? ''} — ${win.title}`.replace(/^\s*—\s*/, '');
    } catch {
      // ignore
    }
  }
  if (process.platform === 'win32') {
    return new Promise((resolve) => {
      const script = `Add-Type -TypeDefinition 'using System; using System.Text; using System.Runtime.InteropServices; public class AW { [DllImport("user32.dll")] public static extern IntPtr GetForegroundWindow(); [DllImport("user32.dll", CharSet=CharSet.Unicode)] public static extern int GetWindowText(IntPtr h, StringBuilder s, int c); }'; $h = [AW]::GetForegroundWindow(); $sb = New-Object System.Text.StringBuilder 256; [void][AW]::GetWindowText($h, $sb, 256); $sb.ToString()`;
      execFile('powershell.exe', ['-NoProfile', '-Command', script], { timeout: 3000 }, (err, stdout) => {
        const title = String(stdout ?? '').trim();
        resolve(!err && title ? title : 'Desktop Session');
      });
    });
  }
  return 'Desktop Session';
}

export async function executeDesktopTool(
  toolName: string,
  args: Record<string, unknown>,
  electron: { screen: any; desktopCapturer: any; clipboard: any; shell: any; Notification?: any }
): Promise<ToolResult> {
  const monitorIndex = Number(args.monitorIndex ?? 0);
  const display = getDisplayScaling(electron.screen, monitorIndex);

  if (toolName === 'list_monitors') {
    const displays = getAllDisplayInfo(electron.screen);
    let cursor = { x: 0, y: 0 };
    try {
      cursor = electron.screen.getCursorScreenPoint();
    } catch {
      // ignore
    }
    return {
      ok: true,
      summary: `Detected ${displays.length} display(s). Cursor at (${cursor.x}, ${cursor.y}).`,
      data: { displays, cursor },
    };
  }

  if (toolName === 'desktop_notify') {
    const title = String(args.title ?? 'JB Assistant');
    const body = String(args.body ?? '');
    if (electron.Notification?.isSupported?.()) {
      new electron.Notification({ title, body }).show();
      return { ok: true, summary: `Displayed notification "${title}".` };
    }
    return { ok: false, summary: 'Native notifications are not supported on this OS.', error: 'UNSUPPORTED' };
  }

  if (toolName === 'screenshot') {
    const screenshotDesktop = tryRequire('screenshot-desktop');
    if (screenshotDesktop) {
      const fn = screenshotDesktop.default ?? screenshotDesktop;
      const displays = typeof fn.listDisplays === 'function' ? await fn.listDisplays() : [];
      const targetScreen = displays[monitorIndex]?.id;
      const buf: Buffer = await fn({ format: 'png', screen: targetScreen });
      return {
        ok: true,
        summary: `Captured screen (monitor ${monitorIndex}, ${display.width}x${display.height} @ ${display.scaleFactor}x).`,
        imageBase64: buf.toString('base64'),
        imageMimeType: 'image/png',
        data: display,
      };
    }

    const sources = await electron.desktopCapturer.getSources({
      types: ['screen'],
      thumbnailSize: { width: Math.min(1920, display.width), height: Math.min(1080, display.height) },
    });
    const src = sources[monitorIndex] ?? sources[0];
    if (!src) return { ok: false, summary: 'No display source available.', error: 'NO_SCREEN' };
    const png = src.thumbnail.toPNG();
    return {
      ok: true,
      summary: `Captured screen via Electron desktopCapturer (monitor ${monitorIndex}).`,
      imageBase64: png.toString('base64'),
      imageMimeType: 'image/png',
      data: display,
    };
  }

  if (toolName === 'screenshot_som') {
    const shot = await executeDesktopTool('screenshot', { monitorIndex }, electron);
    if (!shot.ok || !shot.imageBase64) return shot;
    const tree = await getUIElementTree({
      windowTitle: typeof args.windowTitle === 'string' ? args.windowTitle : undefined,
      maxElements: Number(args.maxElements ?? 60),
      clickableOnly: true,
    });
    const elements = tree.ok ? tree.elements : [];
    setLatestMarkMap(elements);
    return {
      ok: true,
      summary: tree.ok
        ? `Captured screen with ${elements.length} numbered UI mark(s) from "${tree.windowTitle}".`
        : `Captured screen (UI Automation unavailable: ${tree.error}). Use visual coordinates as fallback.`,
      imageBase64: shot.imageBase64,
      imageMimeType: shot.imageMimeType ?? 'image/png',
      data: {
        display,
        windowTitle: tree.windowTitle,
        uiAutomationAvailable: tree.ok,
        elements: elements.map((el) => ({
          markId: el.markId,
          name: el.name,
          controlType: el.controlType,
          automationId: el.automationId,
          x: el.x,
          y: el.y,
          width: el.width,
          height: el.height,
          centerX: el.centerX,
          centerY: el.centerY,
          enabled: el.enabled,
        })),
      },
    };
  }

  if (toolName === 'ui_get_tree') {
    const tree = await getUIElementTree({
      windowTitle: typeof args.windowTitle === 'string' ? args.windowTitle : undefined,
      maxElements: Number(args.maxElements ?? 80),
      clickableOnly: args.clickableOnly !== false,
    });
    if (!tree.ok) {
      return {
        ok: false,
        summary: tree.error || 'UI Automation tree unavailable.',
        error: tree.error,
      };
    }
    return {
      ok: true,
      summary: `Read ${tree.elements.length} UI element(s) from "${tree.windowTitle}".`,
      data: { windowTitle: tree.windowTitle, elements: tree.elements },
    };
  }

  if (toolName === 'ui_click_element' || toolName === 'ui_click_mark') {
    const nut = tryRequire('@nut-tree-fork/nut-js');
    const nutClick = nut
      ? async (x: number, y: number) => {
          const { mouse, Point, Button } = nut;
          await mouse.setPosition(new Point(Math.round(x), Math.round(y)));
          await mouse.click(Button.LEFT);
        }
      : undefined;
    return clickUIElement(
      {
        markId: typeof args.markId === 'number' ? args.markId : undefined,
        name: typeof args.name === 'string' ? args.name : undefined,
        automationId: typeof args.automationId === 'string' ? args.automationId : undefined,
        controlType: typeof args.controlType === 'string' ? args.controlType : undefined,
        windowTitle: typeof args.windowTitle === 'string' ? args.windowTitle : undefined,
      },
      nutClick
    );
  }

  if (toolName === 'system_settings') {
    return handleSystemSettings(args);
  }

  if (toolName === 'winget_manage') {
    return handleWinget(args);
  }

  if (toolName === 'document_read') {
    return readRichDocument(args);
  }

  if (toolName === 'dev_scaffold_project') {
    return scaffoldProjectToDesktop(
      {
        projectName: String(args.projectName ?? 'jb-web-app'),
        description: String(args.description ?? 'Full-stack web application scaffolded by JB.'),
        frontend: args.frontend === 'nextjs' ? 'nextjs' : 'react-vite',
        backend:
          args.backend === 'fastapi' ? 'fastapi' : args.backend === 'none' ? 'none' : 'express',
        database:
          args.database === 'postgres'
            ? 'postgres'
            : args.database === 'mongodb'
              ? 'mongodb'
              : args.database === 'none'
                ? 'none'
                : 'sqlite',
      },
      Array.isArray(args.files) ? (args.files as any) : undefined
    );
  }

  if (toolName === 'dev_write_file') {
    return writeDevProjectFile(args);
  }

  if (toolName === 'dev_run_tests') {
    return runProjectTests(args);
  }

  if (toolName === 'dev_git_status') {
    return getProjectGitStatus(args);
  }

  if (toolName === 'dev_platform_connect') {
    return getPlatformConnectorResult(args);
  }

  if (toolName === 'security_scan_secrets') {
    return scanDirectoryForSecrets(args);
  }

  if (toolName === 'ocr_screen') {
    const shot = await executeDesktopTool('screenshot', { monitorIndex }, electron);
    if (!shot.ok || !shot.imageBase64) return shot;
    const tesseract = tryRequire('tesseract.js');
    if (!tesseract) {
      return {
        ok: false,
        summary: 'tesseract.js is not installed. Run "npm run setup:desktop" to enable OCR fallback.',
        error: 'MISSING_DEPENDENCY',
      };
    }
    const lang = String(args.language ?? 'eng');
    const result = await tesseract.recognize(Buffer.from(shot.imageBase64, 'base64'), lang);
    return {
      ok: true,
      summary: `Extracted ${(result.data?.text ?? '').length} characters via OCR.`,
      data: { text: (result.data?.text ?? '').slice(0, 6000) },
    };
  }

  if (['mouse_move', 'click', 'double_click', 'right_click', 'drag', 'scroll', 'type_text', 'press_key', 'hotkey'].includes(toolName)) {
    const nut = tryRequire('@nut-tree-fork/nut-js');
    if (!nut) {
      return {
        ok: false,
        summary: '@nut-tree-fork/nut-js is not installed. Run "npm run setup:desktop" to enable mouse/keyboard control.',
        error: 'MISSING_DEPENDENCY',
      };
    }
    const { mouse, keyboard, Point, Button, Key } = nut;
    const scalePt = (rawX: unknown, rawY: unknown) =>
      new Point(
        Math.round(display.x + Number(rawX) * display.scaleFactor),
        Math.round(display.y + Number(rawY) * display.scaleFactor)
      );

    if (toolName === 'mouse_move') {
      await mouse.setPosition(scalePt(args.x, args.y));
      return { ok: true, summary: `Moved mouse to (${args.x}, ${args.y}).` };
    }
    if (toolName === 'click') {
      await mouse.setPosition(scalePt(args.x, args.y));
      await mouse.click(Button.LEFT);
      return { ok: true, summary: `Clicked at (${args.x}, ${args.y}).` };
    }
    if (toolName === 'double_click') {
      await mouse.setPosition(scalePt(args.x, args.y));
      await mouse.doubleClick(Button.LEFT);
      return { ok: true, summary: `Double-clicked at (${args.x}, ${args.y}).` };
    }
    if (toolName === 'right_click') {
      await mouse.setPosition(scalePt(args.x, args.y));
      await mouse.click(Button.RIGHT);
      return { ok: true, summary: `Right-clicked at (${args.x}, ${args.y}).` };
    }
    if (toolName === 'drag') {
      await mouse.setPosition(scalePt(args.fromX, args.fromY));
      await mouse.pressButton(Button.LEFT);
      await mouse.setPosition(scalePt(args.toX, args.toY));
      await mouse.releaseButton(Button.LEFT);
      return { ok: true, summary: `Dragged from (${args.fromX}, ${args.fromY}) to (${args.toX}, ${args.toY}).` };
    }
    if (toolName === 'scroll') {
      const dy = Number(args.deltaY ?? 0);
      const dx = Number(args.deltaX ?? 0);
      if (dy > 0) await mouse.scrollDown(Math.abs(dy));
      else if (dy < 0) await mouse.scrollUp(Math.abs(dy));
      if (dx > 0 && typeof mouse.scrollRight === 'function') await mouse.scrollRight(Math.abs(dx));
      else if (dx < 0 && typeof mouse.scrollLeft === 'function') await mouse.scrollLeft(Math.abs(dx));
      return { ok: true, summary: `Scrolled by (${dx}, ${dy}).` };
    }
    if (toolName === 'type_text') {
      await keyboard.type(String(args.text ?? ''));
      return { ok: true, summary: `Typed ${String(args.text ?? '').length} character(s).` };
    }
    if (toolName === 'press_key') {
      const mapped = resolveNutKey(Key, String(args.key ?? 'enter'));
      await keyboard.pressKey(mapped);
      await keyboard.releaseKey(mapped);
      return { ok: true, summary: `Pressed key "${args.key}".` };
    }
    if (toolName === 'hotkey') {
      const parts = String(args.keys ?? '').split('+').map((s) => s.trim()).filter(Boolean);
      const keys = parts.map((p) => resolveNutKey(Key, p));
      await keyboard.pressKey(...keys);
      await keyboard.releaseKey(...keys.reverse());
      return { ok: true, summary: `Executed hotkey "${args.keys}".` };
    }
  }

  if (toolName === 'clipboard_read') {
    const text = electron.clipboard.readText();
    return { ok: true, summary: `Read ${text.length} chars from clipboard.`, data: { text } };
  }

  if (toolName === 'clipboard_write') {
    electron.clipboard.writeText(String(args.text ?? ''));
    return { ok: true, summary: 'Updated system clipboard.' };
  }

  if (toolName === 'open_url') {
    const parsed = new URL(String(args.url ?? ''));
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
      return { ok: false, summary: 'Only http/https URLs are permitted.', error: 'UNSAFE_PROTOCOL' };
    }
    await electron.shell.openExternal(parsed.toString());
    return { ok: true, summary: `Opened ${parsed.toString()} in default browser.` };
  }

  if (toolName === 'file_read') {
    const target = path.resolve(String(args.path ?? ''));
    const content = fs.readFileSync(target, 'utf8');
    return { ok: true, summary: `Read ${content.length} bytes from ${target}.`, data: { content: content.slice(0, 12000) } };
  }

  if (toolName === 'file_write') {
    const target = path.resolve(String(args.path ?? ''));
    const dir = path.dirname(target);
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    if (args.append) fs.appendFileSync(target, String(args.content ?? ''), 'utf8');
    else fs.writeFileSync(target, String(args.content ?? ''), 'utf8');
    return { ok: true, summary: `Wrote file ${target}.` };
  }

  if (toolName === 'file_list') {
    const target = path.resolve(String(args.path ?? '.'));
    const entries = fs.readdirSync(target, { withFileTypes: true }).map((e) => ({
      name: e.name,
      type: e.isDirectory() ? 'dir' : 'file',
    }));
    return { ok: true, summary: `Listed ${entries.length} entries in ${target}.`, data: { entries } };
  }

  if (toolName === 'file_search') {
    return fastFileSearchPC(args);
  }

  if (toolName === 'file_move') {
    const src = path.resolve(String(args.source ?? ''));
    const dst = path.resolve(String(args.destination ?? ''));
    fs.renameSync(src, dst);
    return { ok: true, summary: `Moved ${src} to ${dst}.` };
  }

  if (toolName === 'file_delete') {
    const target = path.resolve(String(args.path ?? ''));
    fs.rmSync(target, { recursive: Boolean(args.recursive), force: false });
    return { ok: true, summary: `Deleted ${target}.` };
  }

  if (toolName === 'focus_window') {
    const title = String(args.title ?? '').trim();
    if (!title) return { ok: false, summary: 'Window title is required.', error: 'EMPTY_TITLE' };
    return new Promise((resolve) => {
      if (process.platform === 'win32') {
        const escaped = psEscape(title);
        const script = `
          Add-Type -TypeDefinition 'using System; using System.Runtime.InteropServices; public class WinApi { [DllImport("user32.dll")] public static extern bool SetForegroundWindow(IntPtr hWnd); [DllImport("user32.dll")] public static extern bool ShowWindow(IntPtr hWnd, int nCmdShow); }';
          $p = Get-Process | Where-Object { $_.MainWindowTitle -like '*${escaped}*' } | Select-Object -First 1;
          if ($p) { [WinApi]::ShowWindow($p.MainWindowHandle, 9) | Out-Null; [WinApi]::SetForegroundWindow($p.MainWindowHandle) | Out-Null; Write-Output $p.MainWindowTitle } else { throw 'Window not found' }
        `;
        execFile('powershell.exe', ['-NoProfile', '-Command', script], (err, stdout) => {
          resolve(
            err
              ? { ok: false, summary: `No window matching "${title}" found.`, error: err.message }
              : { ok: true, summary: `Focused window "${stdout.trim() || title}".` }
          );
        });
      } else if (process.platform === 'darwin') {
        execFile('osascript', ['-e', `tell application "${title.replace(/"/g, '\\"')}" to activate`], (err) => {
          resolve(err ? { ok: false, summary: err.message } : { ok: true, summary: `Activated "${title}".` });
        });
      } else {
        execFile('wmctrl', ['-a', title], (err) => {
          resolve(err ? { ok: false, summary: `Could not focus "${title}" (requires wmctrl on Linux).`, error: err.message } : { ok: true, summary: `Focused "${title}".` });
        });
      }
    });
  }

  if (toolName === 'window_manage') {
    const action = String(args.action ?? 'restore');
    if (
      action === 'list' ||
      action === 'move' ||
      action === 'resize' ||
      action === 'virtual_desktop_next' ||
      action === 'virtual_desktop_prev' ||
      action === 'virtual_desktop_new'
    ) {
      return handleDeepWindowManage(args);
    }
    const targetTitle = String(args.title ?? '').trim();
    if (process.platform !== 'win32') {
      return { ok: false, summary: `Window management is currently optimized for Windows.`, error: 'UNSUPPORTED_PLATFORM' };
    }
    const cmdMap: Record<string, string> = {
      minimize: '6',
      maximize: '3',
      restore: '9',
    };
    return new Promise((resolve) => {
      if (action === 'snap_left' || action === 'snap_right') {
        const keyChar = action === 'snap_left' ? '{LEFT}' : '{RIGHT}';
        const script = `$ws = New-Object -ComObject WScript.Shell; $ws.SendKeys('^{ESC}'); Start-Sleep -Milliseconds 120; $ws.SendKeys('{ESC}');` +
          `Add-Type -AssemblyName System.Windows.Forms; $proc = Get-Process | Where-Object { $_.MainWindowTitle -like '*${psEscape(targetTitle)}*' } | Select-Object -First 1;` +
          `if ($proc) { Add-Type -TypeDefinition 'using System; using System.Runtime.InteropServices; public class WSnap { [DllImport("user32.dll")] public static extern bool SetForegroundWindow(IntPtr hWnd); }'; [WSnap]::SetForegroundWindow($proc.MainWindowHandle) | Out-Null; };` +
          `$ws.SendKeys('#${keyChar}');`;
        execFile('powershell.exe', ['-NoProfile', '-Command', script], (err) => {
          resolve(err ? { ok: false, summary: err.message } : { ok: true, summary: `Executed window action "${action}".` });
        });
        return;
      }
      const showCode = cmdMap[action] ?? '9';
      const script = `
        Add-Type -TypeDefinition 'using System; using System.Runtime.InteropServices; public class WinMgr { [DllImport("user32.dll")] public static extern bool ShowWindow(IntPtr hWnd, int nCmdShow); [DllImport("user32.dll")] public static extern IntPtr GetForegroundWindow(); }';
        $h = ${targetTitle ? `(Get-Process | Where-Object { $_.MainWindowTitle -like '*${psEscape(targetTitle)}*' } | Select-Object -First 1).MainWindowHandle` : `[WinMgr]::GetForegroundWindow()`};
        if ($h -and $h -ne [IntPtr]::Zero) { [WinMgr]::ShowWindow($h, ${showCode}) | Out-Null; Write-Output 'OK' } else { throw 'Window not found' }
      `;
      execFile('powershell.exe', ['-NoProfile', '-Command', script], (err) => {
        resolve(err ? { ok: false, summary: `Window "${action}" failed.`, error: err.message } : { ok: true, summary: `Window ${action} completed.` });
      });
    });
  }

  if (toolName === 'media_control') {
    const action = String(args.action ?? 'play_pause');
    if (process.platform === 'win32') {
      // Virtual key codes: 179=Play/Pause, 176=Next, 177=Prev, 178=Stop
      const vkMap: Record<string, number> = {
        play_pause: 179,
        next_track: 176,
        prev_track: 177,
        stop_media: 178,
      };
      const vk = vkMap[action] ?? 179;
      const script = `$obj = New-Object -ComObject WScript.Shell; $obj.SendKeys([char]${vk})`;
      return new Promise((resolve) => {
        execFile('powershell.exe', ['-NoProfile', '-Command', script], (err) => {
          resolve(err ? { ok: false, summary: err.message } : { ok: true, summary: `Media command "${action}" sent.` });
        });
      });
    }
    return { ok: false, summary: `Media key control runs on Windows.`, error: 'UNSUPPORTED_PLATFORM' };
  }

  if (toolName === 'process_manager') {
    const action = String(args.action ?? 'list');
    if (action === 'kill_name' || action === 'start' || action === 'start_admin') {
      return handleDeepProcessManager(args);
    }
    if (action === 'kill') {
      const pid = Math.round(Number(args.pid ?? 0));
      if (!Number.isFinite(pid) || pid <= 0) {
        return { ok: false, summary: 'Valid positive PID required.', error: 'INVALID_PID' };
      }
      try {
        process.kill(pid, 'SIGTERM');
        return { ok: true, summary: `Terminated process PID ${pid}.` };
      } catch (err) {
        return { ok: false, summary: `Failed to terminate PID ${pid}.`, error: err instanceof Error ? err.message : String(err) };
      }
    }
    return new Promise((resolve) => {
      const cmd = process.platform === 'win32' ? 'powershell.exe' : 'ps';
      const cmdArgs =
        process.platform === 'win32'
          ? [
              '-NoProfile',
              '-Command',
              'Get-Process | Sort-Object WS -Descending | Select-Object -First 15 Id, ProcessName, @{Name="RAM_MB";Expression={[math]::Round($_.WS/1MB,1)}}, CPU | ConvertTo-Json',
            ]
          : ['-eo', 'pid,comm,%mem,%cpu', '--sort=-%mem'];
      execFile(cmd, cmdArgs, (err, stdout) => {
        if (err) {
          resolve({ ok: false, summary: 'Could not query processes.', error: err.message });
          return;
        }
        resolve({
          ok: true,
          summary: 'Retrieved top running processes.',
          data: { raw: stdout.slice(0, 5000) },
        });
      });
    });
  }

  if (toolName === 'system_diagnostics') {
    const nets = os.networkInterfaces();
    const localIps: string[] = [];
    for (const entries of Object.values(nets)) {
      for (const e of entries ?? []) {
        if (!e.internal && e.family === 'IPv4') localIps.push(e.address);
      }
    }
    const stats = await collectSystemStats(await getActiveWindowTitle());
    return {
      ok: true,
      summary: `CPU ${stats.cpuPercent}%, RAM ${stats.ramUsedGb}/${stats.ramTotalGb} GB (${stats.ramPercent}%), ${localIps.length} LAN IP(s).`,
      data: { ...stats, localIps },
    };
  }

  if (toolName === 'open_app') {
    const appName = String(args.name ?? '').trim();
    if (!appName) return { ok: false, summary: 'Application name required.' };
    if (process.platform === 'win32') {
      spawn('cmd.exe', ['/c', 'start', '', appName], { detached: true, stdio: 'ignore' }).unref();
    } else if (process.platform === 'darwin') {
      spawn('open', ['-a', appName], { detached: true, stdio: 'ignore' }).unref();
    } else {
      spawn(appName, [], { detached: true, stdio: 'ignore' }).unref();
    }
    return { ok: true, summary: `Launched "${appName}".` };
  }

  if (toolName === 'close_app') {
    const appName = String(args.name ?? '').replace(/[^a-zA-Z0-9._ -]/g, '').trim();
    if (!appName) return { ok: false, summary: 'Invalid app name.' };
    return new Promise((resolve) => {
      const cmd = process.platform === 'win32' ? 'taskkill' : 'pkill';
      const cmdArgs = process.platform === 'win32'
        ? [...(args.force ? ['/F'] : []), '/IM', appName.endsWith('.exe') ? appName : `${appName}.exe`]
        : [args.force ? '-9' : '-15', appName];
      execFile(cmd, cmdArgs, (err, stdout, stderr) => {
        if (err) {
          resolve({ ok: false, summary: `Failed to close "${appName}".`, error: stderr || err.message });
        } else {
          resolve({ ok: true, summary: `Closed "${appName}".`, data: { stdout: stdout.trim() } });
        }
      });
    });
  }

  if (toolName === 'list_running_apps') {
    return new Promise((resolve) => {
      const cmd = process.platform === 'win32' ? 'powershell.exe' : 'ps';
      const cmdArgs = process.platform === 'win32'
        ? ['-NoProfile', '-Command', 'Get-Process | Where-Object {$_.MainWindowTitle} | Select-Object -ExpandProperty MainWindowTitle']
        : ['-eo', 'comm'];
      execFile(cmd, cmdArgs, (err, stdout) => {
        if (err) resolve({ ok: false, summary: 'Could not list running apps.', error: err.message });
        else {
          const apps = stdout.split(/\r?\n/).map((l) => l.trim()).filter(Boolean).slice(0, 40);
          resolve({ ok: true, summary: `Found ${apps.length} running app(s).`, data: { apps } });
        }
      });
    });
  }

  if (toolName === 'run_shell') {
    const command = String(args.command ?? '');
    const shellChoice = args.shell === 'cmd' ? 'cmd.exe' : 'powershell.exe';
    const cwd = args.cwd ? path.resolve(String(args.cwd)) : undefined;
    return new Promise((resolve) => {
      const bin = process.platform === 'win32' ? shellChoice : '/bin/sh';
      const binArgs = process.platform === 'win32'
        ? (shellChoice === 'cmd.exe' ? ['/c', command] : ['-NoProfile', '-Command', command])
        : ['-c', command];
      execFile(bin, binArgs, { cwd, timeout: 25000, maxBuffer: 1024 * 1024 }, (err, stdout, stderr) => {
        if (err) {
          resolve({
            ok: false,
            summary: `Shell command exited with error.`,
            data: { stdout: stdout.slice(0, 4000), stderr: stderr.slice(0, 4000) },
            error: err.message,
          });
        } else {
          resolve({
            ok: true,
            summary: `Shell command completed.`,
            data: { stdout: stdout.slice(0, 4000), stderr: stderr.slice(0, 2000) },
          });
        }
      });
    });
  }

  if (toolName === 'volume_control' && process.platform === 'win32') {
    const action = String(args.action ?? 'mute');
    const level = Math.max(0, Math.min(100, Math.round(Number(args.level ?? 50))));
    let script = '$obj = New-Object -ComObject WScript.Shell; $obj.SendKeys([char]173)';
    if (action === 'up') {
      script = '$obj = New-Object -ComObject WScript.Shell; 1..5 | % {$obj.SendKeys([char]175)}';
    } else if (action === 'down') {
      script = '$obj = New-Object -ComObject WScript.Shell; 1..5 | % {$obj.SendKeys([char]174)}';
    } else if (action === 'unmute') {
      script = '$obj = New-Object -ComObject WScript.Shell; $obj.SendKeys([char]175); $obj.SendKeys([char]174)';
    } else if (action === 'set') {
      // Drop to 0 then step up in 2% increments to target exact level
      const steps = Math.round(level / 2);
      script = `$obj = New-Object -ComObject WScript.Shell; 1..50 | % {$obj.SendKeys([char]174)}; 1..${steps} | % {$obj.SendKeys([char]175)}`;
    }
    return new Promise((resolve) => {
      execFile('powershell.exe', ['-NoProfile', '-Command', script], (err) => {
        resolve(
          err
            ? { ok: false, summary: err.message }
            : { ok: true, summary: action === 'set' ? `Volume set to ~${level}%.` : `Volume action "${action}" executed.` }
        );
      });
    });
  }

  if (toolName === 'brightness_control' && process.platform === 'win32') {
    const level = Math.max(0, Math.min(100, Math.round(Number(args.level ?? 70))));
    const script = `(Get-WmiObject -Namespace root/WMI -Class WmiMonitorBrightnessMethods).WmiSetBrightness(1,${level})`;
    return new Promise((resolve) => {
      execFile('powershell.exe', ['-NoProfile', '-Command', script], (err) => {
        resolve(err ? { ok: false, summary: err.message } : { ok: true, summary: `Brightness set to ${level}%.` });
      });
    });
  }

  if (toolName === 'power_control' && process.platform === 'win32') {
    const action = String(args.action ?? 'lock');
    if (action === 'lock') {
      execFile('rundll32.exe', ['user32.dll,LockWorkStation']);
    } else if (action === 'sleep') {
      execFile('rundll32.exe', ['powrprof.dll,SetSuspendState', '0,1,0']);
    } else if (action === 'restart') {
      execFile('shutdown.exe', ['/r', '/t', '5', '/c', 'JB initiated restart']);
    } else if (action === 'shutdown') {
      execFile('shutdown.exe', ['/s', '/t', '5', '/c', 'JB initiated shutdown']);
    }
    return { ok: true, summary: `Initiated "${action}" command.` };
  }

  return {
    ok: false,
    summary: `Tool "${toolName}" is not supported on ${process.platform}.`,
    error: 'UNSUPPORTED_PLATFORM',
  };
}

function resolveNutKey(KeyEnum: Record<string, any>, input: string): any {
  const normalized = input.toLowerCase().trim();
  const map: Record<string, string> = {
    ctrl: 'LeftControl',
    control: 'LeftControl',
    alt: 'LeftAlt',
    shift: 'LeftShift',
    win: 'LeftSuper',
    meta: 'LeftSuper',
    cmd: 'LeftSuper',
    enter: 'Return',
    return: 'Return',
    esc: 'Escape',
    escape: 'Escape',
    tab: 'Tab',
    space: 'Space',
    backspace: 'Backspace',
    delete: 'Delete',
    up: 'Up',
    down: 'Down',
    left: 'Left',
    right: 'Right',
  };
  const target = map[normalized] ?? (normalized.length === 1 ? normalized.toUpperCase() : normalized);
  return KeyEnum[target] ?? KeyEnum.Return;
}
