import { useState } from 'react';
import { Trash2, Plus, CheckCircle2, Circle, Power, Play } from 'lucide-react';
import type {
  JBSettings,
  MemoryEntry,
  PluginDefinition,
  ProtocolRoutine,
  ProviderConfig,
  QuickNote,
  ReminderItem,
  ToolDefinition,
} from '../../agent/types';
import { SetupScreen } from './SetupScreen';

export function MemoryPanel({
  memories,
  onAdd,
  onDelete,
}: {
  memories: MemoryEntry[];
  onAdd: (key: string, value: string, category: MemoryEntry['category']) => void;
  onDelete: (id: string) => void;
}) {
  const [key, setKey] = useState('');
  const [value, setValue] = useState('');
  const [category, setCategory] = useState<MemoryEntry['category']>('preference');

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!key.trim() || !value.trim()) return;
    onAdd(key.trim(), value.trim(), category);
    setKey('');
    setValue('');
  };

  return (
    <div className="jb-panel rounded-xl p-6 max-w-4xl mx-auto space-y-6">
      <div>
        <h2 className="text-xl font-semibold text-slate-100">Persistent Memory</h2>
        <p className="text-sm text-slate-400 mt-1">
          JB includes these facts and preferences in every session so replies stay tailored to you.
        </p>
      </div>

      <form onSubmit={submit} className="grid grid-cols-1 md:grid-cols-12 gap-3">
        <input
          value={key}
          onChange={(e) => setKey(e.target.value)}
          placeholder="Label (e.g. default_editor)"
          className="md:col-span-3 px-3.5 py-2 text-sm rounded-lg bg-slate-950/70 border border-slate-700/80 text-slate-100 placeholder-slate-500 focus:outline-none focus:border-cyan-400"
        />
        <input
          value={value}
          onChange={(e) => setValue(e.target.value)}
          placeholder="Value to remember"
          className="md:col-span-5 px-3.5 py-2 text-sm rounded-lg bg-slate-950/70 border border-slate-700/80 text-slate-100 placeholder-slate-500 focus:outline-none focus:border-cyan-400"
        />
        <select
          value={category}
          onChange={(e) => setCategory(e.target.value as MemoryEntry['category'])}
          className="md:col-span-2 px-3 py-2 text-sm rounded-lg bg-slate-950/70 border border-slate-700/80 text-slate-100 focus:outline-none focus:border-cyan-400"
        >
          <option value="profile">Profile</option>
          <option value="preference">Preference</option>
          <option value="fact">Fact</option>
        </select>
        <button
          type="submit"
          className="md:col-span-2 px-4 py-2 text-sm font-semibold rounded-lg bg-cyan-500 text-slate-950 hover:bg-cyan-400 transition-colors flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          Save
        </button>
      </form>

      <div className="divide-y divide-slate-800/80">
        {memories.length === 0 ? (
          <p className="py-8 text-center text-sm text-slate-400">
            No memories stored yet. Add one above or tell JB what to remember in chat.
          </p>
        ) : (
          memories.map((mem) => (
            <div key={mem.id} className="py-3.5 flex items-start justify-between gap-4">
              <div className="min-w-0">
                <p className="text-sm font-medium text-cyan-200">{mem.key}</p>
                <p className="text-base text-slate-200 mt-0.5 break-words">{mem.value}</p>
                <p className="text-xs text-slate-500 mt-1">
                  {mem.category} · Updated {new Date(mem.updatedAt).toLocaleString()}
                </p>
              </div>
              <button
                type="button"
                onClick={() => onDelete(mem.id)}
                aria-label={`Delete memory ${mem.key}`}
                className="p-2 text-slate-500 hover:text-rose-400 transition-colors cursor-pointer"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          ))
        )}
      </div>
    </div>
  );
}

export function RemindersPanel({
  reminders,
  now,
  onAdd,
  onToggle,
  onDelete,
}: {
  reminders: ReminderItem[];
  now: number;
  onAdd: (title: string, kind: ReminderItem['kind'], delaySeconds: number) => void;
  onToggle: (id: string) => void;
  onDelete: (id: string) => void;
}) {
  const [title, setTitle] = useState('');
  const [kind, setKind] = useState<ReminderItem['kind']>('timer');
  const [minutes, setMinutes] = useState('5');

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    const secs = Math.max(5, Math.round(Number(minutes || 5) * 60));
    onAdd(title.trim(), kind, secs);
    setTitle('');
  };

  const formatCountdown = (dueAt: number, done: boolean) => {
    if (done) return 'Completed';
    const diff = Math.round((dueAt - now) / 1000);
    if (diff <= 0) return 'Due now';
    const m = Math.floor(diff / 60);
    const s = diff % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  return (
    <div className="jb-panel rounded-xl p-6 max-w-4xl mx-auto space-y-6">
      <div>
        <h2 className="text-xl font-semibold text-slate-100">Reminders, Timers & Alarms</h2>
        <p className="text-sm text-slate-400 mt-1">
          Proactive alerts fire a chime and spoken announcement when the countdown completes.
        </p>
      </div>

      <form onSubmit={submit} className="grid grid-cols-1 md:grid-cols-12 gap-3">
        <input
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Reminder or timer title"
          className="md:col-span-6 px-3.5 py-2 text-sm rounded-lg bg-slate-950/70 border border-slate-700/80 text-slate-100 placeholder-slate-500 focus:outline-none focus:border-cyan-400"
        />
        <select
          value={kind}
          onChange={(e) => setKind(e.target.value as ReminderItem['kind'])}
          className="md:col-span-2 px-3 py-2 text-sm rounded-lg bg-slate-950/70 border border-slate-700/80 text-slate-100 focus:outline-none focus:border-cyan-400"
        >
          <option value="timer">Timer</option>
          <option value="reminder">Reminder</option>
          <option value="alarm">Alarm</option>
        </select>
        <input
          type="number"
          min="0.1"
          step="0.5"
          value={minutes}
          onChange={(e) => setMinutes(e.target.value)}
          placeholder="Minutes"
          className="md:col-span-2 px-3 py-2 text-sm font-mono rounded-lg bg-slate-950/70 border border-slate-700/80 text-slate-100 focus:outline-none focus:border-cyan-400"
        />
        <button
          type="submit"
          className="md:col-span-2 px-4 py-2 text-sm font-semibold rounded-lg bg-cyan-500 text-slate-950 hover:bg-cyan-400 transition-colors flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          Schedule
        </button>
      </form>

      <div className="divide-y divide-slate-800/80">
        {reminders.length === 0 ? (
          <p className="py-8 text-center text-sm text-slate-400">
            No active reminders or timers. Schedule one above or ask JB in chat.
          </p>
        ) : (
          reminders.map((item) => {
            const overdue = !item.completed && item.dueAt <= now;
            return (
              <div key={item.id} className="py-3.5 flex items-center justify-between gap-4">
                <button
                  type="button"
                  onClick={() => onToggle(item.id)}
                  className="flex items-center gap-3 text-left min-w-0 cursor-pointer"
                >
                  {item.completed ? (
                    <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />
                  ) : (
                    <Circle className={`w-5 h-5 shrink-0 ${overdue ? 'text-amber-400' : 'text-cyan-400'}`} />
                  )}
                  <div className="min-w-0">
                    <p className={`text-base font-medium truncate ${item.completed ? 'text-slate-500 line-through' : 'text-slate-100'}`}>
                      {item.title}
                    </p>
                    <p className="text-xs text-slate-400">
                      {item.kind} · {new Date(item.dueAt).toLocaleTimeString()}
                    </p>
                  </div>
                </button>
                <div className="flex items-center gap-3 shrink-0">
                  <span className={`font-mono jb-tabular text-sm ${overdue ? 'text-amber-300' : 'text-cyan-300'}`}>
                    {formatCountdown(item.dueAt, item.completed)}
                  </span>
                  <button
                    type="button"
                    onClick={() => onDelete(item.id)}
                    aria-label={`Delete ${item.title}`}
                    className="p-2 text-slate-500 hover:text-rose-400 transition-colors cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}

export function ToolsPanel({ tools, isElectron }: { tools: ToolDefinition[]; isElectron: boolean }) {
  const [filter, setFilter] = useState<string>('all');
  const categories = ['all', 'screen', 'input', 'apps', 'shell', 'files', 'web', 'system', 'memory', 'schedule', 'plugin'];
  const visible = filter === 'all' ? tools : tools.filter((t) => t.category === filter);

  return (
    <div className="jb-panel rounded-xl p-6 max-w-5xl mx-auto space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="text-xl font-semibold text-slate-100">Agent Tool Registry</h2>
          <p className="text-sm text-slate-400 mt-1">
            {tools.length} registered tools · Runtime: {isElectron ? 'Electron Desktop (Full Native)' : 'Web Preview (Browser tools live; desktop tools ready for Electron)'}
          </p>
        </div>
      </div>

      <div className="flex flex-wrap gap-1.5">
        {categories.map((cat) => (
          <button
            key={cat}
            type="button"
            onClick={() => setFilter(cat)}
            className={`px-3 py-1.5 text-xs font-medium rounded-lg capitalize border transition-colors whitespace-nowrap cursor-pointer ${
              filter === cat
                ? 'bg-cyan-500/20 text-cyan-100 border-cyan-400/50'
                : 'bg-slate-900/50 text-slate-400 border-slate-800 hover:text-slate-100'
            }`}
          >
            {cat}
          </button>
        ))}
      </div>

      <div className="divide-y divide-slate-800/70">
        {visible.map((tool) => (
          <div key={tool.name} className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div className="min-w-0">
              <p className="text-sm font-mono text-cyan-200">{tool.name}</p>
              <p className="text-sm text-slate-300 mt-0.5">{tool.description}</p>
            </div>
            <div className="text-xs text-slate-400 whitespace-nowrap shrink-0 flex items-center gap-2">
              <span className="capitalize">{tool.category}</span>
              <span aria-hidden="true">·</span>
              <span
                className={
                  tool.riskLevel === 'dangerous'
                    ? 'text-rose-300'
                    : tool.riskLevel === 'confirm'
                      ? 'text-amber-300'
                      : 'text-emerald-300'
                }
              >
                {tool.riskLevel}
              </span>
              <span aria-hidden="true">·</span>
              <span>{tool.desktopOnly ? 'Desktop' : 'Web + Desktop'}</span>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export function PluginsPanel({
  plugins,
  onToggle,
  onAdd,
  onDelete,
}: {
  plugins: PluginDefinition[];
  onToggle: (id: string) => void;
  onAdd: (plugin: PluginDefinition) => void;
  onDelete: (id: string) => void;
}) {
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [endpointUrl, setEndpointUrl] = useState('');

  const addPlugin = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !description.trim()) return;
    const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '');
    onAdd({
      id: `plugin_${slug || Date.now()}`,
      name: name.trim(),
      description: description.trim(),
      version: '1.0.0',
      enabled: true,
      endpointUrl: endpointUrl.trim() || undefined,
      method: 'POST',
      riskLevel: 'confirm',
      parameters: {
        type: 'object',
        properties: {
          input: { type: 'string', description: 'Payload sent to this plugin.' },
        },
      },
    });
    setName('');
    setDescription('');
    setEndpointUrl('');
  };

  return (
    <div className="jb-panel rounded-xl p-6 max-w-4xl mx-auto space-y-6">
      <div>
        <h2 className="text-xl font-semibold text-slate-100">Plugin System</h2>
        <p className="text-sm text-slate-400 mt-1">
          Enable or register custom HTTP webhook tools so JB can extend its capabilities without editing core code.
        </p>
      </div>

      <form onSubmit={addPlugin} className="grid grid-cols-1 md:grid-cols-12 gap-3">
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Plugin name"
          className="md:col-span-3 px-3.5 py-2 text-sm rounded-lg bg-slate-950/70 border border-slate-700/80 text-slate-100 placeholder-slate-500 focus:outline-none focus:border-cyan-400"
        />
        <input
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder="What this tool does"
          className="md:col-span-4 px-3.5 py-2 text-sm rounded-lg bg-slate-950/70 border border-slate-700/80 text-slate-100 placeholder-slate-500 focus:outline-none focus:border-cyan-400"
        />
        <input
          value={endpointUrl}
          onChange={(e) => setEndpointUrl(e.target.value)}
          placeholder="Webhook URL (optional)"
          className="md:col-span-3 px-3.5 py-2 text-sm font-mono rounded-lg bg-slate-950/70 border border-slate-700/80 text-slate-100 placeholder-slate-500 focus:outline-none focus:border-cyan-400"
        />
        <button
          type="submit"
          className="md:col-span-2 px-4 py-2 text-sm font-semibold rounded-lg bg-cyan-500 text-slate-950 hover:bg-cyan-400 transition-colors cursor-pointer"
        >
          Add Plugin
        </button>
      </form>

      <div className="divide-y divide-slate-800/80">
        {plugins.map((pl) => (
          <div key={pl.id} className="py-3.5 flex items-center justify-between gap-4">
            <div className="min-w-0">
              <p className="text-base font-medium text-slate-100">
                {pl.name} <span className="text-xs text-slate-500 ml-1">v{pl.version}</span>
              </p>
              <p className="text-sm text-slate-400 mt-0.5">{pl.description}</p>
              {pl.endpointUrl && (
                <p className="text-xs font-mono text-cyan-300/80 mt-0.5 truncate">{pl.endpointUrl}</p>
              )}
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => onToggle(pl.id)}
                className={`px-3 py-1.5 text-xs font-medium rounded-lg border flex items-center gap-1.5 cursor-pointer ${
                  pl.enabled
                    ? 'bg-cyan-500/20 text-cyan-100 border-cyan-400/50'
                    : 'bg-slate-900/60 text-slate-400 border-slate-700'
                }`}
              >
                <Power className="w-3.5 h-3.5" />
                {pl.enabled ? 'Enabled' : 'Disabled'}
              </button>
              <button
                type="button"
                onClick={() => onDelete(pl.id)}
                aria-label={`Remove ${pl.name}`}
                className="p-2 text-slate-500 hover:text-rose-400 cursor-pointer"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export function SettingsPanel({
  settings,
  voices,
  onUpdateSettings,
  onSaveProvider,
  inElectron = false,
  onWindowPreset,
  onToggleMini,
  onMinimizeWindow,
  onHideToTray,
  onQuitApp,
}: {
  settings: JBSettings;
  voices: SpeechSynthesisVoice[];
  onUpdateSettings: (patch: Partial<JBSettings>) => void;
  onSaveProvider: (provider: ProviderConfig, userName: string, weatherCity: string) => Promise<void>;
  inElectron?: boolean;
  onWindowPreset?: (preset: 'compact' | 'standard' | 'large' | 'maximized') => void;
  onToggleMini?: () => void;
  onMinimizeWindow?: () => void;
  onHideToTray?: () => void;
  onQuitApp?: () => void;
}) {
  const uiScalePct = Math.round((settings.uiScale ?? 1) * 100);
  const opacityPct = Math.round((settings.windowOpacity ?? 1) * 100);
  const currentPreset = settings.windowPreset ?? 'standard';

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div className="jb-panel rounded-xl p-6 space-y-5">
        <h2 className="text-xl font-semibold text-slate-100">AI Provider Connection</h2>
        <SetupScreen
          mode="settings"
          initialProvider={settings.provider}
          initialUserName={settings.userName}
          initialWeatherCity={settings.weatherCity}
          onSave={onSaveProvider}
        />
      </div>

      <div className="jb-panel rounded-xl p-6 space-y-5">
        <div>
          <h2 className="text-xl font-semibold text-slate-100">Window & Display Size</h2>
          <p className="text-xs text-slate-400 mt-1">
            Use the top-right – / □ / ✕ buttons on every screen or drag any edge/corner to resize freely. Hover □ on Windows 11 for Snap Layouts.
          </p>
        </div>

        <div className="space-y-2">
          <span className="block text-xs font-medium text-slate-400">Window size preset</span>
          <div className="flex flex-wrap gap-2">
            {(
              [
                ['compact', 'Compact'],
                ['standard', 'Standard'],
                ['large', 'Large'],
                ['maximized', 'Maximize'],
              ] as const
            ).map(([preset, label]) => (
              <button
                key={preset}
                type="button"
                onClick={() => onWindowPreset?.(preset)}
                className={`px-3.5 py-2 text-xs font-medium rounded-lg border cursor-pointer whitespace-nowrap ${
                  currentPreset === preset
                    ? 'bg-cyan-500/20 text-cyan-100 border-cyan-400/50'
                    : 'bg-slate-950/60 text-slate-300 border-slate-700 hover:border-cyan-400/35'
                }`}
              >
                {label}
              </button>
            ))}
            {onToggleMini && (
              <button
                type="button"
                onClick={onToggleMini}
                className="px-3.5 py-2 text-xs font-medium rounded-lg border border-cyan-400/35 bg-slate-950/60 text-cyan-200 hover:bg-cyan-500/15 cursor-pointer whitespace-nowrap"
              >
                Mini Orb
              </button>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          <label className="block">
            <span className="block text-xs font-medium text-slate-400 mb-1.5">
              Interface scale ({uiScalePct}%)
            </span>
            <input
              type="range"
              min="80"
              max="125"
              step="5"
              value={uiScalePct}
              onChange={(e) => onUpdateSettings({ uiScale: Number(e.target.value) / 100 })}
              className="w-full accent-cyan-400"
            />
          </label>

          <label className="block">
            <span className="block text-xs font-medium text-slate-400 mb-1.5">
              Window opacity ({opacityPct}%{inElectron ? '' : ' · desktop app'})
            </span>
            <input
              type="range"
              min="65"
              max="100"
              step="5"
              disabled={!inElectron}
              value={opacityPct}
              onChange={(e) => onUpdateSettings({ windowOpacity: Number(e.target.value) / 100 })}
              className="w-full accent-cyan-400 disabled:opacity-40"
            />
          </label>
        </div>

        {inElectron && (
          <div className="flex flex-wrap gap-2 pt-1">
            <button
              type="button"
              onClick={() => onMinimizeWindow?.()}
              className="px-3.5 py-2 text-xs font-medium rounded-lg border border-slate-700 bg-slate-950/60 text-slate-200 hover:border-cyan-400/35 cursor-pointer"
            >
              Minimize to taskbar
            </button>
            <button
              type="button"
              onClick={() => onHideToTray?.()}
              className="px-3.5 py-2 text-xs font-medium rounded-lg border border-slate-700 bg-slate-950/60 text-slate-200 hover:border-cyan-400/35 cursor-pointer"
            >
              Hide to system tray
            </button>
            <button
              type="button"
              onClick={() => onQuitApp?.()}
              className="px-3.5 py-2 text-xs font-medium rounded-lg border border-rose-500/40 bg-rose-950/30 text-rose-200 hover:bg-rose-900/40 cursor-pointer"
            >
              Quit JB completely
            </button>
          </div>
        )}

        <label className="flex items-center gap-3 pt-1 text-sm text-slate-200 cursor-pointer">
          <input
            type="checkbox"
            checked={settings.floatingButtonEnabled !== false}
            onChange={(e) => onUpdateSettings({ floatingButtonEnabled: e.target.checked })}
            className="w-4 h-4 accent-cyan-400"
          />
          Show floating quick-action button (direct talk & live reply text)
        </label>
      </div>

      <div className="jb-panel rounded-xl p-6 space-y-5">
        <h2 className="text-xl font-semibold text-slate-100">Safety, Voice & Desktop Behavior</h2>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          <div>
            <span className="block text-xs font-medium text-slate-400 mb-2">Execution safety mode</span>
            <div className="flex flex-wrap gap-1.5">
              {(
                [
                  ['ask_every', 'Ask every action'],
                  ['smart_confirm', 'Smart confirm'],
                  ['autonomous', 'Autonomous mode'],
                ] as const
              ).map(([value, label]) => (
                <button
                  key={value}
                  type="button"
                  onClick={() => onUpdateSettings({ safetyMode: value })}
                  className={`px-3 py-2 text-xs font-medium rounded-lg border cursor-pointer whitespace-nowrap ${
                    settings.safetyMode === value
                      ? 'bg-cyan-500/20 text-cyan-100 border-cyan-400/50'
                      : 'bg-slate-950/60 text-slate-300 border-slate-700 hover:border-cyan-400/35'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          <label className="block">
            <span className="block text-xs font-medium text-slate-400 mb-2">Text-to-speech voice</span>
            <select
              value={settings.voiceName}
              onChange={(e) => onUpdateSettings({ voiceName: e.target.value })}
              className="w-full px-3.5 py-2 text-sm rounded-lg bg-slate-950/70 border border-slate-700/80 text-slate-100 focus:outline-none focus:border-cyan-400"
            >
              <option value="">System default</option>
              {voices.map((v) => (
                <option key={v.name} value={v.name}>
                  {v.name} ({v.lang})
                </option>
              ))}
            </select>
          </label>

          <label className="block">
            <span className="block text-xs font-medium text-slate-400 mb-1.5">
              Voice speed ({settings.voiceRate.toFixed(2)}x)
            </span>
            <input
              type="range"
              min="0.7"
              max="1.4"
              step="0.05"
              value={settings.voiceRate}
              onChange={(e) => onUpdateSettings({ voiceRate: Number(e.target.value) })}
              className="w-full accent-cyan-400"
            />
          </label>

          <label className="block">
            <span className="block text-xs font-medium text-slate-400 mb-1.5">
              Max agent loop steps ({settings.maxAgentSteps})
            </span>
            <input
              type="range"
              min="2"
              max="16"
              step="1"
              value={settings.maxAgentSteps}
              onChange={(e) => onUpdateSettings({ maxAgentSteps: Number(e.target.value) })}
              className="w-full accent-cyan-400"
            />
          </label>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 text-sm text-slate-200">
          <label className="flex items-center gap-3 cursor-pointer">
            <input
              type="checkbox"
              checked={settings.autoSpeak}
              onChange={(e) => onUpdateSettings({ autoSpeak: e.target.checked })}
              className="w-4 h-4 accent-cyan-400"
            />
            Speak JB replies aloud
          </label>
          <label className="flex items-center gap-3 cursor-pointer">
            <input
              type="checkbox"
              checked={settings.wakeWordEnabled}
              onChange={(e) => onUpdateSettings({ wakeWordEnabled: e.target.checked })}
              className="w-4 h-4 accent-cyan-400"
            />
            Listen for wake phrase ("Hey JB")
          </label>
          <label className="flex items-center gap-3 cursor-pointer">
            <input
              type="checkbox"
              checked={settings.soundEnabled}
              onChange={(e) => onUpdateSettings({ soundEnabled: e.target.checked })}
              className="w-4 h-4 accent-cyan-400"
            />
            Play subtle interface sound effects
          </label>
          <label className="flex items-center gap-3 cursor-pointer">
            <input
              type="checkbox"
              checked={settings.alwaysOnTop}
              onChange={(e) => onUpdateSettings({ alwaysOnTop: e.target.checked })}
              className="w-4 h-4 accent-cyan-400"
            />
            Keep window always on top (Electron)
          </label>
          <label className="flex items-center gap-3 cursor-pointer">
            <input
              type="checkbox"
              checked={settings.startOnBoot}
              onChange={(e) => onUpdateSettings({ startOnBoot: e.target.checked })}
              className="w-4 h-4 accent-cyan-400"
            />
            Start JB on Windows boot (Electron)
          </label>
        </div>

        <div className="pt-2 text-xs text-slate-400">
          Emergency stop hotkey: <span className="font-mono text-rose-300">{settings.emergencyHotkey}</span>
          <span className="mx-2" aria-hidden="true">·</span>
          Summon hotkey: <span className="font-mono text-cyan-300">{settings.summonHotkey}</span>
          <span className="mx-2" aria-hidden="true">·</span>
          Command palette: <span className="font-mono text-cyan-300">Ctrl+K</span>
        </div>
      </div>
    </div>
  );
}

export function ProtocolsPanel({
  protocols,
  onRun,
  onAdd,
  onDelete,
}: {
  protocols: ProtocolRoutine[];
  onRun: (protocol: ProtocolRoutine) => void;
  onAdd: (protocol: ProtocolRoutine) => void;
  onDelete: (id: string) => void;
}) {
  const [name, setName] = useState('');
  const [triggerPhrase, setTriggerPhrase] = useState('');
  const [description, setDescription] = useState('');
  const [prompt, setPrompt] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !prompt.trim()) return;
    onAdd({
      id: `proto_${Date.now()}`,
      name: name.trim(),
      triggerPhrase: (triggerPhrase.trim() || name.trim()).toLowerCase(),
      description: description.trim() || 'Custom multi-step routine',
      prompt: prompt.trim(),
    });
    setName('');
    setTriggerPhrase('');
    setDescription('');
    setPrompt('');
  };

  return (
    <div className="jb-panel rounded-xl p-6 max-w-4xl mx-auto space-y-6">
      <div>
        <h2 className="text-xl font-semibold text-slate-100">Protocols & Routines</h2>
        <p className="text-sm text-slate-400 mt-1">
          One-click or voice-triggered multi-step macros. Say a trigger phrase in chat or launch it from Ctrl+K.
        </p>
      </div>

      <div className="divide-y divide-slate-800/80">
        {protocols.map((proto) => (
          <div key={proto.id} className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="min-w-0">
              <p className="text-base font-semibold text-cyan-100">
                {proto.name}
                <span className="ml-2 text-xs font-mono font-normal text-slate-400">
                  “{proto.triggerPhrase}”
                </span>
              </p>
              <p className="text-sm text-slate-300 mt-0.5">{proto.description}</p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => onRun(proto)}
                className="px-3.5 py-1.5 text-xs font-semibold rounded-lg bg-cyan-500 text-slate-950 hover:bg-cyan-400 transition-colors flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
              >
                <Play className="w-3.5 h-3.5" />
                Run
              </button>
              {!proto.builtIn && (
                <button
                  type="button"
                  onClick={() => onDelete(proto.id)}
                  aria-label={`Delete protocol ${proto.name}`}
                  className="p-2 text-slate-500 hover:text-rose-400 cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              )}
            </div>
          </div>
        ))}
      </div>

      <form onSubmit={handleSubmit} className="pt-4 border-t border-slate-800/80 space-y-3">
        <h3 className="text-sm font-semibold text-slate-200">Create custom protocol</h3>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Protocol name (e.g. Coding Setup)"
            className="px-3.5 py-2 text-sm rounded-lg bg-slate-950/70 border border-slate-700/80 text-slate-100 placeholder-slate-500 focus:outline-none focus:border-cyan-400"
          />
          <input
            value={triggerPhrase}
            onChange={(e) => setTriggerPhrase(e.target.value)}
            placeholder='Trigger phrase (e.g. "code mode")'
            className="px-3.5 py-2 text-sm rounded-lg bg-slate-950/70 border border-slate-700/80 text-slate-100 placeholder-slate-500 focus:outline-none focus:border-cyan-400"
          />
          <input
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Short summary"
            className="px-3.5 py-2 text-sm rounded-lg bg-slate-950/70 border border-slate-700/80 text-slate-100 placeholder-slate-500 focus:outline-none focus:border-cyan-400"
          />
        </div>
        <div className="flex flex-col sm:flex-row gap-3">
          <input
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            placeholder="Exact instruction for JB to execute when triggered..."
            className="flex-1 px-3.5 py-2 text-sm rounded-lg bg-slate-950/70 border border-slate-700/80 text-slate-100 placeholder-slate-500 focus:outline-none focus:border-cyan-400"
          />
          <button
            type="submit"
            className="px-4 py-2 text-sm font-semibold rounded-lg bg-cyan-500 text-slate-950 hover:bg-cyan-400 transition-colors flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            Add Protocol
          </button>
        </div>
      </form>
    </div>
  );
}

export function QuickNotesPanel({
  notes,
  onAdd,
  onDelete,
}: {
  notes: QuickNote[];
  onAdd: (title: string, content: string) => void;
  onDelete: (id: string) => void;
}) {
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !content.trim()) return;
    onAdd(title.trim(), content.trim());
    setTitle('');
    setContent('');
  };

  return (
    <div className="jb-panel rounded-xl p-6 max-w-4xl mx-auto space-y-5 mt-5">
      <div>
        <h2 className="text-xl font-semibold text-slate-100">Quick Notes</h2>
        <p className="text-sm text-slate-400 mt-1">
          Fast scratchpad accessible directly or by voice (“take a note…”).
        </p>
      </div>

      <form onSubmit={submit} className="grid grid-cols-1 md:grid-cols-12 gap-3">
        <input
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Note title"
          className="md:col-span-3 px-3.5 py-2 text-sm rounded-lg bg-slate-950/70 border border-slate-700/80 text-slate-100 placeholder-slate-500 focus:outline-none focus:border-cyan-400"
        />
        <input
          value={content}
          onChange={(e) => setContent(e.target.value)}
          placeholder="Write a quick note..."
          className="md:col-span-7 px-3.5 py-2 text-sm rounded-lg bg-slate-950/70 border border-slate-700/80 text-slate-100 placeholder-slate-500 focus:outline-none focus:border-cyan-400"
        />
        <button
          type="submit"
          className="md:col-span-2 px-4 py-2 text-sm font-semibold rounded-lg bg-cyan-500 text-slate-950 hover:bg-cyan-400 transition-colors cursor-pointer"
        >
          Save Note
        </button>
      </form>

      <div className="divide-y divide-slate-800/80">
        {notes.length === 0 ? (
          <p className="py-6 text-center text-sm text-slate-400">No quick notes yet.</p>
        ) : (
          notes.map((n) => (
            <div key={n.id} className="py-3 flex items-start justify-between gap-4">
              <div className="min-w-0">
                <p className="text-sm font-medium text-cyan-200">{n.title}</p>
                <p className="text-sm text-slate-200 mt-0.5 whitespace-pre-wrap break-words">{n.content}</p>
                <p className="text-xs text-slate-500 mt-1">{new Date(n.createdAt).toLocaleString()}</p>
              </div>
              <button
                type="button"
                onClick={() => onDelete(n.id)}
                aria-label={`Delete note ${n.title}`}
                className="p-2 text-slate-500 hover:text-rose-400 cursor-pointer"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
