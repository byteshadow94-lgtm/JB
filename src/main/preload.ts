// Secure preload bridge exposing typed IPC calls to the React renderer
const { contextBridge, ipcRenderer } = require('electron') as {
  contextBridge: { exposeInMainWorld: (name: string, api: Record<string, unknown>) => void };
  ipcRenderer: {
    invoke: (channel: string, ...args: unknown[]) => Promise<unknown>;
    send: (channel: string, ...args: unknown[]) => void;
    on: (channel: string, listener: (...args: unknown[]) => void) => void;
  };
};

contextBridge.exposeInMainWorld('jbElectron', {
  isElectron: true,
  platform: process.platform,
  hasNativeWindowControls: process.platform === 'win32',
  loadConfig: () => ipcRenderer.invoke('jb:config:load'),
  saveConfig: (settings: unknown) => ipcRenderer.invoke('jb:config:save', settings),
  loadMemory: () => ipcRenderer.invoke('jb:memory:load'),
  saveMemory: (entry: unknown) => ipcRenderer.invoke('jb:memory:save', entry),
  deleteMemory: (id: string) => ipcRenderer.invoke('jb:memory:delete', id),
  saveReminders: (items: unknown) => ipcRenderer.invoke('jb:reminders:save', items),
  saveConversations: (messages: unknown) => ipcRenderer.invoke('jb:conversations:save', messages),
  getSystemStats: () => ipcRenderer.invoke('jb:system:stats'),
  executeTool: (toolName: string, args: Record<string, unknown>) =>
    ipcRenderer.invoke('jb:tool:execute', toolName, args),
  llmTest: (config: unknown) => ipcRenderer.invoke('jb:llm:test', config),
  llmChat: (payload: unknown) => ipcRenderer.invoke('jb:llm:chat', payload),
  transcribeAudio: (payload: { baseUrl?: string; apiKey?: string; audioBase64: string; mimeType?: string }) =>
    ipcRenderer.invoke('jb:llm:transcribe', payload),
  speakNative: (text: string, rate?: number) => ipcRenderer.invoke('jb:speech:speak', text, rate),
  stopNativeSpeech: () => ipcRenderer.send('jb:speech:stop'),
  startNativeDictation: () => ipcRenderer.invoke('jb:speech:dictate-start'),
  stopNativeDictation: () => ipcRenderer.send('jb:speech:dictate-stop'),
  setNativeWakeWord: (enabled: boolean, wakeWord: string) =>
    ipcRenderer.invoke('jb:speech:wake-set', enabled, wakeWord),
  updateAuraState: (state: string, caption?: string) => ipcRenderer.send('jb:aura:state', state, caption),
  setFabVisible: (visible: boolean) => ipcRenderer.send('jb:fab:visible', visible),
  sendFabState: (state: unknown) => ipcRenderer.send('jb:fab:state', state),
  resizeFabWindow: (expanded: boolean) => ipcRenderer.send('jb:fab:resize', expanded),
  moveFabWindow: (dx: number, dy: number) => ipcRenderer.send('jb:fab:move', dx, dy),
  sendFabAction: (action: string, payload?: unknown) => ipcRenderer.send('jb:fab:action', action, payload),
  fetchWeather: (city: string) => ipcRenderer.invoke('jb:weather:fetch', city),
  webSearch: (query: string) => ipcRenderer.invoke('jb:web:search', query),
  webFetch: (url: string) => ipcRenderer.invoke('jb:web:fetch', url),
  fetchLayoutReference: (url: string, rightsConfirmed: boolean) =>
    ipcRenderer.invoke('jb:dev:fetch-layout', url, rightsConfirmed),
  notify: (title: string, body: string) => ipcRenderer.invoke('jb:notify', title, body),
  setMiniMode: (enabled: boolean) => ipcRenderer.invoke('jb:window:mini', enabled),
  setMiniBounds: (expanded: boolean) => ipcRenderer.invoke('jb:window:mini-size', expanded),
  setAlwaysOnTop: (enabled: boolean) => ipcRenderer.invoke('jb:window:pin', enabled),
  setStartOnBoot: (enabled: boolean) => ipcRenderer.invoke('jb:system:autostart', enabled),
  setWindowSize: (payload: { preset?: string; width?: number; height?: number }) =>
    ipcRenderer.invoke('jb:window:set-size', payload),
  setWindowOpacity: (opacity: number) => ipcRenderer.invoke('jb:window:opacity', opacity),
  setWindowZoom: (factor: number) => ipcRenderer.invoke('jb:window:zoom', factor),
  hideToTray: () => ipcRenderer.send('jb:window:hide'),
  quitApp: () => ipcRenderer.send('jb:app:quit'),
  summonWindow: () => ipcRenderer.send('jb:window:summon'),
  minimizeWindow: () => ipcRenderer.send('jb:window:minimize'),
  toggleMaximizeWindow: () => ipcRenderer.send('jb:window:maximize'),
  closeWindow: () => ipcRenderer.send('jb:window:hide'),
  onEmergencyStop: (cb: () => void) => {
    ipcRenderer.on('jb:hotkey:emergency-stop', () => cb());
  },
  onSummon: (cb: () => void) => {
    ipcRenderer.on('jb:hotkey:summon', () => cb());
  },
  onMiniToggle: (cb: (enabled: boolean) => void) => {
    ipcRenderer.on('jb:window:mini-toggle', (_e: unknown, enabled: unknown) => cb(Boolean(enabled)));
  },
  onMaximizedChange: (cb: (maximized: boolean) => void) => {
    ipcRenderer.on('jb:window:maximized', (_e: unknown, maximized: unknown) => cb(Boolean(maximized)));
  },
  onNativeSpeechEvent: (cb: (ev: { type: string; text?: string; error?: string }) => void) => {
    ipcRenderer.on('jb:speech:event', (_e: unknown, ev: unknown) => {
      if (ev && typeof ev === 'object') cb(ev as { type: string; text?: string; error?: string });
    });
  },
  onNativeWake: (cb: () => void) => {
    ipcRenderer.on('jb:speech:wake', () => cb());
  },
  onFabState: (cb: (state: unknown) => void) => {
    ipcRenderer.on('jb:fab:state', (_e: unknown, state: unknown) => cb(state));
  },
  onFabAction: (cb: (action: string, payload?: unknown) => void) => {
    ipcRenderer.on('jb:fab:action', (_e: unknown, action: unknown, payload: unknown) =>
      cb(String(action || ''), payload)
    );
  },
});
