// Secure preload bridge exposing typed IPC calls to the React renderer
const { contextBridge, ipcRenderer } = eval('require')('electron') as any;

contextBridge.exposeInMainWorld('jbElectron', {
  isElectron: true,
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
  fetchWeather: (city: string) => ipcRenderer.invoke('jb:weather:fetch', city),
  webSearch: (query: string) => ipcRenderer.invoke('jb:web:search', query),
  webFetch: (url: string) => ipcRenderer.invoke('jb:web:fetch', url),
  fetchLayoutReference: (url: string, rightsConfirmed: boolean) =>
    ipcRenderer.invoke('jb:dev:fetch-layout', url, rightsConfirmed),
  notify: (title: string, body: string) => ipcRenderer.invoke('jb:notify', title, body),
  setMiniMode: (enabled: boolean) => ipcRenderer.invoke('jb:window:mini', enabled),
  setAlwaysOnTop: (enabled: boolean) => ipcRenderer.invoke('jb:window:pin', enabled),
  setStartOnBoot: (enabled: boolean) => ipcRenderer.invoke('jb:system:autostart', enabled),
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
    ipcRenderer.on('jb:window:mini-toggle', (_e: unknown, enabled: boolean) => cb(Boolean(enabled)));
  },
});
