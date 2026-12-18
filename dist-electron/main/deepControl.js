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
exports.getLatestMarkMap = getLatestMarkMap;
exports.setLatestMarkMap = setLatestMarkMap;
exports.getUIElementTree = getUIElementTree;
exports.clickUIElement = clickUIElement;
exports.handleDeepWindowManage = handleDeepWindowManage;
exports.handleDeepProcessManager = handleDeepProcessManager;
exports.handleSystemSettings = handleSystemSettings;
exports.handleWinget = handleWinget;
exports.fastFileSearchPC = fastFileSearchPC;
exports.readRichDocument = readRichDocument;
const child_process_1 = require("child_process");
const fs = __importStar(require("fs"));
const os = __importStar(require("os"));
const path = __importStar(require("path"));
function psEscape(input) {
    return input.replace(/'/g, "''");
}
function tryRequire(moduleName) {
    try {
        // eslint-disable-next-line no-eval
        return eval('require')(moduleName);
    }
    catch {
        return null;
    }
}
function sanitizePackageId(raw) {
    return raw.replace(/[^a-zA-Z0-9._+-]/g, '').slice(0, 120);
}
function execFileAsync(bin, args, options = {}) {
    return new Promise((resolve) => {
        (0, child_process_1.execFile)(bin, args, { timeout: options.timeout ?? 25000, maxBuffer: options.maxBuffer ?? 2 * 1024 * 1024 }, (error, stdout, stderr) => {
            resolve({ stdout: String(stdout ?? ''), stderr: String(stderr ?? ''), error: error ?? undefined });
        });
    });
}
// Keep latest Set-of-Marks element index map so ui_click_mark can resolve "click element 14"
let latestMarkMap = new Map();
function getLatestMarkMap() {
    return Array.from(latestMarkMap.values());
}
function setLatestMarkMap(elements) {
    latestMarkMap = new Map(elements.map((el) => [el.markId, el]));
}
async function getUIElementTree(options) {
    if (process.platform !== 'win32') {
        return {
            ok: false,
            windowTitle: options.windowTitle || 'Active Window',
            elements: [],
            error: 'Windows UI Automation requires Windows 10/11.',
        };
    }
    const maxElements = Math.max(10, Math.min(200, Number(options.maxElements ?? 80)));
    const titleFilter = psEscape((options.windowTitle ?? '').trim());
    const clickableFilter = options.clickableOnly !== false;
    const script = `
    Add-Type -AssemblyName UIAutomationClient
    Add-Type -AssemblyName UIAutomationTypes
    $root = [System.Windows.Automation.AutomationElement]::RootElement
    $target = $null
    if ('${titleFilter}' -ne '') {
      $wins = $root.FindAll([System.Windows.Automation.TreeScope]::Children, [System.Windows.Automation.Condition]::TrueCondition)
      foreach ($w in $wins) {
        if ($w.Current.Name -like '*${titleFilter}*') { $target = $w; break }
      }
    }
    if (-not $target) {
      $target = [System.Windows.Automation.AutomationElement]::FocusedElement
      while ($target -and $target.Current.ControlType.ProgrammaticName -ne 'ControlType.Window') {
        $parent = [System.Windows.Automation.TreeWalker]::ControlViewWalker.GetParent($target)
        if (-not $parent -or $parent -eq $root) { break }
        $target = $parent
      }
    }
    if (-not $target) { throw 'No target window found.' }
    $clickableTypes = @('Button','Edit','MenuItem','Hyperlink','CheckBox','RadioButton','ComboBox','TabItem','ListItem','TreeItem','Document')
    $all = $target.FindAll([System.Windows.Automation.TreeScope]::Descendants, [System.Windows.Automation.Condition]::TrueCondition)
    $out = New-Object System.Collections.ArrayList
    $idx = 1
    foreach ($el in $all) {
      if ($idx -gt ${maxElements}) { break }
      $rect = $el.Current.BoundingRectangle
      if ($rect.IsEmpty -or $rect.Width -lt 4 -or $rect.Height -lt 4) { continue }
      $ct = $el.Current.ControlType.ProgrammaticName.Replace('ControlType.', '')
      $nm = ($el.Current.Name -as [string])
      $aid = ($el.Current.AutomationId -as [string])
      if (${clickableFilter ? '$true' : '$false'} -and ($clickableTypes -notcontains $ct) -and (-not $nm)) { continue }
      [void]$out.Add([PSCustomObject]@{
        markId = $idx
        name = if ($nm) { $nm.Substring(0, [Math]::Min(80, $nm.Length)) } else { '' }
        controlType = $ct
        automationId = if ($aid) { $aid.Substring(0, [Math]::Min(60, $aid.Length)) } else { '' }
        x = [int][Math]::Round($rect.X)
        y = [int][Math]::Round($rect.Y)
        width = [int][Math]::Round($rect.Width)
        height = [int][Math]::Round($rect.Height)
        centerX = [int][Math]::Round($rect.X + $rect.Width / 2)
        centerY = [int][Math]::Round($rect.Y + $rect.Height / 2)
        enabled = [bool]$el.Current.IsEnabled
      })
      $idx++
    }
    @{ windowTitle = $target.Current.Name; elements = $out } | ConvertTo-Json -Depth 4 -Compress
  `;
    const res = await execFileAsync('powershell.exe', ['-NoProfile', '-Command', script], { timeout: 15000 });
    if (res.error) {
        return {
            ok: false,
            windowTitle: options.windowTitle || 'Active Window',
            elements: [],
            error: res.stderr.trim() || res.error.message,
        };
    }
    try {
        const parsed = JSON.parse(res.stdout.trim());
        const list = Array.isArray(parsed.elements)
            ? parsed.elements
            : parsed.elements
                ? [parsed.elements]
                : [];
        setLatestMarkMap(list);
        return {
            ok: true,
            windowTitle: parsed.windowTitle || options.windowTitle || 'Active Window',
            elements: list,
        };
    }
    catch {
        return {
            ok: false,
            windowTitle: options.windowTitle || 'Active Window',
            elements: [],
            error: 'Failed to parse UI Automation tree JSON.',
        };
    }
}
async function clickUIElement(target, nutClick) {
    let match;
    if (typeof target.markId === 'number') {
        match = latestMarkMap.get(target.markId);
    }
    if (!match && (target.name || target.automationId)) {
        const tree = await getUIElementTree({ windowTitle: target.windowTitle, maxElements: 120, clickableOnly: true });
        if (!tree.ok) {
            return {
                ok: false,
                summary: `UI Automation unavailable (${tree.error}). Fall back to screenshot + vision.`,
                error: tree.error,
            };
        }
        const nameNeedle = (target.name ?? '').toLowerCase();
        const aidNeedle = (target.automationId ?? '').toLowerCase();
        const typeNeedle = (target.controlType ?? '').toLowerCase();
        match = tree.elements.find((el) => {
            if (typeNeedle && el.controlType.toLowerCase() !== typeNeedle)
                return false;
            if (aidNeedle && el.automationId.toLowerCase() === aidNeedle)
                return true;
            if (nameNeedle && el.name.toLowerCase() === nameNeedle)
                return true;
            if (nameNeedle && el.name.toLowerCase().includes(nameNeedle))
                return true;
            return false;
        });
    }
    if (!match) {
        return {
            ok: false,
            summary: 'Matching UI element not found via UI Automation. Fall back to screenshot_som or screenshot + vision.',
            error: 'ELEMENT_NOT_FOUND',
        };
    }
    // Prefer UI Automation InvokePattern on Windows; fall back to clicking bounding-box center
    if (nutClick) {
        await nutClick(match.centerX, match.centerY);
        return {
            ok: true,
            summary: `Clicked [${match.markId}] ${match.controlType} "${match.name || match.automationId}" at (${match.centerX}, ${match.centerY}).`,
            data: match,
        };
    }
    const script = `
    Add-Type -TypeDefinition 'using System; using System.Runtime.InteropServices; public class MouseClick { [DllImport("user32.dll")] public static extern bool SetCursorPos(int X, int Y); [DllImport("user32.dll")] public static extern void mouse_event(uint dwFlags, int dx, int dy, uint cButtons, uint dwExtraInfo); }';
    [MouseClick]::SetCursorPos(${match.centerX}, ${match.centerY}) | Out-Null;
    [MouseClick]::mouse_event(0x02, 0, 0, 0, 0);
    [MouseClick]::mouse_event(0x04, 0, 0, 0, 0);
  `;
    const clickRes = await execFileAsync('powershell.exe', ['-NoProfile', '-Command', script]);
    if (clickRes.error) {
        return { ok: false, summary: `Failed clicking element [${match.markId}].`, error: clickRes.error.message };
    }
    return {
        ok: true,
        summary: `Clicked [${match.markId}] ${match.controlType} "${match.name || match.automationId}" at (${match.centerX}, ${match.centerY}).`,
        data: match,
    };
}
async function handleDeepWindowManage(args) {
    const action = String(args.action ?? 'list');
    const title = psEscape(String(args.title ?? '').trim());
    if (process.platform !== 'win32') {
        return { ok: false, summary: 'Advanced window control requires Windows 10/11.', error: 'UNSUPPORTED_PLATFORM' };
    }
    if (action === 'list') {
        const script = `
      Add-Type -TypeDefinition 'using System; using System.Runtime.InteropServices; public struct RECT { public int Left; public int Top; public int Right; public int Bottom; } public class WinList { [DllImport("user32.dll")] public static extern bool GetWindowRect(IntPtr hWnd, out RECT rect); }';
      Get-Process | Where-Object { $_.MainWindowTitle } | ForEach-Object {
        $r = New-Object RECT
        [WinList]::GetWindowRect($_.MainWindowHandle, [ref]$r) | Out-Null
        [PSCustomObject]@{ pid = $_.Id; process = $_.ProcessName; title = $_.MainWindowTitle; x = $r.Left; y = $r.Top; width = ($r.Right - $r.Left); height = ($r.Bottom - $r.Top) }
      } | ConvertTo-Json -Compress
    `;
        const res = await execFileAsync('powershell.exe', ['-NoProfile', '-Command', script]);
        if (res.error)
            return { ok: false, summary: 'Could not list windows.', error: res.error.message };
        try {
            const parsed = JSON.parse(res.stdout.trim() || '[]');
            const windows = Array.isArray(parsed) ? parsed : [parsed];
            return { ok: true, summary: `Found ${windows.length} visible window(s).`, data: { windows } };
        }
        catch {
            return { ok: true, summary: 'Retrieved windows.', data: { raw: res.stdout.slice(0, 3000) } };
        }
    }
    if (action === 'virtual_desktop_next' || action === 'virtual_desktop_prev' || action === 'virtual_desktop_new') {
        const keyMap = {
            virtual_desktop_next: '^{#}{RIGHT}',
            virtual_desktop_prev: '^{#}{LEFT}',
            virtual_desktop_new: '^{#}d',
        };
        const vkThird = action === 'virtual_desktop_next' ? '0x27' : action === 'virtual_desktop_prev' ? '0x25' : '0x44';
        void keyMap;
        const script = `
      Add-Type -TypeDefinition 'using System; using System.Runtime.InteropServices; public class VDesk { [DllImport("user32.dll")] public static extern void keybd_event(byte bVk, byte bScan, uint dwFlags, UIntPtr dwExtraInfo); }';
      [VDesk]::keybd_event(0x5B, 0, 0, [UIntPtr]::Zero);
      [VDesk]::keybd_event(0x11, 0, 0, [UIntPtr]::Zero);
      [VDesk]::keybd_event(${vkThird}, 0, 0, [UIntPtr]::Zero);
      [VDesk]::keybd_event(${vkThird}, 0, 2, [UIntPtr]::Zero);
      [VDesk]::keybd_event(0x11, 0, 2, [UIntPtr]::Zero);
      [VDesk]::keybd_event(0x5B, 0, 2, [UIntPtr]::Zero);
    `;
        const res = await execFileAsync('powershell.exe', ['-NoProfile', '-Command', script]);
        return res.error
            ? { ok: false, summary: `Virtual desktop switch failed.`, error: res.error.message }
            : { ok: true, summary: `Executed ${action}.` };
    }
    if (action === 'move' || action === 'resize') {
        const x = Math.round(Number(args.x ?? 80));
        const y = Math.round(Number(args.y ?? 80));
        const w = Math.max(200, Math.round(Number(args.width ?? 1000)));
        const h = Math.max(150, Math.round(Number(args.height ?? 700)));
        const script = `
      Add-Type -TypeDefinition 'using System; using System.Runtime.InteropServices; public class WinMove { [DllImport("user32.dll")] public static extern bool SetWindowPos(IntPtr hWnd, IntPtr after, int X, int Y, int cx, int cy, uint flags); [DllImport("user32.dll")] public static extern IntPtr GetForegroundWindow(); }';
      $h = ${title ? `(Get-Process | Where-Object { $_.MainWindowTitle -like '*${title}*' } | Select-Object -First 1).MainWindowHandle` : `[WinMove]::GetForegroundWindow()`};
      if (-not $h -or $h -eq [IntPtr]::Zero) { throw 'Window not found' }
      $flags = ${action === 'move' ? '0x0001' : '0x0002'} # SWP_NOSIZE or SWP_NOMOVE
      [WinMove]::SetWindowPos($h, [IntPtr]::Zero, ${x}, ${y}, ${w}, ${h}, $flags) | Out-Null
    `;
        const res = await execFileAsync('powershell.exe', ['-NoProfile', '-Command', script]);
        return res.error
            ? { ok: false, summary: `Window ${action} failed.`, error: res.error.message }
            : { ok: true, summary: action === 'move' ? `Moved window to (${x}, ${y}).` : `Resized window to ${w}x${h}.` };
    }
    return { ok: false, summary: `Unknown deep window action "${action}".`, error: 'UNKNOWN_ACTION' };
}
async function handleDeepProcessManager(args) {
    const action = String(args.action ?? 'list');
    if (action === 'kill_name') {
        const cleanName = String(args.name ?? '').replace(/[^a-zA-Z0-9._ -]/g, '').trim();
        if (!cleanName)
            return { ok: false, summary: 'Process name is required.', error: 'INVALID_NAME' };
        const img = process.platform === 'win32' && !cleanName.endsWith('.exe') ? `${cleanName}.exe` : cleanName;
        const cmd = process.platform === 'win32' ? 'taskkill' : 'pkill';
        const cmdArgs = process.platform === 'win32' ? ['/F', '/IM', img] : ['-9', cleanName];
        const res = await execFileAsync(cmd, cmdArgs);
        return res.error
            ? { ok: false, summary: `Failed terminating "${cleanName}".`, error: res.stderr || res.error.message }
            : { ok: true, summary: `Terminated process "${cleanName}".` };
    }
    if (action === 'start') {
        const exe = String(args.command ?? args.name ?? '').trim();
        if (!exe)
            return { ok: false, summary: 'Executable path or name is required.', error: 'MISSING_COMMAND' };
        const passArgs = Array.isArray(args.args) ? args.args.map((a) => String(a)) : [];
        (0, child_process_1.spawn)(exe, passArgs, { detached: true, stdio: 'ignore' }).unref();
        return { ok: true, summary: `Started "${exe}" with ${passArgs.length} argument(s).` };
    }
    if (action === 'start_admin') {
        if (process.platform !== 'win32') {
            return { ok: false, summary: 'Administrator launch (UAC RunAs) is Windows-only.', error: 'UNSUPPORTED_PLATFORM' };
        }
        const exe = psEscape(String(args.command ?? args.name ?? '').trim());
        if (!exe)
            return { ok: false, summary: 'Executable path or name is required.', error: 'MISSING_COMMAND' };
        const argList = Array.isArray(args.args)
            ? args.args.map((a) => `'${psEscape(String(a))}'`).join(',')
            : '';
        const script = argList
            ? `Start-Process -FilePath '${exe}' -ArgumentList @(${argList}) -Verb RunAs`
            : `Start-Process -FilePath '${exe}' -Verb RunAs`;
        const res = await execFileAsync('powershell.exe', ['-NoProfile', '-Command', script]);
        return res.error
            ? { ok: false, summary: `Admin launch failed or UAC was declined.`, error: res.error.message }
            : { ok: true, summary: `Launched "${exe}" with administrator privileges.` };
    }
    return { ok: false, summary: `Unsupported deep process action "${action}".`, error: 'UNKNOWN_ACTION' };
}
async function handleSystemSettings(args) {
    if (process.platform !== 'win32') {
        return { ok: false, summary: 'System settings & registry tools require Windows 10/11.', error: 'UNSUPPORTED_PLATFORM' };
    }
    const setting = String(args.setting ?? '');
    const action = String(args.action ?? 'read');
    const value = args.value;
    if (setting === 'dark_mode') {
        const keyPath = 'HKCU:\\Software\\Microsoft\\Windows\\CurrentVersion\\Themes\\Personalize';
        if (action === 'read') {
            const res = await execFileAsync('powershell.exe', [
                '-NoProfile',
                '-Command',
                `Get-ItemProperty -Path '${keyPath}' | Select-Object AppsUseLightTheme, SystemUsesLightTheme | ConvertTo-Json -Compress`,
            ]);
            if (res.error)
                return { ok: false, summary: 'Could not read dark mode setting.', error: res.error.message };
            const parsed = JSON.parse(res.stdout.trim() || '{}');
            const isDark = parsed.AppsUseLightTheme === 0;
            return { ok: true, summary: `Windows dark mode is currently ${isDark ? 'ON' : 'OFF'}.`, data: { darkMode: isDark, raw: parsed } };
        }
        const enableDark = Boolean(value === true || value === 'on' || value === 'dark' || value === 1);
        const themeVal = enableDark ? 0 : 1;
        const res = await execFileAsync('powershell.exe', [
            '-NoProfile',
            '-Command',
            `Set-ItemProperty -Path '${keyPath}' -Name 'AppsUseLightTheme' -Value ${themeVal}; Set-ItemProperty -Path '${keyPath}' -Name 'SystemUsesLightTheme' -Value ${themeVal}`,
        ]);
        return res.error
            ? { ok: false, summary: 'Failed updating dark mode.', error: res.error.message }
            : { ok: true, summary: `Windows dark mode set to ${enableDark ? 'ON' : 'OFF'}.` };
    }
    if (setting === 'power_plan') {
        if (action === 'read') {
            const res = await execFileAsync('powercfg', ['/list']);
            return res.error
                ? { ok: false, summary: 'Could not list power plans.', error: res.error.message }
                : { ok: true, summary: 'Retrieved Windows power plans.', data: { plans: res.stdout.trim() } };
        }
        const planMap = {
            balanced: '381b4222-f694-41f0-9685-ff5bb260df2e',
            high_performance: '8c5e7fda-e8bf-4a96-9a85-a6e23a8c635c',
            power_saver: 'a1841308-3541-4fab-bc81-f71556f20b4a',
        };
        const guid = planMap[String(value ?? '').toLowerCase()];
        if (!guid) {
            return { ok: false, summary: 'Use power_plan value: balanced, high_performance, or power_saver.', error: 'INVALID_PLAN' };
        }
        const res = await execFileAsync('powercfg', ['/setactive', guid]);
        return res.error
            ? { ok: false, summary: 'Failed changing power plan.', error: res.error.message }
            : { ok: true, summary: `Activated power plan "${value}".` };
    }
    if (setting === 'wifi') {
        if (action === 'read') {
            const res = await execFileAsync('netsh', ['wlan', 'show', 'interfaces']);
            return { ok: !res.error, summary: 'Read Wi-Fi interface status.', data: { status: res.stdout.slice(0, 2000) } };
        }
        const state = value === true || value === 'on' || value === 'enable' ? 'enable' : 'disable';
        const res = await execFileAsync('netsh', ['interface', 'set', 'interface', 'name="Wi-Fi"', `admin=${state}`]);
        return res.error
            ? { ok: false, summary: `Could not ${state} Wi-Fi (may require admin).`, error: res.stderr || res.error.message }
            : { ok: true, summary: `Wi-Fi ${state}d.` };
    }
    if (setting === 'bluetooth' || setting === 'display' || setting === 'default_apps') {
        const uriMap = {
            bluetooth: 'ms-settings:bluetooth',
            display: 'ms-settings:display',
            default_apps: 'ms-settings:defaultapps',
        };
        (0, child_process_1.spawn)('cmd.exe', ['/c', 'start', '', uriMap[setting]], { detached: true, stdio: 'ignore' }).unref();
        return { ok: true, summary: `Opened Windows Settings (${setting}).` };
    }
    return { ok: false, summary: `Unsupported system setting "${setting}".`, error: 'INVALID_SETTING' };
}
async function handleWinget(args) {
    if (process.platform !== 'win32') {
        return { ok: false, summary: 'winget package management is Windows-only.', error: 'UNSUPPORTED_PLATFORM' };
    }
    const action = String(args.action ?? 'search');
    const pkg = sanitizePackageId(String(args.package ?? '').trim());
    if (action === 'list') {
        const res = await execFileAsync('winget', ['list', '--accept-source-agreements'], { timeout: 30000 });
        return { ok: !res.error, summary: 'Listed installed winget packages.', data: { output: res.stdout.slice(0, 6000) } };
    }
    if (!pkg) {
        return { ok: false, summary: 'Package name or ID is required.', error: 'MISSING_PACKAGE' };
    }
    if (action === 'search') {
        const res = await execFileAsync('winget', ['search', pkg, '--accept-source-agreements'], { timeout: 30000 });
        return { ok: !res.error, summary: `Searched winget for "${pkg}".`, data: { output: res.stdout.slice(0, 5000) } };
    }
    if (action === 'install') {
        const res = await execFileAsync('winget', ['install', '--id', pkg, '-e', '--accept-package-agreements', '--accept-source-agreements'], {
            timeout: 120000,
        });
        return res.error
            ? { ok: false, summary: `winget install "${pkg}" failed.`, error: res.stderr || res.error.message, data: { output: res.stdout.slice(0, 4000) } }
            : { ok: true, summary: `Installed "${pkg}" via winget.`, data: { output: res.stdout.slice(0, 4000) } };
    }
    if (action === 'uninstall') {
        const res = await execFileAsync('winget', ['uninstall', '--id', pkg, '-e', '--accept-source-agreements'], {
            timeout: 120000,
        });
        return res.error
            ? { ok: false, summary: `winget uninstall "${pkg}" failed.`, error: res.stderr || res.error.message }
            : { ok: true, summary: `Uninstalled "${pkg}" via winget.` };
    }
    return { ok: false, summary: `Unknown winget action "${action}".`, error: 'UNKNOWN_ACTION' };
}
async function fastFileSearchPC(args) {
    const query = String(args.query ?? '').trim();
    const maxResults = Math.max(1, Math.min(80, Number(args.maxResults ?? 25)));
    if (!query)
        return { ok: false, summary: 'Search query required.', error: 'EMPTY_QUERY' };
    // Prefer Voidtools Everything CLI (es.exe) for instant whole-PC search when installed
    if (process.platform === 'win32') {
        const esCheck = await execFileAsync('es.exe', ['-n', String(maxResults), query], { timeout: 6000 });
        if (!esCheck.error && esCheck.stdout.trim()) {
            const matches = esCheck.stdout
                .split(/\r?\n/)
                .map((l) => l.trim())
                .filter(Boolean)
                .map((fullPath) => ({ path: fullPath, name: path.basename(fullPath), engine: 'Everything CLI' }));
            return {
                ok: true,
                summary: `Everything CLI found ${matches.length} match(es) instantly.`,
                data: { engine: 'everything', matches },
            };
        }
    }
    // Fallback recursive directory scan
    const rootDir = path.resolve(String(args.directory || os.homedir()));
    const maxDepth = Math.max(1, Math.min(6, Number(args.maxDepth ?? 4)));
    const needle = query.toLowerCase();
    const skip = new Set(['node_modules', '.git', 'Windows', 'System32', '$Recycle.Bin']);
    const matches = [];
    const walk = (dir, depth) => {
        if (depth > maxDepth || matches.length >= maxResults)
            return;
        let items;
        try {
            items = fs.readdirSync(dir, { withFileTypes: true });
        }
        catch {
            return;
        }
        for (const item of items) {
            if (matches.length >= maxResults)
                break;
            const fullPath = path.join(dir, item.name);
            if (item.name.toLowerCase().includes(needle)) {
                matches.push({ path: fullPath, name: item.name, type: item.isDirectory() ? 'dir' : 'file' });
            }
            if (item.isDirectory() && !skip.has(item.name))
                walk(fullPath, depth + 1);
        }
    };
    walk(rootDir, 0);
    return {
        ok: true,
        summary: `Found ${matches.length} match(es) in ${rootDir} (install Everything CLI for instant whole-PC search).`,
        data: { engine: 'recursive', matches },
    };
}
async function readRichDocument(args) {
    const rawPath = String(args.path ?? '').trim();
    if (!rawPath)
        return { ok: false, summary: 'File path is required.', error: 'MISSING_PATH' };
    const target = path.resolve(rawPath);
    if (!fs.existsSync(target))
        return { ok: false, summary: `File not found: ${target}`, error: 'ENOENT' };
    const ext = path.extname(target).toLowerCase();
    if (['.png', '.jpg', '.jpeg', '.webp', '.bmp'].includes(ext)) {
        const buf = fs.readFileSync(target);
        const mime = ext === '.jpg' || ext === '.jpeg' ? 'image/jpeg' : `image/${ext.slice(1)}`;
        return {
            ok: true,
            summary: `Loaded image ${path.basename(target)} (${Math.round(buf.length / 1024)} KB) for vision inspection.`,
            imageBase64: buf.toString('base64'),
            imageMimeType: mime,
        };
    }
    if (ext === '.pdf') {
        const pdfParse = tryRequire('pdf-parse');
        if (!pdfParse) {
            return {
                ok: false,
                summary: 'pdf-parse is not installed. Run "npm install --no-save pdf-parse" to parse PDF files.',
                error: 'MISSING_DEPENDENCY',
            };
        }
        const fn = pdfParse.default ?? pdfParse;
        const data = await fn(fs.readFileSync(target));
        return {
            ok: true,
            summary: `Extracted ${String(data.text ?? '').length} chars from PDF (${data.numpages ?? '?'} pages).`,
            data: { text: String(data.text ?? '').slice(0, 12000), pages: data.numpages },
        };
    }
    if (ext === '.docx') {
        const mammoth = tryRequire('mammoth');
        if (mammoth) {
            const result = await mammoth.extractRawText({ path: target });
            return {
                ok: true,
                summary: `Extracted ${String(result.value ?? '').length} chars from DOCX.`,
                data: { text: String(result.value ?? '').slice(0, 12000) },
            };
        }
        if (process.platform === 'win32') {
            const script = `Add-Type -AssemblyName System.IO.Compression.FileSystem; $z = [System.IO.Compression.ZipFile]::OpenRead('${psEscape(target)}'); $e = $z.GetEntry('word/document.xml'); $sr = New-Object System.IO.StreamReader($e.Open()); $xml = $sr.ReadToEnd(); $sr.Close(); $z.Dispose(); ($xml -replace '<[^>]+>', ' ' -replace '\\s+', ' ').Trim()`;
            const res = await execFileAsync('powershell.exe', ['-NoProfile', '-Command', script]);
            if (!res.error) {
                return { ok: true, summary: `Extracted DOCX text via PowerShell.`, data: { text: res.stdout.slice(0, 12000) } };
            }
        }
        return { ok: false, summary: 'Install "mammoth" to read DOCX files cross-platform.', error: 'MISSING_DEPENDENCY' };
    }
    if (ext === '.xlsx' || ext === '.xls') {
        const xlsx = tryRequire('xlsx');
        if (!xlsx) {
            return {
                ok: false,
                summary: 'xlsx package is not installed. Run "npm install --no-save xlsx" to parse spreadsheets.',
                error: 'MISSING_DEPENDENCY',
            };
        }
        const wb = xlsx.readFile(target);
        const sheetNames = wb.SheetNames;
        const preview = {};
        for (const name of sheetNames.slice(0, 3)) {
            preview[name] = xlsx.utils.sheet_to_csv(wb.Sheets[name]).slice(0, 3500);
        }
        return {
            ok: true,
            summary: `Read ${sheetNames.length} sheet(s) from ${path.basename(target)}.`,
            data: { sheets: sheetNames, preview },
        };
    }
    const text = fs.readFileSync(target, 'utf8');
    return {
        ok: true,
        summary: `Read ${text.length} chars from ${path.basename(target)}.`,
        data: { text: text.slice(0, 12000) },
    };
}
