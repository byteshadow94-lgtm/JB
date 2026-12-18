# JB — Desktop AI Assistant

A Jarvis-style desktop AI assistant built with **React**, **TypeScript**, **Node.js**, **Express**, and **Electron**.

## Project Structure

- `src/main/` — Electron main process: frameless transparent window, `safeStorage` encrypted config store, standalone Node LLM/weather/web IPC (works as `.exe` without Express), system tray icon with synced Mini Mode toggle, global hotkeys (`Ctrl+Shift+Esc` emergency stop, `Ctrl+Shift+J` summon), native OS notifications, DPI/multi-monitor scaling, full native tool runner, persistent memory store, and Windows startup toggle.
- `src/renderer/` — React Jarvis HUD UI: first-run setup screen, boot-up sequence, canvas Arc-Reactor orb, voice input (`Hey JB` wake phrase, push-to-talk, automatic Whisper fallback, TTS voice selector), `Ctrl+K` command palette, Protocols & Routines, Quick Notes, subtle Web Audio sound effects, chat + tool loop, live action log, telemetry with disk usage & high-load alerts, clock/date, live Open-Meteo weather, memory, reminders/timers/alarms, plugins, settings, safety confirmation modal, and mini floating orb mode.
- `src/agent/` — Shared multi-provider LLM client (OpenAI-compatible `/chat/completions`, Anthropic `/v1/messages`, vision image attachments, tool calling), agent loop with `AbortSignal` stopping, safety risk classifier, tool registry, and plugin loader.
- `src/tools/` — One dedicated TypeScript file per tool (42 core tools: screenshot, monitor/DPI info, OCR fallback, mouse/keyboard/horizontal scroll, window focus/snap/minimize/maximize, app launch/close, PowerShell/CMD shell, file ops + recursive search, URL open/web search/web fetch, clipboard, volume set/unmute, brightness, media keys, process manager, system diagnostics, desktop notifications, power lock/sleep/restart/shutdown, memory, quick notes, and reminders).
- `server.ts` — Local Express proxy server providing CORS-free LLM routing, Whisper transcription proxy, real host system telemetry (`os`), live Open-Meteo weather, DuckDuckGo web search, and readable webpage fetch for the browser preview.

## Prerequisites

Before installing JB, make sure your PC has:

- **Node.js 20 LTS or newer** (includes `npm`) — download from [nodejs.org](https://nodejs.org)
- **Windows 10 / 11** (64-bit) recommended for full native PC control (volume, brightness, window snapping, PowerShell, lock/sleep/restart/shutdown)
- **An AI provider API key** (OpenAI, Anthropic, OpenRouter, or any OpenAI-compatible server) — *or* **Ollama** installed locally for free offline use
- **Microphone** (optional, for `"Hey JB"` wake word and push-to-talk)
- *(Only if a native addon fails to find a prebuilt binary)* **Visual Studio Build Tools** with the "Desktop development with C++" workload

Verify Node.js and npm in **PowerShell** or **Terminal**:

```powershell
node -v
npm -v
```

## Full Installation Process

### 1. Download or Extract the Project

Open PowerShell inside the JB project folder (for example, `C:\Projects\jb-assistant`):

```powershell
cd path\to\jb-assistant
```

*(If you exported a `.zip`, extract it first, then open Terminal in that extracted folder.)*

### 2. Install Core Dependencies

```powershell
npm install
```

This installs React, Vite, Express, TypeScript, Framer Motion, Zod, Lucide icons, and Tailwind CSS.

### 3. Choose How You Want to Run JB

#### Option A — Run the Web HUD Preview (Fastest)

```powershell
npm start
```

Open **`http://localhost:3000`** in Chrome or Edge. You can test setup, chat, vision screenshot capture, web search/fetch, voice input/output, reminders, memory, notes, and Protocols immediately.

#### Option B — Install Full Electron Desktop Control (Recommended for PC Control)

Install Electron and native Windows automation addons:

```powershell
npm run setup:desktop
```

This installs:
- `electron` & `electron-builder` (frameless transparent window, tray icon, global hotkeys, `.exe` packager)
- `@nut-tree-fork/nut-js` (mouse move, click, drag, scroll, typing, hotkeys)
- `screenshot-desktop` (multi-monitor screen capture)
- `systeminformation` (CPU, RAM, GPU, battery, disk usage)
- `tesseract.js` (OCR screen text fallback)
- `active-win` (active foreground window context)

Then compile and launch the JB desktop window:

```powershell
npm run electron:start
```

#### Option C — Build & Install the Windows `.exe` Installer

After completing Steps 1–2 and `npm run setup:desktop`, build the standalone NSIS Windows installer:

```powershell
npm run build:win
```

When finished:
1. Open the generated `release/` folder.
2. Double-click **`JB-Setup-<version>.exe`**.
3. Follow the installer wizard (creates Desktop and Start Menu shortcuts).
4. Launch **JB Assistant** — the packaged `.exe` runs completely standalone (no Express server required).

### 4. Optional: Set Up Local Offline AI with Ollama

If you do not want to use a cloud API key:

1. Install Ollama from [ollama.com](https://ollama.com).
2. Pull a vision-capable model (for screen understanding):
   ```powershell
   ollama pull llama3.2-vision
   ```
   *(Or for text-only chat: `ollama pull llama3.2`.)*
3. On JB's First-Run Setup screen, click the **Ollama (Local)** preset:
   - Base URL: `http://localhost:11434/v1`
   - Model name: `llama3.2-vision`
   - API key: leave blank
4. Click **Test Connection**, then **Save and Launch JB**.

> **Note:** Local `http://localhost:11434` Ollama endpoints work natively in the **Electron desktop app**. The cloud web preview proxy only connects to public HTTPS providers.

### 5. First-Run Configuration & Startup

On first launch, JB opens the Setup screen before the HUD:
1. Choose a provider preset (**OpenAI**, **Anthropic**, **OpenRouter**, **Ollama (Local)**, or **Custom**).
2. Enter your **Base URL**, **Model name**, and **API key**.
3. Enter your **name** (for personalized greetings) and **weather city**.
4. Click **Test Connection** to confirm the API responds.
5. Click **Save and Launch JB**.

To make JB start automatically with Windows, open **Settings** inside JB and check **Start JB on Windows boot (Electron)**.

## Updating Later

When you update the code or pull new changes:

```powershell
npm install
npm run electron:start
```

To rebuild a fresh installer:

```powershell
npm run build:win
```

## Keyboard Shortcuts

| Shortcut | Action |
| :--- | :--- |
| **`Ctrl+Shift+Esc`** | Emergency Stop (immediately halts agent & silences speech) |
| **`Ctrl+Shift+J`** | Global Summon / Hide JB window (Electron) |
| **`Ctrl+K`** | Open Command Palette (Protocols, actions, navigation) |

## Troubleshooting

- **Electron opens a blank window:** Run `npm run electron:start` instead of running `electron` directly so `dist/` and `dist-electron/` are freshly built.
- **`npm run setup:desktop` fails on a native module:** Make sure you are on Node.js 20 LTS and have Visual Studio Build Tools ("Desktop development with C++") installed, then re-run `npm run setup:desktop`.
- **Microphone / voice not working:** Grant microphone access in Windows **Settings → Privacy & security → Microphone** and allow browser mic permission. If Speech Recognition isn't supported in Electron/your browser, JB automatically falls back to recording audio for Whisper transcription when a Whisper-compatible OpenAI endpoint is configured.
- **Brightness control has no effect:** External desktop monitors connected via HDMI/DisplayPort often ignore WMI software brightness; laptop internal displays are supported natively.
- **Connection test fails with HTTP 401/404:** Double-check the API key, exact model name (e.g. `gpt-4o-mini` or `claude-sonnet-4-20250514`), and Base URL (no extra trailing paths needed).
- **Port 3000 already in use (Web Preview):** Close the previous terminal running `npm start`, or run with a different port: `$env:PORT=3001; npm start` (PowerShell).

## Testing Each Stage

1. **Stage 1 — First-Run Setup & Connection**
   - On first launch, pick a preset (OpenAI, Anthropic, OpenRouter, Ollama, or Custom).
   - Enter Base URL, Model name, and API key (optional for local Ollama).
   - Click **Test Connection** to verify latency and model reply.
   - Click **Save and Launch JB**. Keys are encrypted with Electron `safeStorage` on desktop.
2. **Stage 2 — Chat, Vision & Core Tools**
   - Type a prompt in the Console composer or click **Capture Screen**.
   - Confirm the Live Action Log updates with tool name, risk tier, duration, and status.
   - In Electron, test mouse/keyboard actions (`click`, `type_text`, `hotkey`), `open_app`, and `ocr_screen`.
3. **Stage 3 — Voice Control**
   - Click the Arc-Reactor orb or microphone button to speak a command.
   - In **Settings**, choose a system TTS voice, adjust speech speed, and enable the **"Hey JB"** wake phrase.
4. **Stage 4 — Safety & Emergency Stop**
   - Toggle between **Ask All**, **Smart**, and **Auto** in the right panel.
   - High-risk tools (`file_delete`, destructive `run_shell`, `close_app`, `power_control`) always pause for approval.
   - Press **`Ctrl+Shift+Esc`** at any time to immediately halt the active agent loop and silence speech.
5. **Stage 5 — Memory, Reminders, Plugins & Mini Mode**
   - Save a fact in **Memory** or ask JB in chat to remember your preference.
   - Create a countdown in **Reminders** to verify chime and spoken alerts.
   - Toggle or register custom HTTP webhook tools in **Plugins**.
   - Click **Mini Mode** in the top bar to collapse JB into the floating Arc-Reactor orb.

## Security Notes

- In Electron mode, API keys are encrypted via OS-backed `safeStorage` before being written to disk.
- In web preview mode, API calls proxy through `server.ts` so credentials are never logged or sent with browser CORS exposure, and local/metadata addresses are blocked by server-side URL validation.
- External URLs opened by JB are restricted to `http://` and `https://`.
- System-modifying actions require explicit confirmation before execution.
