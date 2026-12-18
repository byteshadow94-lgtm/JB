import type {
  AgentMessage,
  AuditLogEntry,
  BackgroundCodingTask,
  ConnectionTestResult,
  JBSettings,
  LLMChatResponse,
  MacroSkill,
  MemoryEntry,
  PluginDefinition,
  ProtocolRoutine,
  ProviderConfig,
  ProviderPresetId,
  QuickNote,
  ReminderItem,
  SystemStats,
  ToolDefinition,
  ToolResult,
  WeatherInfo,
} from '../agent/types';
import { DEFAULT_PLUGINS } from '../agent/pluginLoader';

export interface ElectronBridge {
  isElectron: boolean;
  platform?: string;
  hasNativeWindowControls?: boolean;
  loadConfig: () => Promise<JBSettings | null>;
  saveConfig: (settings: JBSettings) => Promise<{ encrypted: boolean }>;
  loadMemory: () => Promise<{
    memories: MemoryEntry[];
    reminders: ReminderItem[];
    conversations: AgentMessage[];
  }>;
  saveMemory: (entry: Omit<MemoryEntry, 'id' | 'updatedAt'>) => Promise<MemoryEntry>;
  deleteMemory: (id: string) => Promise<void>;
  saveReminders: (items: ReminderItem[]) => Promise<void>;
  saveConversations: (messages: AgentMessage[]) => Promise<void>;
  getSystemStats: () => Promise<SystemStats>;
  executeTool: (toolName: string, args: Record<string, unknown>) => Promise<ToolResult>;
  llmTest?: (config: ProviderConfig) => Promise<ConnectionTestResult>;
  llmChat?: (payload: {
    config: ProviderConfig;
    systemPrompt: string;
    messages: AgentMessage[];
    tools: ToolDefinition[];
    maxTokens?: number;
  }) => Promise<LLMChatResponse>;
  transcribeAudio?: (payload: {
    baseUrl?: string;
    apiKey?: string;
    audioBase64: string;
    mimeType?: string;
  }) => Promise<{ text?: string; error?: string }>;
  speakNative?: (text: string, rate?: number) => Promise<boolean>;
  stopNativeSpeech?: () => void;
  startNativeDictation?: () => Promise<boolean>;
  stopNativeDictation?: () => void;
  setNativeWakeWord?: (enabled: boolean, wakeWord: string) => Promise<boolean>;
  updateAuraState?: (state: string, caption?: string) => void;
  setFabVisible?: (visible: boolean) => void;
  sendFabState?: (state: {
    orbState: string;
    isListening: boolean;
    isRunning: boolean;
    activeSpeechText: string;
    lastReplyText: string;
    liveUserTranscript: string;
    audioLevel: number;
  }) => void;
  resizeFabWindow?: (expanded: boolean) => void;
  moveFabWindow?: (dx: number, dy: number) => void;
  sendFabAction?: (action: string, payload?: unknown) => void;
  fetchWeather?: (city: string) => Promise<WeatherInfo>;
  webSearch?: (query: string) => Promise<{ query: string; results: Array<{ title: string; snippet: string; url: string }> }>;
  webFetch?: (url: string) => Promise<{ url: string; status: number; text: string }>;
  fetchLayoutReference?: (
    url: string,
    rightsConfirmed: boolean
  ) => Promise<{ url: string; title: string; cleanedHtml: string; removedCount: number }>;
  notify?: (title: string, body: string) => Promise<void>;
  setMiniMode: (enabled: boolean) => Promise<void>;
  setMiniBounds?: (expanded: boolean) => Promise<void>;
  setAlwaysOnTop: (enabled: boolean) => Promise<void>;
  setStartOnBoot: (enabled: boolean) => Promise<void>;
  setWindowSize?: (payload: { preset?: string; width?: number; height?: number }) => Promise<void>;
  setWindowOpacity?: (opacity: number) => Promise<void>;
  setWindowZoom?: (factor: number) => Promise<void>;
  hideToTray?: () => void;
  quitApp?: () => void;
  summonWindow?: () => void;
  minimizeWindow: () => void;
  toggleMaximizeWindow: () => void;
  closeWindow: () => void;
  onEmergencyStop: (cb: () => void) => void;
  onSummon: (cb: () => void) => void;
  onMiniToggle?: (cb: (enabled: boolean) => void) => void;
  onMaximizedChange?: (cb: (maximized: boolean) => void) => void;
  onNativeSpeechEvent?: (cb: (ev: { type: string; text?: string; error?: string }) => void) => void;
  onNativeWake?: (cb: () => void) => void;
  onFabState?: (cb: (state: any) => void) => void;
  onFabAction?: (cb: (action: string, payload?: unknown) => void) => void;
}

declare global {
  interface Window {
    jbElectron?: ElectronBridge;
  }
}

export const PROVIDER_PRESETS: Record<
  ProviderPresetId,
  {
    label: string;
    format: 'openai' | 'anthropic';
    baseUrl: string;
    defaultModel: string;
    requiresKey: boolean;
    supportsVision: boolean;
  }
> = {
  openai: {
    label: 'OpenAI',
    format: 'openai',
    baseUrl: 'https://api.openai.com/v1',
    defaultModel: 'gpt-4o-mini',
    requiresKey: true,
    supportsVision: true,
  },
  anthropic: {
    label: 'Anthropic',
    format: 'anthropic',
    baseUrl: 'https://api.anthropic.com',
    defaultModel: 'claude-sonnet-4-20250514',
    requiresKey: true,
    supportsVision: true,
  },
  openrouter: {
    label: 'OpenRouter',
    format: 'openai',
    baseUrl: 'https://openrouter.ai/api/v1',
    defaultModel: 'openai/gpt-4o-mini',
    requiresKey: true,
    supportsVision: true,
  },
  ollama: {
    label: 'Ollama (Local)',
    format: 'openai',
    baseUrl: 'http://localhost:11434/v1',
    defaultModel: 'llama3.2-vision',
    requiresKey: false,
    supportsVision: true,
  },
  custom: {
    label: 'Custom OpenAI-Compatible',
    format: 'openai',
    baseUrl: 'https://api.openai.com/v1',
    defaultModel: '',
    requiresKey: true,
    supportsVision: true,
  },
};

export const DEFAULT_SETTINGS: JBSettings = {
  provider: {
    providerName: 'OpenAI',
    preset: 'openai',
    format: 'openai',
    baseUrl: 'https://api.openai.com/v1',
    apiKey: '',
    model: 'gpt-4o-mini',
    supportsVision: true,
  },
  safetyMode: 'smart_confirm',
  emergencyHotkey: 'Ctrl+Shift+Esc',
  summonHotkey: 'Ctrl+Shift+J',
  startOnBoot: true,
  alwaysOnTop: false,
  soundEnabled: true,
  wakeWordEnabled: true,
  wakeWord: 'hey jb',
  voiceName: '',
  voiceRate: 1.0,
  autoSpeak: true,
  userName: '',
  weatherCity: 'London',
  maxAgentSteps: 8,
  uiScale: 1,
  windowOpacity: 1,
  windowPreset: 'standard',
  floatingButtonEnabled: true,
  setupCompleted: false,
};

export const DEFAULT_PROTOCOLS: ProtocolRoutine[] = [
  {
    id: 'proto_morning',
    name: 'Morning Brief',
    triggerPhrase: 'good morning',
    description: 'Check system diagnostics, recall active reminders, and summarize priorities.',
    prompt: 'Run system_diagnostics and list_reminders, then give me a concise morning briefing.',
    builtIn: true,
  },
  {
    id: 'proto_health',
    name: 'PC Health Check',
    triggerPhrase: 'health check',
    description: 'Inspect CPU, RAM, top processes, and flag anything hogging resources.',
    prompt: 'Run system_diagnostics and list top running processes using process_manager (action: list). Summarize PC health and highlight anything using excessive RAM or CPU.',
    builtIn: true,
  },
  {
    id: 'proto_focus',
    name: 'Focus Mode',
    triggerPhrase: 'focus mode',
    description: 'Save a quick focus note, start a 25-minute Pomodoro timer, and send a notification.',
    prompt: 'Schedule a 25 minute timer called "Focus Session" (delaySeconds: 1500) and trigger a desktop notification titled "Focus Mode Active" telling me to stay on task.',
    builtIn: true,
  },
  {
    id: 'proto_wrap',
    name: 'Clean Wrap-Up',
    triggerPhrase: 'wrap up',
    description: 'Check active reminders, list running apps, and save a short end-of-day note.',
    prompt: 'Call list_reminders and list_notes, then give me a quick wrap-up checklist for finishing my session.',
    builtIn: true,
  },
];

const STORAGE_KEYS = {
  settings: 'jb_assistant_settings_v1',
  memories: 'jb_assistant_memories_v1',
  reminders: 'jb_assistant_reminders_v1',
  conversations: 'jb_assistant_conversations_v1',
  plugins: 'jb_assistant_plugins_v1',
  protocols: 'jb_assistant_protocols_v1',
  notes: 'jb_assistant_notes_v1',
  macros: 'jb_assistant_macros_v1',
  auditLog: 'jb_assistant_audit_v1',
  devTasks: 'jb_assistant_dev_tasks_v1',
};

export function isElectronRuntime(): boolean {
  return Boolean(typeof window !== 'undefined' && window.jbElectron?.isElectron);
}

export async function loadSettings(): Promise<JBSettings | null> {
  if (window.jbElectron) {
    return window.jbElectron.loadConfig();
  }
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.settings);
    if (!raw) return null;
    return { ...DEFAULT_SETTINGS, ...(JSON.parse(raw) as Partial<JBSettings>) };
  } catch {
    return null;
  }
}

export async function saveSettings(settings: JBSettings): Promise<{ encrypted: boolean }> {
  if (window.jbElectron) {
    return window.jbElectron.saveConfig(settings);
  }
  localStorage.setItem(STORAGE_KEYS.settings, JSON.stringify(settings));
  return { encrypted: false };
}

export async function loadStoredData(): Promise<{
  memories: MemoryEntry[];
  reminders: ReminderItem[];
  conversations: AgentMessage[];
  plugins: PluginDefinition[];
  protocols: ProtocolRoutine[];
  notes: QuickNote[];
  macros: MacroSkill[];
  auditLog: AuditLogEntry[];
  devTasks: BackgroundCodingTask[];
}> {
  const readJson = <T,>(key: string, fallback: T): T => {
    try {
      const raw = localStorage.getItem(key);
      return raw ? (JSON.parse(raw) as T) : fallback;
    } catch {
      return fallback;
    }
  };
  if (window.jbElectron) {
    const base = await window.jbElectron.loadMemory();
    return {
      ...base,
      plugins: readJson<PluginDefinition[]>(STORAGE_KEYS.plugins, DEFAULT_PLUGINS),
      protocols: readJson<ProtocolRoutine[]>(STORAGE_KEYS.protocols, DEFAULT_PROTOCOLS),
      notes: readJson<QuickNote[]>(STORAGE_KEYS.notes, []),
      macros: readJson<MacroSkill[]>(STORAGE_KEYS.macros, []),
      auditLog: readJson<AuditLogEntry[]>(STORAGE_KEYS.auditLog, []),
      devTasks: readJson<BackgroundCodingTask[]>(STORAGE_KEYS.devTasks, []),
    };
  }
  return {
    memories: readJson<MemoryEntry[]>(STORAGE_KEYS.memories, []),
    reminders: readJson<ReminderItem[]>(STORAGE_KEYS.reminders, []),
    conversations: readJson<AgentMessage[]>(STORAGE_KEYS.conversations, []),
    plugins: readJson<PluginDefinition[]>(STORAGE_KEYS.plugins, DEFAULT_PLUGINS),
    protocols: readJson<ProtocolRoutine[]>(STORAGE_KEYS.protocols, DEFAULT_PROTOCOLS),
    notes: readJson<QuickNote[]>(STORAGE_KEYS.notes, []),
    macros: readJson<MacroSkill[]>(STORAGE_KEYS.macros, []),
    auditLog: readJson<AuditLogEntry[]>(STORAGE_KEYS.auditLog, []),
    devTasks: readJson<BackgroundCodingTask[]>(STORAGE_KEYS.devTasks, []),
  };
}

export function persistMemories(memories: MemoryEntry[]): void {
  if (!window.jbElectron) {
    localStorage.setItem(STORAGE_KEYS.memories, JSON.stringify(memories));
  }
}

export function persistReminders(reminders: ReminderItem[]): void {
  if (window.jbElectron) {
    void window.jbElectron.saveReminders(reminders);
  } else {
    localStorage.setItem(STORAGE_KEYS.reminders, JSON.stringify(reminders));
  }
}

export function persistConversations(messages: AgentMessage[]): void {
  const trimmed = messages.slice(-80).map((m) => ({ ...m, images: undefined }));
  if (window.jbElectron) {
    void window.jbElectron.saveConversations(trimmed);
  } else {
    localStorage.setItem(STORAGE_KEYS.conversations, JSON.stringify(trimmed));
  }
}

export function persistPlugins(plugins: PluginDefinition[]): void {
  localStorage.setItem(STORAGE_KEYS.plugins, JSON.stringify(plugins));
}

export function persistProtocols(protocols: ProtocolRoutine[]): void {
  localStorage.setItem(STORAGE_KEYS.protocols, JSON.stringify(protocols));
}

export function persistNotes(notes: QuickNote[]): void {
  localStorage.setItem(STORAGE_KEYS.notes, JSON.stringify(notes));
}

export function persistMacros(macros: MacroSkill[]): void {
  localStorage.setItem(STORAGE_KEYS.macros, JSON.stringify(macros));
}

export function persistAuditLog(entries: AuditLogEntry[]): void {
  localStorage.setItem(STORAGE_KEYS.auditLog, JSON.stringify(entries.slice(0, 200)));
}

export function persistDevTasks(tasks: BackgroundCodingTask[]): void {
  localStorage.setItem(STORAGE_KEYS.devTasks, JSON.stringify(tasks.slice(0, 40)));
}
