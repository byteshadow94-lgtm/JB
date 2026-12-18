import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Camera,
  CloudSun,
  ExternalLink,
  Maximize2,
  Mic,
  MicOff,
  Minimize2,
  OctagonX,
  Send,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { runAgentLoop } from '../agent/agentLoop';
import { loadPluginsIntoRegistry } from '../agent/pluginLoader';
import { ToolRegistry } from '../agent/toolRegistry';
import type {
  ActionLogEntry,
  AgentMessage,
  AgentTaskStep,
  AuditLogEntry,
  BackgroundCodingTask,
  DevProjectConfig,
  GeneratedProjectFile,
  JBSettings,
  MacroSkill,
  MemoryEntry,
  OrbState,
  PendingConfirmation,
  PluginDefinition,
  ProtocolRoutine,
  ProviderConfig,
  QuickNote,
  ReminderItem,
  SystemStats,
  WeatherInfo,
} from '../agent/types';
import { ALL_CORE_TOOLS } from '../tools';
import { ArcReactorOrb } from './components/ArcReactorOrb';
import { BootSequence } from './components/BootSequence';
import { CommandPalette, type PaletteCommand } from './components/CommandPalette';
import { DevStudioPanel } from './components/DevStudioPanel';
import { FloatingAssistantButton } from './components/FloatingAssistantButton';
import {
  MemoryPanel,
  PluginsPanel,
  ProtocolsPanel,
  QuickNotesPanel,
  RemindersPanel,
  SettingsPanel,
  ToolsPanel,
} from './components/HudPanels';
import { MacroPanel } from './components/MacroPanel';
import { JarvisScreenAura } from './components/JarvisScreenAura';
import { SafetyModal } from './components/SafetyModal';
import { SecOpsPanel } from './components/SecOpsPanel';
import { SetupScreen } from './components/SetupScreen';
import { WindowControls } from './components/WindowControls';
import { annotateScreenshotWithMarks } from './somAnnotator';
import { soundFx } from './soundFx';
import {
  DEFAULT_SETTINGS,
  isElectronRuntime,
  loadSettings,
  loadStoredData,
  persistAuditLog,
  persistConversations,
  persistDevTasks,
  persistMacros,
  persistMemories,
  persistNotes,
  persistPlugins,
  persistProtocols,
  persistReminders,
  saveSettings,
} from './storage';
import {
  MicrophoneMeter,
  WhisperRecorder,
  cancelSpeech,
  getSpeechRecognitionCtor,
  listSystemVoices,
  speakText,
} from './voice';

type NavTab = 'console' | 'dev' | 'secops' | 'protocols' | 'tools' | 'memory' | 'reminders' | 'plugins' | 'settings';

const ORB_STATE_LABELS: Record<OrbState, string> = {
  booting: 'Initializing',
  idle: 'Ready',
  listening: 'Listening',
  thinking: 'Thinking',
  acting: 'Executing tool',
  speaking: 'Speaking',
  confirming: 'Awaiting approval',
  stopped: 'Stopped',
  error: 'Attention needed',
};

export default function JBApp() {
  const inElectron = isElectronRuntime();
  const hasNativeControls = Boolean(inElectron && window.jbElectron?.hasNativeWindowControls);
  const [hydrated, setHydrated] = useState(false);
  const [settings, setSettings] = useState<JBSettings>(DEFAULT_SETTINGS);
  const [showBoot, setShowBoot] = useState(false);
  const [activeTab, setActiveTab] = useState<NavTab>('console');
  const [miniMode, setMiniMode] = useState(false);

  const [messages, setMessages] = useState<AgentMessage[]>([]);
  const [actionLog, setActionLog] = useState<ActionLogEntry[]>([]);
  const [steps, setSteps] = useState<AgentTaskStep[]>([]);
  const [memories, setMemories] = useState<MemoryEntry[]>([]);
  const [reminders, setReminders] = useState<ReminderItem[]>([]);
  const [plugins, setPlugins] = useState<PluginDefinition[]>([]);
  const [protocols, setProtocols] = useState<ProtocolRoutine[]>([]);
  const [notes, setNotes] = useState<QuickNote[]>([]);
  const [macros, setMacros] = useState<MacroSkill[]>([]);
  const [auditLog, setAuditLog] = useState<AuditLogEntry[]>([]);
  const [devTasks, setDevTasks] = useState<BackgroundCodingTask[]>([]);
  const [externalDevProject, setExternalDevProject] = useState<{
    config: DevProjectConfig;
    files: GeneratedProjectFile[];
  } | null>(null);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [latestScreenshot, setLatestScreenshot] = useState<{
    base64: string;
    mimeType: string;
    somCount?: number;
  } | null>(null);

  const [orbState, setOrbState] = useState<OrbState>('idle');
  const [statusCaption, setStatusCaption] = useState('JB is standing by.');
  const [inputText, setInputText] = useState('');
  const [isRunning, setIsRunning] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const [audioLevel, setAudioLevel] = useState(0);
  const [activeSpeechText, setActiveSpeechText] = useState('');
  const [lastReplyText, setLastReplyText] = useState('');
  const [miniTranscriptOpen, setMiniTranscriptOpen] = useState(false);
  const [pendingConfirm, setPendingConfirm] = useState<PendingConfirmation | null>(null);
  const [alertBanner, setAlertBanner] = useState<string | null>(null);

  const [now, setNow] = useState(() => Date.now());
  const [stats, setStats] = useState<SystemStats | null>(null);
  const [weather, setWeather] = useState<WeatherInfo | null>(null);
  const [weatherError, setWeatherError] = useState<string | null>(null);
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]);

  const abortRef = useRef<AbortController | null>(null);
  const approvalResolverRef = useRef<((approved: boolean) => void) | null>(null);
  const recognitionRef = useRef<any>(null);
  const whisperRef = useRef<WhisperRecorder | null>(null);
  const meterRef = useRef<MicrophoneMeter | null>(null);
  const meterRafRef = useRef<number>(0);
  const firedRemindersRef = useRef<Set<string>>(new Set());
  const highLoadWarnedAtRef = useRef<number>(0);
  const chatEndRef = useRef<HTMLDivElement | null>(null);
  const pendingVoiceTranscriptRef = useRef<string>('');
  const nativeDictatingRef = useRef<boolean>(false);
  const isListeningRef = useRef<boolean>(false);
  const handleSendRef = useRef<((text?: string) => Promise<void>) | null>(null);
  const toggleListeningRef = useRef<(() => Promise<void>) | null>(null);
  const stopSpeakingRef = useRef<(() => void) | null>(null);
  const emergencyStopRef = useRef<(() => void) | null>(null);
  const handleScreenshotRef = useRef<(() => Promise<void>) | null>(null);

  const registry = useMemo(() => {
    const reg = new ToolRegistry();
    reg.registerMany(ALL_CORE_TOOLS);
    loadPluginsIntoRegistry(reg, plugins);
    return reg;
  }, [plugins]);

  // Wire global hooks for memory, reminders, and Electron native tools
  useEffect(() => {
    globalThis.__jbDesktopAdapter = inElectron && window.jbElectron
      ? {
          invoke: (toolName, args) => window.jbElectron!.executeTool(toolName, args),
        }
      : undefined;

    globalThis.__jbMemoryHook = {
      remember: (key, value, category) => {
        setMemories((prev) => {
          const existing = prev.find((m) => m.key.toLowerCase() === key.toLowerCase());
          const next = existing
            ? prev.map((m) => (m.id === existing.id ? { ...m, value, category, updatedAt: Date.now() } : m))
            : [
                {
                  id: `mem_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
                  key,
                  value,
                  category,
                  updatedAt: Date.now(),
                },
                ...prev,
              ];
          persistMemories(next);
          if (window.jbElectron) {
            void window.jbElectron.saveMemory({ key, value, category });
          }
          return next;
        });
      },
      list: () => memories.map((m) => ({ key: m.key, value: m.value, category: m.category })),
    };

    globalThis.__jbReminderHook = {
      add: (title, kind, dueAt) => {
        setReminders((prev) => {
          const next: ReminderItem[] = [
            {
              id: `rem_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
              title,
              kind,
              dueAt,
              createdAt: Date.now(),
              completed: false,
            },
            ...prev,
          ];
          persistReminders(next);
          return next;
        });
      },
      list: () => reminders,
    };

    globalThis.__jbNotesHook = {
      add: (title, content) => {
        setNotes((prev) => {
          const next: QuickNote[] = [
            {
              id: `note_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
              title,
              content,
              createdAt: Date.now(),
            },
            ...prev,
          ];
          persistNotes(next);
          return next;
        });
      },
      list: () => notes,
    };

    globalThis.__jbMacroHook = {
      list: () => macros,
      run: async (nameOrId) => {
        const needle = nameOrId.toLowerCase();
        const skill = macros.find((m) => m.id === nameOrId || m.name.toLowerCase() === needle);
        if (!skill) {
          return { ok: false, summary: `No saved macro matched "${nameOrId}".` };
        }
        let executed = 0;
        for (const step of skill.steps) {
          if (step.delayMs > 0) {
            await new Promise((r) => setTimeout(r, Math.min(step.delayMs, 5000)));
          }
          if (step.type === 'wait') {
            executed += 1;
            continue;
          }
          const toolName = step.type === 'ui_click' ? 'ui_click_element' : step.type;
          const res = await registry.execute(toolName, step.args, {
            signal: abortRef.current?.signal ?? new AbortController().signal,
            platform: inElectron ? 'electron' : 'web',
          });
          const entry: ActionLogEntry = {
            id: `mac_${Date.now()}_${executed}`,
            timestamp: Date.now(),
            toolName,
            args: step.args,
            risk: 'confirm',
            status: res.ok ? 'success' : 'error',
            summary: `[Macro: ${skill.name}] ${res.summary}`,
          };
          setActionLog((prev) => [entry, ...prev].slice(0, 60));
          if (!res.ok) {
            return { ok: false, summary: `Macro "${skill.name}" stopped at step ${executed + 1}: ${res.summary}`, stepsExecuted: executed };
          }
          executed += 1;
        }
        return { ok: true, summary: `Replayed macro "${skill.name}" (${executed} step(s)).`, stepsExecuted: executed };
      },
    };

    globalThis.__jbDevHook = {
      loadProject: (config, files) => {
        setExternalDevProject({ config, files });
        setActiveTab('dev');
      },
      logAudit: (entry) => {
        setAuditLog((prev) => {
          const next: AuditLogEntry[] = [
            {
              ...entry,
              id: `aud_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
              timestamp: Date.now(),
            },
            ...prev,
          ].slice(0, 200);
          persistAuditLog(next);
          return next;
        });
      },
    };
  }, [inElectron, macros, memories, notes, registry, reminders]);

  // Hydrate settings & persisted records on mount
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const [loadedSettings, stored] = await Promise.all([loadSettings(), loadStoredData()]);
        if (cancelled) return;
        if (loadedSettings) {
          setSettings(loadedSettings);
          if (typeof loadedSettings.windowOpacity === 'number') {
            void window.jbElectron?.setWindowOpacity?.(loadedSettings.windowOpacity);
          }
          if (typeof loadedSettings.uiScale === 'number') {
            if (window.jbElectron?.setWindowZoom) {
              void window.jbElectron.setWindowZoom(loadedSettings.uiScale);
            }
          }
          if (loadedSettings.setupCompleted) {
            setShowBoot(true);
          }
        }
        setMemories(stored.memories);
        setReminders(stored.reminders);
        setMessages(stored.conversations);
        setPlugins(stored.plugins);
        setProtocols(stored.protocols);
        setNotes(stored.notes);
        setMacros(stored.macros);
        setAuditLog(stored.auditLog);
        setDevTasks(stored.devTasks);
      } catch (err) {
        console.error('JB hydration failed:', err);
      } finally {
        if (!cancelled) setHydrated(true);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  // Sync UI scale (web uses data-ui-scale CSS zoom; Electron uses native zoomFactor)
  useEffect(() => {
    const pct = Math.max(80, Math.min(125, Math.round((settings.uiScale ?? 1) * 100 / 5) * 5));
    if (inElectron && window.jbElectron?.setWindowZoom) {
      delete document.documentElement.dataset.uiScale;
      void window.jbElectron.setWindowZoom(pct / 100);
    } else {
      document.documentElement.dataset.uiScale = String(pct);
    }
  }, [inElectron, settings.uiScale]);

  // Load TTS system voices
  useEffect(() => {
    const sync = () => setVoices(listSystemVoices());
    sync();
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.onvoiceschanged = sync;
    }
  }, []);

  // Clock + proactive reminder checker
  useEffect(() => {
    const timer = setInterval(() => {
      const tick = Date.now();
      setNow(tick);
      setReminders((prev) => {
        for (const item of prev) {
          if (!item.completed && item.dueAt <= tick && !firedRemindersRef.current.has(item.id)) {
            firedRemindersRef.current.add(item.id);
            soundFx.reminder(settings.soundEnabled);
            setAlertBanner(`${item.kind.toUpperCase()}: ${item.title}`);
            void window.jbElectron?.notify?.(`JB ${item.kind}`, item.title);
            if (settings.autoSpeak) {
              const dueText = `${item.kind} due: ${item.title}`;
              setLastReplyText(dueText);
              speakText(dueText, {
                voiceName: settings.voiceName,
                rate: settings.voiceRate,
                onStart: () => {
                  setActiveSpeechText(dueText);
                  setOrbState('speaking');
                },
                onEnd: () => {
                  setActiveSpeechText('');
                  setOrbState((prev) => (prev === 'speaking' ? 'idle' : prev));
                },
              });
            }
          }
        }
        return prev;
      });
    }, 1000);
    return () => clearInterval(timer);
  }, [settings.autoSpeak, settings.soundEnabled, settings.voiceName, settings.voiceRate]);

  // Live system stats polling + proactive resource alerts
  useEffect(() => {
    let active = true;
    const fetchStats = async () => {
      try {
        const next = window.jbElectron
          ? await window.jbElectron.getSystemStats()
          : ((await (await fetch('/api/system/stats')).json()) as SystemStats);
        if (!active) return;
        setStats(next);
        const nowTs = Date.now();
        if ((next.cpuPercent >= 95 || next.ramPercent >= 92) && nowTs - highLoadWarnedAtRef.current > 180_000) {
          highLoadWarnedAtRef.current = nowTs;
          const msg = `High system load detected: CPU ${next.cpuPercent}%, RAM ${next.ramPercent}%.`;
          setAlertBanner(msg);
          void window.jbElectron?.notify?.('JB System Alert', msg);
        }
      } catch {
        // Ignore transient network errors
      }
    };
    void fetchStats();
    const id = setInterval(() => void fetchStats(), 3500);
    return () => {
      active = false;
      clearInterval(id);
    };
  }, []);

  // Live weather lookup via Electron IPC or Express Open-Meteo proxy
  useEffect(() => {
    const city = settings.weatherCity?.trim();
    if (!city) return;
    let active = true;
    const fetchWeather = async () => {
      try {
        const data = window.jbElectron?.fetchWeather
          ? await window.jbElectron.fetchWeather(city)
          : await (async () => {
              const res = await fetch(`/api/weather?city=${encodeURIComponent(city)}`);
              if (!res.ok) throw new Error('Unavailable');
              return (await res.json()) as WeatherInfo;
            })();
        if (active) {
          setWeather(data);
          setWeatherError(null);
        }
      } catch {
        if (active) setWeatherError('Weather feed offline');
      }
    };
    void fetchWeather();
    const id = setInterval(() => void fetchWeather(), 10 * 60 * 1000);
    return () => {
      active = false;
      clearInterval(id);
    };
  }, [settings.weatherCity]);

  // Scroll chat to newest message
  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length, isRunning]);

  const emergencyStop = useCallback(() => {
    abortRef.current?.abort();
    abortRef.current = null;
    if (approvalResolverRef.current) {
      approvalResolverRef.current(false);
      approvalResolverRef.current = null;
    }
    setPendingConfirm(null);
    cancelSpeech();
    setActiveSpeechText('');
    setIsRunning(false);
    setOrbState('stopped');
    setStatusCaption('Agent halted by emergency stop.');
    soundFx.stop(settings.soundEnabled);
  }, [settings.soundEnabled]);

  const stopSpeaking = useCallback(() => {
    cancelSpeech();
    setActiveSpeechText('');
    setOrbState((prev) => (prev === 'speaking' ? 'idle' : prev));
  }, []);

  // Global hotkeys: Ctrl+Shift+Esc emergency stop, Ctrl+K command palette, plus Electron IPC listeners
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key === 'Escape') {
        e.preventDefault();
        emergencyStop();
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setPaletteOpen((open) => !open);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    window.jbElectron?.onEmergencyStop(() => emergencyStop());
    window.jbElectron?.onSummon(() => {
      setMiniMode(false);
      setActiveTab('console');
      soundFx.activate(settings.soundEnabled);
    });
    window.jbElectron?.onMiniToggle?.((enabled: boolean) => {
      setMiniMode(enabled);
    });
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [emergencyStop, settings.soundEnabled]);

  const stopListening = useCallback((sendPending = false) => {
    const pending = pendingVoiceTranscriptRef.current.trim();
    pendingVoiceTranscriptRef.current = '';

    try {
      recognitionRef.current?.stop();
    } catch {
      // ignore
    }
    recognitionRef.current = null;

    if (nativeDictatingRef.current) {
      nativeDictatingRef.current = false;
      window.jbElectron?.stopNativeDictation?.();
    }

    cancelAnimationFrame(meterRafRef.current);
    meterRef.current?.stop();
    meterRef.current = null;
    setAudioLevel(0);
    setIsListening(false);
    setOrbState((prev) => (prev === 'listening' ? 'idle' : prev));

    if (sendPending && pending) {
      const cleaned = pending.replace(new RegExp(`^${settings.wakeWord}[,\\s]*`, 'i'), '').trim();
      if (cleaned) {
        setInputText('');
        void handleSendRef.current?.(cleaned);
      }
    }
  }, [settings.wakeWord]);

  const handleSend = useCallback(
    async (textOverride?: string, attachedImage?: { base64: string; mimeType: string; label?: string }) => {
      const prompt = (textOverride ?? inputText).trim();
      if (!prompt && !attachedImage) return;
      if (isRunning) return;

      if (!settings.provider.baseUrl.trim() || !settings.provider.model.trim()) {
        setActiveTab('settings');
        setAlertBanner('Configure your AI provider in Settings before chatting.');
        return;
      }

      // Check if user triggered a saved Jarvis Protocol or Macro Skill phrase
      const normalizedPrompt = prompt.toLowerCase();
      const matchedMacro = macros.find(
        (m) => normalizedPrompt === m.triggerPhrase.toLowerCase() || normalizedPrompt === `replay ${m.name.toLowerCase()}`
      );
      if (matchedMacro && !attachedImage) {
        setInputText('');
        setActiveTab('console');
        setStatusCaption(`Replaying macro: ${matchedMacro.name}`);
        const res = await globalThis.__jbMacroHook?.run(matchedMacro.id);
        setAlertBanner(res?.summary || `Macro "${matchedMacro.name}" finished.`);
        setStatusCaption('Ready.');
        return;
      }

      const matchedProtocol = protocols.find(
        (p) => normalizedPrompt === p.triggerPhrase.toLowerCase() || normalizedPrompt === `run ${p.name.toLowerCase()}`
      );
      const effectivePrompt = matchedProtocol ? matchedProtocol.prompt : prompt;

      soundFx.send(settings.soundEnabled);
      setInputText('');
      setActiveTab('console');
      setSteps([]);
      setIsRunning(true);
      setOrbState('thinking');
      setStatusCaption(matchedProtocol ? `Running protocol: ${matchedProtocol.name}` : 'Planning next step');

      const userMsg: AgentMessage = {
        id: `u_${Date.now()}`,
        role: 'user',
        content: matchedProtocol ? `[Protocol: ${matchedProtocol.name}] ${prompt}` : effectivePrompt || 'Inspect this screen capture.',
        timestamp: Date.now(),
        images: attachedImage ? [attachedImage] : undefined,
      };
      setMessages((prev) => {
        const next = [...prev, userMsg];
        persistConversations(next);
        return next;
      });

      const controller = new AbortController();
      abortRef.current = controller;

      // In Electron standalone mode use Node IPC directly; in web preview proxy through /api/llm/chat
      const callLLMViaProxy = async (params: {
        config: ProviderConfig;
        messages: AgentMessage[];
        systemPrompt: string;
        tools: any[];
        signal?: AbortSignal;
        maxTokens?: number;
      }) => {
        const serializedTools = params.tools.map((t) => ({
          name: t.name,
          description: t.description,
          category: t.category,
          riskLevel: t.riskLevel,
          parameters: t.parameters,
        }));
        if (window.jbElectron?.llmChat) {
          return window.jbElectron.llmChat({
            config: params.config,
            systemPrompt: params.systemPrompt,
            messages: params.messages,
            tools: serializedTools as any,
            maxTokens: params.maxTokens,
          });
        }
        const res = await fetch('/api/llm/chat', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          signal: params.signal,
          body: JSON.stringify({
            config: params.config,
            systemPrompt: params.systemPrompt,
            messages: params.messages,
            tools: serializedTools,
            maxTokens: params.maxTokens,
          }),
        });
        if (!res.ok) {
          const err = await res.json().catch(() => ({ error: `HTTP ${res.status}` }));
          throw new Error(err.error || `HTTP ${res.status}`);
        }
        return res.json();
      };

      try {
        await runAgentLoop({
          settings,
          history: messages,
          userText: effectivePrompt || 'Inspect this screen capture.',
          activeWindow: stats?.activeWindow || 'JB HUD',
          memories,
          registry,
          signal: controller.signal,
          platform: inElectron ? 'electron' : 'web',
          callLLMOverride: inElectron && settings.provider.preset === 'ollama' ? undefined : callLLMViaProxy,
          initialImages: attachedImage ? [attachedImage] : undefined,
          annotateSomImage: annotateScreenshotWithMarks,
          requestApproval: (req) =>
            new Promise<boolean>((resolve) => {
              soundFx.confirm(settings.soundEnabled);
              setOrbState('confirming');
              setStatusCaption(`Approval required: ${req.toolCall.name}`);
              setPendingConfirm(req);
              approvalResolverRef.current = (approved) => {
                setPendingConfirm(null);
                resolve(approved);
              };
            }),
          onEvent: (event) => {
            if (event.type === 'step') {
              setSteps((prev) => {
                const idx = prev.findIndex((s) => s.id === event.step.id);
                if (idx >= 0) {
                  const copy = [...prev];
                  copy[idx] = event.step;
                  return copy;
                }
                return [...prev, event.step];
              });
            } else if (event.type === 'thinking') {
              setOrbState('thinking');
              setStatusCaption(event.message);
            } else if (event.type === 'log') {
              if (event.entry.status === 'running') {
                setOrbState('acting');
                soundFx.toolTick(settings.soundEnabled);
              }
              setActionLog((prev) => {
                const idx = prev.findIndex((l) => l.id === event.entry.id);
                if (idx >= 0) {
                  const copy = [...prev];
                  copy[idx] = event.entry;
                  return copy;
                }
                return [event.entry, ...prev].slice(0, 60);
              });
            } else if (event.type === 'screenshot') {
              setLatestScreenshot({
                base64: event.base64,
                mimeType: event.mimeType,
                somCount: event.somElements?.length,
              });
            } else if (event.type === 'assistant_message') {
              const asst: AgentMessage = {
                id: `a_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
                role: 'assistant',
                content: event.content,
                timestamp: Date.now(),
              };
              setMessages((prev) => {
                const next = [...prev, asst];
                persistConversations(next);
                return next;
              });
              setLastReplyText(event.content);
              if (settings.autoSpeak) {
                speakText(event.content, {
                  voiceName: settings.voiceName,
                  rate: settings.voiceRate,
                  onStart: () => {
                    setActiveSpeechText(event.content);
                    setOrbState('speaking');
                  },
                  onEnd: () => {
                    setActiveSpeechText('');
                    setOrbState((prev) => (prev === 'speaking' ? 'idle' : prev));
                  },
                });
              }
            } else if (event.type === 'done') {
              setStatusCaption('Ready.');
              setOrbState((prev) => (prev === 'speaking' ? prev : 'idle'));
            } else if (event.type === 'aborted') {
              setOrbState('stopped');
              setStatusCaption(event.reason);
            } else if (event.type === 'error') {
              setOrbState('error');
              setStatusCaption(event.message);
              const errMsg: AgentMessage = {
                id: `err_${Date.now()}`,
                role: 'assistant',
                content: `Unable to complete that request: ${event.message}`,
                timestamp: Date.now(),
              };
              setMessages((prev) => [...prev, errMsg]);
            }
          },
        });
      } finally {
        setIsRunning(false);
        abortRef.current = null;
      }
    },
    [inElectron, inputText, isRunning, macros, memories, messages, protocols, registry, settings, stats?.activeWindow]
  );

  const startNativeOfflineDictation = useCallback(async () => {
    const startFn = window.jbElectron?.startNativeDictation;
    if (!startFn) return false;
    pendingVoiceTranscriptRef.current = '';
    nativeDictatingRef.current = true;
    const meter = new MicrophoneMeter();
    meterRef.current = meter;
    await meter.start();
    const pump = () => {
      setAudioLevel(meter.getLevel());
      meterRafRef.current = requestAnimationFrame(pump);
    };
    meterRafRef.current = requestAnimationFrame(pump);

    setIsListening(true);
    setOrbState('listening');
    setStatusCaption('Listening (Windows Voice) — tap again to stop & send');
    soundFx.activate(settings.soundEnabled);
    const ok = await startFn();
    if (!ok) {
      stopListening(false);
      setAlertBanner('Windows speech recognition could not start. Check your default microphone.');
      return false;
    }
    return true;
  }, [settings.soundEnabled, stopListening]);

  const startWhisperRecording = useCallback(async () => {
    const recorder = new WhisperRecorder();
    const started = await recorder.start();
    if (!started) {
      return false;
    }
    whisperRef.current = recorder;
    const meter = new MicrophoneMeter();
    meterRef.current = meter;
    await meter.start();
    const pump = () => {
      setAudioLevel(meter.getLevel());
      meterRafRef.current = requestAnimationFrame(pump);
    };
    meterRafRef.current = requestAnimationFrame(pump);

    soundFx.activate(settings.soundEnabled);
    setIsListening(true);
    setOrbState('listening');
    setStatusCaption('Listening… tap again to stop & send');
    return true;
  }, [settings.soundEnabled]);

  const toggleListening = useCallback(async () => {
    // SECOND TAP: stop listening & immediately transcribe/send!
    if (isListening) {
      if (whisperRef.current) {
        setStatusCaption('Processing your voice…');
        setOrbState('thinking');
        const recorded = await whisperRef.current.stopAndEncode();
        whisperRef.current = null;
        stopListening(false);
        if (recorded) {
          try {
            const data = window.jbElectron?.transcribeAudio
              ? await window.jbElectron.transcribeAudio({
                  baseUrl: settings.provider.baseUrl,
                  apiKey: settings.provider.apiKey,
                  audioBase64: recorded.base64,
                  mimeType: recorded.mimeType,
                })
              : ((await (
                  await fetch('/api/llm/transcribe', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                      baseUrl: settings.provider.baseUrl,
                      apiKey: settings.provider.apiKey,
                      audioBase64: recorded.base64,
                      mimeType: recorded.mimeType,
                    }),
                  })
                ).json()) as { text?: string; error?: string });

            if (data.text?.trim()) {
              setStatusCaption(`Heard: "${data.text.trim()}"`);
              void handleSend(data.text.trim());
            } else {
              setOrbState('idle');
              setStatusCaption('Ready.');
              setAlertBanner(data.error || 'No speech detected. Try speaking a bit closer to the mic.');
            }
          } catch (err) {
            setOrbState('idle');
            setAlertBanner(err instanceof Error ? err.message : 'Voice transcription failed.');
          }
        } else {
          setOrbState('idle');
          setStatusCaption('Ready.');
        }
        return;
      }

      if (nativeDictatingRef.current) {
        setStatusCaption('Processing your voice…');
        setOrbState('thinking');
        nativeDictatingRef.current = false;
        window.jbElectron?.stopNativeDictation?.();
        cancelAnimationFrame(meterRafRef.current);
        meterRef.current?.stop();
        meterRef.current = null;
        setAudioLevel(0);
        setIsListening(false);
        return;
      }

      stopListening(true);
      return;
    }

    // FIRST TAP: interrupt JB's speech if currently replying, then start listening immediately (no wake word!)
    cancelSpeech();
    setActiveSpeechText('');
    pendingVoiceTranscriptRef.current = '';

    // Standalone Electron on Windows:
    // - Use Whisper (high accuracy) if an OpenAI-compatible key is configured
    // - Otherwise use built-in offline Windows Speech Recognition (zero keys needed!)
    if (inElectron) {
      const hasWhisperKey = Boolean(
        settings.provider.apiKey?.trim() &&
          (settings.provider.preset === 'openai' || settings.provider.preset === 'custom')
      );
      if (hasWhisperKey && (await startWhisperRecording())) {
        return;
      }
      if (window.jbElectron?.startNativeDictation && (await startNativeOfflineDictation())) {
        return;
      }
      if (await startWhisperRecording()) {
        return;
      }
      setAlertBanner('No microphone or speech engine available. Check Windows microphone permissions.');
      return;
    }

    // Web browser: try Web Speech API first, auto-fall back to WhisperRecorder
    const Ctor = getSpeechRecognitionCtor();
    if (!Ctor) {
      const ok = await startWhisperRecording();
      if (!ok) setAlertBanner('Microphone access is unavailable in this browser.');
      return;
    }

    soundFx.activate(settings.soundEnabled);
    const recognition = new Ctor();
    recognition.continuous = true;
    recognition.interimResults = true;
    recognition.lang = 'en-US';
    recognitionRef.current = recognition;

    const meter = new MicrophoneMeter();
    meterRef.current = meter;
    await meter.start();
    const pump = () => {
      setAudioLevel(meter.getLevel());
      meterRafRef.current = requestAnimationFrame(pump);
    };
    meterRafRef.current = requestAnimationFrame(pump);

    recognition.onresult = (event: any) => {
      let transcript = '';
      for (let i = 0; i < event.results.length; i++) {
        transcript += event.results[i][0].transcript;
      }
      pendingVoiceTranscriptRef.current = transcript;
      setInputText(transcript);
      setStatusCaption(transcript || 'Listening… tap again to stop & send');
    };
    recognition.onerror = (ev: any) => {
      const code = String(ev?.error || '');
      if (code === 'network' || code === 'service-not-allowed') {
        stopListening(false);
        void startWhisperRecording().then((ok) => {
          if (!ok) setAlertBanner('Voice recognition failed. Allow microphone access or add an OpenAI API key.');
        });
      } else if (code === 'not-allowed') {
        stopListening(false);
        setAlertBanner('Microphone permission denied. Please allow mic access.');
      }
    };
    recognition.onend = () => {
      if (recognitionRef.current === recognition) {
        stopListening(true);
      }
    };
    setIsListening(true);
    setOrbState('listening');
    setStatusCaption('Listening… tap again to stop & send');
    try {
      recognition.start();
    } catch {
      stopListening(false);
      void startWhisperRecording();
    }
  }, [
    handleSend,
    inElectron,
    isListening,
    settings.provider.apiKey,
    settings.provider.baseUrl,
    settings.provider.preset,
    settings.soundEnabled,
    startNativeOfflineDictation,
    startWhisperRecording,
    stopListening,
  ]);

  // Continuous background wake-word listener ("Hey JB") — web fallback (Electron uses native Windows SAPI wake engine!)
  useEffect(() => {
    if (inElectron) return;
    if (!settings.wakeWordEnabled || isListening || isRunning || !settings.setupCompleted) return;
    const Ctor = getSpeechRecognitionCtor();
    if (!Ctor) return;

    let cancelled = false;
    let restartTimer = 0;
    let rec: any = null;
    let triggered = false;
    const wakePhrase = (settings.wakeWord || 'hey jb').toLowerCase().trim();

    const startWakeListener = () => {
      if (cancelled || triggered) return;
      rec = new Ctor();
      rec.continuous = true;
      rec.interimResults = true;
      rec.lang = 'en-US';

      rec.onresult = (ev: any) => {
        for (let i = ev.resultIndex; i < ev.results.length; i++) {
          const raw = String(ev.results[i][0]?.transcript ?? '');
          const lower = raw.toLowerCase();
          const idx = lower.indexOf(wakePhrase);
          if (idx === -1) continue;

          const trailing = raw.slice(idx + wakePhrase.length).replace(/^[,.\s]+/, '').trim();
          const isFinal = Boolean(ev.results[i]?.isFinal);

          if (isFinal && trailing.length >= 3) {
            triggered = true;
            try { rec.stop(); } catch { /* ignore */ }
            soundFx.activate(settings.soundEnabled);
            void handleSend(trailing);
            return;
          }

          if (!trailing && isFinal) {
            triggered = true;
            try { rec.stop(); } catch { /* ignore */ }
            void toggleListening();
            return;
          }
        }
      };

      rec.onerror = () => {
        // Transient errors — onend restarts listener
      };

      rec.onend = () => {
        if (cancelled || triggered) return;
        restartTimer = window.setTimeout(startWakeListener, 750);
      };

      try {
        rec.start();
      } catch {
        restartTimer = window.setTimeout(startWakeListener, 1500);
      }
    };

    startWakeListener();

    return () => {
      cancelled = true;
      window.clearTimeout(restartTimer);
      try {
        rec?.abort();
      } catch {
        // ignore
      }
    };
  }, [handleSend, inElectron, isListening, isRunning, settings.setupCompleted, settings.soundEnabled, settings.wakeWord, settings.wakeWordEnabled, toggleListening]);

  const handleManualScreenshot = async () => {
    soundFx.toolTick(settings.soundEnabled);
    setStatusCaption('Capturing screen...');
    const res = await registry.execute('screenshot', { monitorIndex: 0 }, {
      signal: new AbortController().signal,
      platform: inElectron ? 'electron' : 'web',
    });
    if (res.ok && res.imageBase64 && res.imageMimeType) {
      setLatestScreenshot({ base64: res.imageBase64, mimeType: res.imageMimeType });
      setStatusCaption(res.summary);
      setActionLog((prev) => [
        {
          id: `shot_${Date.now()}`,
          timestamp: Date.now(),
          toolName: 'screenshot',
          args: { monitorIndex: 0 },
          risk: 'safe',
          status: 'success',
          summary: res.summary,
        },
        ...prev,
      ]);
      if (settings.provider.baseUrl && settings.provider.model && settings.setupCompleted) {
        void handleSend('Analyze this captured screen and tell me what stands out.', {
          base64: res.imageBase64,
          mimeType: res.imageMimeType,
          label: 'screenshot',
        });
      }
    } else {
      setAlertBanner(res.summary);
      setStatusCaption('Ready.');
    }
  };

  const handleSaveSetup = async (provider: ProviderConfig, userName: string, weatherCity: string) => {
    const next: JBSettings = {
      ...settings,
      provider,
      userName,
      weatherCity,
      setupCompleted: true,
    };
    setSettings(next);
    await saveSettings(next);
    if (!settings.setupCompleted) {
      setShowBoot(true);
      soundFx.boot(next.soundEnabled);
    } else {
      setAlertBanner('Provider settings saved.');
    }
  };

  const updateSettings = (patch: Partial<JBSettings>) => {
    setSettings((prev) => {
      const next = { ...prev, ...patch };
      void saveSettings(next);
      if (patch.alwaysOnTop !== undefined) void window.jbElectron?.setAlwaysOnTop(patch.alwaysOnTop);
      if (patch.startOnBoot !== undefined) void window.jbElectron?.setStartOnBoot(patch.startOnBoot);
      if (patch.windowOpacity !== undefined) void window.jbElectron?.setWindowOpacity?.(patch.windowOpacity);
      if (patch.uiScale !== undefined && window.jbElectron?.setWindowZoom) {
        void window.jbElectron.setWindowZoom(patch.uiScale);
      }
      if (patch.floatingButtonEnabled !== undefined) {
        window.jbElectron?.setFabVisible?.(patch.floatingButtonEnabled !== false);
      }
      if (patch.wakeWordEnabled !== undefined || patch.wakeWord !== undefined) {
        void window.jbElectron?.setNativeWakeWord?.(
          next.wakeWordEnabled !== false,
          next.wakeWord || 'hey jb'
        );
      }
      return next;
    });
  };

  // Keep fresh refs for Electron IPC event listeners (desktop Floating Orb + native Windows speech/wake)
  useEffect(() => {
    isListeningRef.current = isListening;
    handleSendRef.current = handleSend;
    toggleListeningRef.current = toggleListening;
    stopSpeakingRef.current = stopSpeaking;
    emergencyStopRef.current = emergencyStop;
    handleScreenshotRef.current = handleManualScreenshot;
  });

  // Register Electron native speech events, wake word, and desktop Floating Orb actions ONCE
  useEffect(() => {
    if (!inElectron) return;
    window.jbElectron?.onNativeSpeechEvent?.((ev) => {
      if (ev.type === 'partial' && ev.text) {
        pendingVoiceTranscriptRef.current = ev.text;
        setInputText(ev.text);
        setStatusCaption(ev.text);
      } else if (ev.type === 'final') {
        const text = (ev.text || pendingVoiceTranscriptRef.current || '').trim();
        pendingVoiceTranscriptRef.current = '';
        nativeDictatingRef.current = false;
        setIsListening(false);
        if (text) {
          setInputText('');
          setStatusCaption(`Heard: "${text}"`);
          void handleSendRef.current?.(text);
        } else {
          setOrbState('idle');
          setStatusCaption('Ready.');
        }
      } else if (ev.type === 'error') {
        nativeDictatingRef.current = false;
        setIsListening(false);
        setOrbState('idle');
        setAlertBanner(ev.error || 'Windows voice recognition error.');
      }
    });

    window.jbElectron?.onNativeWake?.(() => {
      if (isListeningRef.current) return;
      soundFx.activate(true);
      setStatusCaption('Wake word detected — listening…');
      void toggleListeningRef.current?.();
    });

    window.jbElectron?.onFabAction?.((action, payload) => {
      if (action === 'toggle-listen') {
        void toggleListeningRef.current?.();
      } else if (action === 'stop-speaking') {
        stopSpeakingRef.current?.();
      } else if (action === 'emergency-stop') {
        emergencyStopRef.current?.();
      } else if (action === 'capture-screen') {
        void handleScreenshotRef.current?.();
      } else if (action === 'send-prompt' && typeof payload === 'string' && payload.trim()) {
        void handleSendRef.current?.(payload.trim());
      }
    });
  }, [inElectron]);

  // Sync live state to BOTH full-PC-screen glowing aura AND always-on-top desktop Floating Orb window
  useEffect(() => {
    if (!inElectron) return;
    const auraCaption = isListening
      ? inputText || 'Listening — tap button again to stop & send'
      : activeSpeechText || statusCaption;
    window.jbElectron?.updateAuraState?.(orbState, auraCaption);
    const latestAssistant =
      lastReplyText || [...messages].reverse().find((m) => m.role === 'assistant')?.content || '';
    window.jbElectron?.sendFabState?.({
      orbState,
      isListening,
      isRunning,
      activeSpeechText,
      lastReplyText: latestAssistant,
      liveUserTranscript: inputText,
      audioLevel,
    });
  }, [activeSpeechText, audioLevel, inElectron, inputText, isListening, isRunning, lastReplyText, messages, orbState, statusCaption]);

  const applyWindowPreset = (preset: 'compact' | 'standard' | 'large' | 'maximized') => {
    setMiniMode(false);
    updateSettings({ windowPreset: preset });
    void window.jbElectron?.setWindowSize?.({ preset });
  };

  const toggleMiniMode = () => {
    const next = !miniMode;
    setMiniMode(next);
    if (!next) setMiniTranscriptOpen(false);
    void window.jbElectron?.setMiniMode(next);
  };

  const toggleMiniTranscript = () => {
    const next = !miniTranscriptOpen;
    setMiniTranscriptOpen(next);
    void window.jbElectron?.setMiniBounds?.(next);
  };

  if (!hydrated) {
    return (
      <div className="min-h-screen jb-grid-bg flex flex-col items-center justify-center pt-14 relative">
        <div className="jb-drag fixed top-0 inset-x-0 h-14 flex items-center justify-end pr-1">
          <WindowControls />
        </div>
        <ArcReactorOrb state="booting" size={160} />
      </div>
    );
  }

  // Mandatory First-Run Setup Screen before entering HUD
  if (!settings.setupCompleted) {
    return (
      <SetupScreen
        mode="first-run"
        initialProvider={settings.provider}
        initialUserName={settings.userName}
        initialWeatherCity={settings.weatherCity}
        onSave={handleSaveSetup}
        onSkipToHud={() => {
          const next = { ...settings, setupCompleted: true };
          setSettings(next);
          void saveSettings(next);
          setShowBoot(true);
          soundFx.boot(next.soundEnabled);
        }}
      />
    );
  }

  // Mini Floating Orb Mode (acts as real always-on-top floating button on Windows!)
  if (miniMode) {
    const isSpeakingNow = orbState === 'speaking' || Boolean(activeSpeechText);
    const miniText = isListening
      ? inputText || 'Listening… speak now (tap orb again to stop).'
      : activeSpeechText || lastReplyText || 'No reply yet. Tap the orb to talk directly to JB.';

    return (
      <div className="jb-drag min-h-screen jb-grid-bg flex flex-col items-center justify-center px-3 pt-9 pb-3 select-none relative">
        <div className="jb-drag fixed top-0 inset-x-0 h-8 flex items-center justify-between pl-3 pr-0.5">
          <span
            className="text-[10px] font-semibold tracking-[0.2em] text-cyan-200/80"
            style={{ fontFamily: 'Orbitron, sans-serif' }}
          >
            JB
          </span>
          <WindowControls compact onFallbackClose={toggleMiniMode} />
        </div>
        <div className="jb-no-drag relative flex flex-col items-center w-full max-w-[296px]">
          <ArcReactorOrb
            state={orbState}
            audioLevel={audioLevel}
            size={miniTranscriptOpen ? 86 : 112}
            onClick={() => {
              if (isSpeakingNow && !isListening) {
                toggleMiniTranscript();
              } else {
                void toggleListening();
              }
            }}
            title={
              isSpeakingNow && !isListening
                ? 'Click to show/hide what JB is saying'
                : isListening
                ? 'Tap to stop listening'
                : 'Tap to talk directly to JB (no wake word)'
            }
          />
          <p className="mt-1 text-[11px] text-cyan-200 tracking-wider">{ORB_STATE_LABELS[orbState]}</p>

          {miniTranscriptOpen && (
            <div className="mt-2 w-full jb-panel-strong rounded-lg p-2.5 space-y-2 text-left">
              <p className="text-[11px] leading-relaxed text-slate-100 max-h-28 overflow-y-auto jb-scroll whitespace-pre-wrap break-words">
                {miniText}
              </p>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => void toggleListening()}
                  className={`px-2 py-0.5 text-[10px] rounded border cursor-pointer ${
                    isListening
                      ? 'border-emerald-400/60 bg-emerald-500/20 text-emerald-100'
                      : 'border-cyan-400/40 bg-slate-950/60 text-cyan-100'
                  }`}
                >
                  {isListening ? 'Stop Mic' : 'Talk'}
                </button>
                {isSpeakingNow && (
                  <button
                    type="button"
                    onClick={stopSpeaking}
                    className="px-2 py-0.5 text-[10px] rounded border border-amber-400/45 bg-amber-500/15 text-amber-100 cursor-pointer"
                  >
                    Mute
                  </button>
                )}
              </div>
            </div>
          )}

          <div className="mt-2 flex flex-wrap items-center justify-center gap-1.5">
            <button
              type="button"
              onClick={toggleMiniMode}
              className="px-2.5 py-1 text-[11px] rounded-lg jb-panel text-slate-200 hover:border-cyan-400/50 flex items-center gap-1 cursor-pointer"
            >
              <Maximize2 className="w-3 h-3" />
              Expand
            </button>
            <button
              type="button"
              onClick={toggleMiniTranscript}
              className="px-2.5 py-1 text-[11px] rounded-lg jb-panel text-cyan-200 hover:border-cyan-400/50 cursor-pointer"
            >
              {miniTranscriptOpen ? 'Hide Text' : 'Text'}
            </button>
            {isRunning && (
              <button
                type="button"
                onClick={emergencyStop}
                className="px-2.5 py-1 text-[11px] rounded-lg bg-rose-500/20 border border-rose-500/50 text-rose-200 cursor-pointer"
              >
                Stop
              </button>
            )}
          </div>
        </div>
      </div>
    );
  }

  const timeStr = new Date(now).toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
  const dateStr = new Date(now).toLocaleDateString([], {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  });

  const navItems: Array<{ id: NavTab; label: string }> = [
    { id: 'console', label: 'Console' },
    { id: 'dev', label: 'Dev' },
    { id: 'secops', label: 'SecOps' },
    { id: 'protocols', label: 'Protocols' },
    { id: 'tools', label: 'Tools' },
    { id: 'memory', label: 'Memory' },
    { id: 'reminders', label: 'Reminders' },
    { id: 'plugins', label: 'Plugins' },
    { id: 'settings', label: 'Settings' },
  ];

  const paletteCommands: PaletteCommand[] = [
    ...protocols.map((p) => ({
      id: `cmd_${p.id}`,
      label: `Run ${p.name}`,
      hint: p.description,
      group: 'Protocol' as const,
      run: () => void handleSend(p.prompt),
    })),
    ...macros.map((m) => ({
      id: `cmd_${m.id}`,
      label: `Replay ${m.name}`,
      hint: `${m.steps.length}-step macro · "${m.triggerPhrase}"`,
      group: 'Protocol' as const,
      run: () => {
        void (async () => {
          const res = await globalThis.__jbMacroHook?.run(m.id);
          setAlertBanner(res?.summary || `Macro "${m.name}" finished.`);
        })();
      },
    })),
    {
      id: 'cmd_shot',
      label: 'Capture Screen',
      hint: 'Take a screenshot for vision analysis',
      group: 'Action',
      run: () => void handleManualScreenshot(),
    },
    {
      id: 'cmd_mini',
      label: miniMode ? 'Expand Full HUD' : 'Switch to Mini Orb Mode',
      hint: 'Toggle floating arc-reactor view',
      group: 'Action',
      run: () => toggleMiniMode(),
    },
    {
      id: 'cmd_fab_toggle',
      label:
        settings.floatingButtonEnabled === false
          ? 'Show Floating Quick Button'
          : 'Hide Floating Quick Button',
      hint: 'Toggle draggable direct-talk and live-caption orb button',
      group: 'Action',
      run: () =>
        updateSettings({
          floatingButtonEnabled: settings.floatingButtonEnabled === false,
        }),
    },
    ...(inElectron
      ? [
          {
            id: 'cmd_win_compact',
            label: 'Window: Compact Size',
            hint: 'Resize JB window to compact layout',
            group: 'Action' as const,
            run: () => applyWindowPreset('compact'),
          },
          {
            id: 'cmd_win_standard',
            label: 'Window: Standard Size',
            hint: 'Resize JB window to standard layout',
            group: 'Action' as const,
            run: () => applyWindowPreset('standard'),
          },
          {
            id: 'cmd_win_large',
            label: 'Window: Large Size',
            hint: 'Expand JB window to nearly fill the screen',
            group: 'Action' as const,
            run: () => applyWindowPreset('large'),
          },
          {
            id: 'cmd_win_min',
            label: 'Window: Minimize to Taskbar',
            hint: 'Minimize JB to the Windows taskbar',
            group: 'Action' as const,
            run: () => window.jbElectron?.minimizeWindow(),
          },
          {
            id: 'cmd_win_tray',
            label: 'Window: Hide to Tray',
            hint: 'Keep JB running in the background tray',
            group: 'Action' as const,
            run: () => window.jbElectron?.closeWindow(),
          },
          {
            id: 'cmd_win_quit',
            label: 'Window: Quit JB Completely',
            hint: 'Exit JB and stop background listening',
            group: 'Action' as const,
            run: () => window.jbElectron?.quitApp?.(),
          },
        ]
      : []),
    {
      id: 'cmd_stop',
      label: 'Emergency Stop Agent',
      hint: 'Halt active execution and silence speech (Ctrl+Shift+Esc)',
      group: 'Action',
      run: () => emergencyStop(),
    },
    ...navItems.map((n) => ({
      id: `nav_${n.id}`,
      label: `Go to ${n.label}`,
      hint: `Switch to ${n.label} panel`,
      group: 'Navigate' as const,
      run: () => setActiveTab(n.id),
    })),
  ];

  return (
    <div className="min-h-screen flex flex-col jb-grid-bg text-slate-100 overflow-x-hidden">
      <AnimatePresence>
        {showBoot && (
          <BootSequence
            userName={settings.userName}
            onComplete={() => {
              setShowBoot(false);
              if (settings.autoSpeak) {
                const msg = settings.userName
                  ? `JB online. Good to see you, ${settings.userName}.`
                  : 'JB online. Good to see you.';
                setLastReplyText(msg);
                speakText(msg, {
                  voiceName: settings.voiceName,
                  rate: settings.voiceRate,
                  onStart: () => {
                    setActiveSpeechText(msg);
                    setOrbState('speaking');
                  },
                  onEnd: () => {
                    setActiveSpeechText('');
                    setOrbState((prev) => (prev === 'speaking' ? 'idle' : prev));
                  },
                });
              }
            }}
          />
        )}
      </AnimatePresence>

      {pendingConfirm && (
        <SafetyModal
          request={pendingConfirm}
          onDecision={(approved) => {
            if (pendingConfirm) {
              globalThis.__jbDevHook?.logAudit({
                category: 'safety',
                action: pendingConfirm.toolCall.name,
                target: pendingConfirm.risk,
                status: approved ? 'approved' : 'denied',
                detail: pendingConfirm.reason,
              });
            }
            approvalResolverRef.current?.(approved);
          }}
          onEmergencyStop={emergencyStop}
        />
      )}

      {paletteOpen && (
        <CommandPalette
          commands={paletteCommands}
          onClose={() => setPaletteOpen(false)}
        />
      )}

      {/* Top Bar Contract: [Brand] — [Nav links] — [Primary action + Window controls] */}
      <header
        className={`jb-drag sticky top-0 z-30 h-14 pl-4 md:pl-7 flex items-center justify-between gap-3 md:gap-6 border-b border-cyan-400/15 bg-[#05080f]/82 backdrop-blur-md ${
          hasNativeControls ? 'pr-[144px]' : 'pr-1 md:pr-2'
        }`}
      >
        <button
          type="button"
          onClick={() => setActiveTab('console')}
          className="jb-no-drag text-lg font-semibold tracking-[0.22em] text-cyan-200 whitespace-nowrap shrink-0 cursor-pointer"
          style={{ fontFamily: 'Orbitron, sans-serif' }}
        >
          JB
        </button>

        <nav className="jb-no-drag hidden md:flex items-center gap-3 lg:gap-4 text-[13px] font-medium overflow-x-auto jb-scroll">
          {navItems.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveTab(item.id)}
              className={`whitespace-nowrap shrink-0 pb-0.5 transition-colors cursor-pointer border-b ${
                activeTab === item.id
                  ? 'text-cyan-200 border-cyan-400'
                  : 'text-slate-400 border-transparent hover:text-slate-100'
              }`}
            >
              {item.label}
            </button>
          ))}
        </nav>

        <div className="jb-no-drag flex items-center gap-1.5 sm:gap-2 shrink-0">
          {isRunning ? (
            <button
              type="button"
              onClick={emergencyStop}
              className="px-3 py-1.5 text-xs font-semibold rounded-lg bg-rose-500/20 border border-rose-500/50 text-rose-200 hover:bg-rose-500/30 transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <OctagonX className="w-3.5 h-3.5" />
              Stop Agent
            </button>
          ) : (
            <button
              type="button"
              onClick={toggleMiniMode}
              title="Shrink JB into a floating mini orb"
              className="px-2.5 sm:px-3.5 py-1.5 text-xs font-medium rounded-lg border border-cyan-400/35 text-cyan-100 hover:bg-cyan-500/15 transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Minimize2 className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Mini Mode</span>
            </button>
          )}

          {!hasNativeControls && (
            <div className="ml-1 pl-1 border-l border-slate-800/90">
              <WindowControls
                onFallbackMinimize={toggleMiniMode}
                onFallbackClose={() => setActiveTab('console')}
              />
            </div>
          )}
        </div>
      </header>

      {/* Mobile tab strip */}
      <div className="md:hidden flex items-center gap-1 overflow-x-auto px-4 py-2 border-b border-cyan-400/10 bg-[#05080f]/80">
        {navItems.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setActiveTab(item.id)}
            className={`px-3 py-1.5 text-xs font-medium rounded-md whitespace-nowrap shrink-0 cursor-pointer ${
              activeTab === item.id ? 'bg-cyan-500/20 text-cyan-100' : 'text-slate-400'
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {/* Inline notification banner */}
      <AnimatePresence>
        {alertBanner && (
          <motion.div
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            className="mx-4 md:mx-7 mt-3 px-4 py-2.5 rounded-lg jb-panel border-cyan-400/40 flex items-center justify-between gap-4 text-sm text-cyan-100"
          >
            <span>{alertBanner}</span>
            <button
              type="button"
              onClick={() => setAlertBanner(null)}
              className="text-slate-400 hover:text-slate-100 cursor-pointer"
              aria-label="Dismiss notice"
            >
              <X className="w-4 h-4" />
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Main Content */}
      <main className="flex-1 p-4 md:p-6 lg:p-7">
        {activeTab === 'console' && (
          <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start max-w-[1600px] mx-auto">
            {/* LEFT: Clock, Weather & Live System Telemetry */}
            <aside className="xl:col-span-3 space-y-4">
              <section className="jb-panel rounded-xl p-5">
                <p
                  className="text-3xl font-semibold text-cyan-100 jb-tabular tracking-wider"
                  style={{ fontFamily: 'Orbitron, sans-serif' }}
                >
                  {timeStr}
                </p>
                <p className="text-sm text-slate-400 mt-1">
                  {dateStr}
                  <span className="mx-2" aria-hidden="true">·</span>
                  {inElectron ? 'Desktop runtime' : 'Web HUD preview'}
                </p>

                <div className="mt-4 pt-4 border-t border-cyan-400/12 flex items-center justify-between">
                  <div className="flex items-center gap-2.5">
                    <CloudSun className="w-5 h-5 text-cyan-300 shrink-0" />
                    <div>
                      <p className="text-sm font-medium text-slate-100">
                        {weather ? weather.city : settings.weatherCity}
                      </p>
                      <p className="text-xs text-slate-400">
                        {weather ? `${weather.condition} · ${weather.humidity}% humidity` : weatherError || 'Loading weather'}
                      </p>
                    </div>
                  </div>
                  <p className="text-2xl font-mono jb-tabular text-cyan-200">
                    {weather ? `${weather.temperatureC}°` : '—'}
                  </p>
                </div>
              </section>

              <section className="jb-panel rounded-xl p-5 space-y-3.5">
                <h2 className="text-sm font-semibold text-slate-200 tracking-wide">System Telemetry</h2>

                <TelemetryRow label="CPU Load" value={stats ? `${stats.cpuPercent}%` : '—'} pct={stats?.cpuPercent ?? 0} />
                <TelemetryRow
                  label="Memory"
                  value={stats ? `${stats.ramUsedGb} / ${stats.ramTotalGb} GB` : '—'}
                  pct={stats?.ramPercent ?? 0}
                />
                {stats?.diskUsedPercent !== null && stats?.diskUsedPercent !== undefined && (
                  <TelemetryRow
                    label="Disk"
                    value={`${stats.diskUsedPercent}%`}
                    pct={stats.diskUsedPercent}
                  />
                )}

                <div className="pt-2 border-t border-slate-800/80 space-y-2 text-xs text-slate-300">
                  <div className="flex justify-between gap-2">
                    <span className="text-slate-400">GPU</span>
                    <span className="font-mono text-right truncate max-w-[160px]">
                      {stats?.gpuPercent !== null && stats?.gpuPercent !== undefined
                        ? `${stats.gpuPercent}%`
                        : stats?.gpuName || '—'}
                    </span>
                  </div>
                  <div className="flex justify-between gap-2">
                    <span className="text-slate-400">Battery</span>
                    <span className="font-mono jb-tabular">
                      {stats?.batteryPercent !== null && stats?.batteryPercent !== undefined
                        ? `${stats.batteryPercent}%${stats.batteryCharging ? ' (charging)' : ''}`
                        : 'AC / N/A'}
                    </span>
                  </div>
                  <div className="flex justify-between gap-2">
                    <span className="text-slate-400">Network</span>
                    <span className="font-mono">{stats?.networkStatus || 'Online'}</span>
                  </div>
                  <div className="flex justify-between gap-2">
                    <span className="text-slate-400">Active Context</span>
                    <span className="font-mono truncate max-w-[150px]">{stats?.activeWindow || 'JB HUD'}</span>
                  </div>
                </div>
              </section>

              <section className="jb-panel rounded-xl p-5 space-y-3">
                <h2 className="text-sm font-semibold text-slate-200 tracking-wide">Quick Controls</h2>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => void handleManualScreenshot()}
                    className="px-3 py-2 text-xs font-medium rounded-lg border border-cyan-400/30 text-cyan-100 hover:bg-cyan-500/15 transition-colors flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Camera className="w-3.5 h-3.5" />
                    Capture Screen
                  </button>
                  <button
                    type="button"
                    onClick={() => updateSettings({ autoSpeak: !settings.autoSpeak })}
                    className="px-3 py-2 text-xs font-medium rounded-lg border border-slate-700 text-slate-200 hover:border-cyan-400/40 transition-colors flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    {settings.autoSpeak ? <Volume2 className="w-3.5 h-3.5 text-cyan-300" /> : <VolumeX className="w-3.5 h-3.5" />}
                    {settings.autoSpeak ? 'Voice On' : 'Voice Off'}
                  </button>
                </div>
                <p className="text-xs text-slate-400 leading-relaxed">
                  Provider: <span className="text-slate-200">{settings.provider.providerName}</span>
                  <span className="mx-1.5" aria-hidden="true">·</span>
                  <span className="font-mono text-cyan-300">{settings.provider.model}</span>
                </p>
              </section>
            </aside>

            {/* CENTER: Arc-Reactor Orb, Task Steps, Chat Stream & Composer */}
            <section className="xl:col-span-6 space-y-4">
              <div className="jb-panel jb-corner-frame rounded-xl p-5 flex flex-col items-center">
                <ArcReactorOrb
                  state={orbState}
                  audioLevel={audioLevel}
                  size={212}
                  onClick={() => void toggleListening()}
                  title={isListening ? 'Stop listening' : 'Click to talk to JB'}
                />

                <div className="mt-1 text-center">
                  <p className="text-sm font-semibold tracking-wider text-cyan-200">
                    {ORB_STATE_LABELS[orbState]}
                  </p>
                  <p className="text-sm text-slate-400 mt-0.5 max-w-md truncate">{statusCaption}</p>
                </div>

                {steps.length > 0 && (
                  <div className="mt-4 w-full pt-3 border-t border-cyan-400/12 flex flex-wrap items-center justify-center gap-x-4 gap-y-1.5 text-xs">
                    {steps.map((s) => (
                      <span
                        key={s.id}
                        className={
                          s.status === 'active'
                            ? 'text-cyan-200 font-medium'
                            : s.status === 'failed'
                              ? 'text-rose-300'
                              : 'text-slate-400'
                        }
                      >
                        {s.status === 'done' ? '✓ ' : s.status === 'active' ? '• ' : s.status === 'failed' ? '✕ ' : ''}
                        {s.label}
                      </span>
                    ))}
                  </div>
                )}
              </div>

              <div className="jb-panel rounded-xl flex flex-col h-[400px] lg:h-[430px]">
                <div className="flex-1 overflow-y-auto p-5 space-y-4 jb-scroll">
                  {messages.length === 0 ? (
                    <div className="h-full flex flex-col items-center justify-center text-center px-6">
                      <p className="text-base text-slate-200">
                        {settings.userName
                          ? `Ready when you are, ${settings.userName}.`
                          : 'Ready when you are.'}
                      </p>
                      <p className="text-sm text-slate-400 mt-1 max-w-sm">
                        Ask a question, click the orb to speak, or capture your screen to let JB inspect it.
                      </p>
                      <div className="mt-5 flex flex-wrap justify-center gap-2">
                        {[
                          'Remember that my favorite workspace is dark mode',
                          'Set a 2 minute timer called stretch break',
                          'Search the web for latest Node.js LTS release',
                        ].map((prompt) => (
                          <button
                            key={prompt}
                            type="button"
                            onClick={() => void handleSend(prompt)}
                            className="px-3 py-1.5 text-xs rounded-lg border border-cyan-400/25 text-cyan-100/90 hover:bg-cyan-500/15 transition-colors cursor-pointer"
                          >
                            {prompt}
                          </button>
                        ))}
                      </div>
                    </div>
                  ) : (
                    messages.map((msg) => (
                      <div
                        key={msg.id}
                        className={`flex flex-col ${msg.role === 'user' ? 'items-end' : 'items-start'}`}
                      >
                        <div className="text-[11px] text-slate-500 mb-1 px-1">
                          {msg.role === 'user' ? settings.userName || 'You' : 'JB'}
                          <span className="mx-1.5" aria-hidden="true">·</span>
                          {new Date(msg.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                        </div>
                        <div
                          className={`max-w-[88%] px-4 py-2.5 rounded-xl text-base leading-relaxed whitespace-pre-wrap break-words ${
                            msg.role === 'user'
                              ? 'bg-cyan-500/16 border border-cyan-400/30 text-cyan-50'
                              : 'bg-slate-900/75 border border-slate-700/70 text-slate-100'
                          }`}
                        >
                          {msg.content}
                          {msg.images?.map((img, i) => (
                            <img
                              key={i}
                              src={`data:${img.mimeType};base64,${img.base64}`}
                              alt={img.label || 'Captured screen'}
                              className="mt-2 rounded-lg border border-slate-700 max-h-48 object-contain"
                            />
                          ))}
                        </div>
                      </div>
                    ))
                  )}
                  <div ref={chatEndRef} />
                </div>

                {/* Input Composer */}
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    void handleSend();
                  }}
                  className="p-3 border-t border-cyan-400/15 flex items-center gap-2"
                >
                  <button
                    type="button"
                    onClick={() => void toggleListening()}
                    aria-label={isListening ? 'Stop microphone' : 'Start voice input'}
                    className={`p-2.5 rounded-lg border transition-colors shrink-0 cursor-pointer ${
                      isListening
                        ? 'bg-cyan-500/25 border-cyan-400 text-cyan-100'
                        : 'border-slate-700/80 text-slate-300 hover:border-cyan-400/45 hover:text-cyan-200'
                    }`}
                  >
                    {isListening ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
                  </button>

                  <input
                    value={inputText}
                    onChange={(e) => setInputText(e.target.value)}
                    placeholder='Type a command or say "Hey JB"...'
                    className="flex-1 min-w-0 px-3.5 py-2.5 text-base rounded-lg bg-slate-950/70 border border-slate-700/80 text-slate-100 placeholder-slate-500 focus:outline-none focus:border-cyan-400"
                  />

                  <button
                    type="submit"
                    disabled={isRunning || !inputText.trim()}
                    aria-label="Send message"
                    className="px-4 py-2.5 rounded-lg bg-cyan-500 text-slate-950 font-semibold hover:bg-cyan-400 transition-colors flex items-center gap-1.5 shrink-0 cursor-pointer disabled:opacity-45"
                  >
                    <Send className="w-4 h-4" />
                    <span className="hidden sm:inline text-sm">Send</span>
                  </button>
                </form>
              </div>
            </section>

            {/* RIGHT: Live Action Log, Safety Mode & Latest Screen Frame */}
            <aside className="xl:col-span-3 space-y-4">
              <section className="jb-panel rounded-xl p-5 space-y-3">
                <div className="flex items-center justify-between">
                  <h2 className="text-sm font-semibold text-slate-200 tracking-wide">Safety Mode</h2>
                  <span className="text-xs font-mono text-rose-300">{settings.emergencyHotkey}</span>
                </div>
                <div className="grid grid-cols-3 gap-1.5">
                  {(
                    [
                      ['ask_every', 'Ask All'],
                      ['smart_confirm', 'Smart'],
                      ['autonomous', 'Auto'],
                    ] as const
                  ).map(([value, label]) => (
                    <button
                      key={value}
                      type="button"
                      onClick={() => updateSettings({ safetyMode: value })}
                      className={`py-1.5 text-xs font-medium rounded-lg border transition-colors cursor-pointer ${
                        settings.safetyMode === value
                          ? 'bg-cyan-500/20 text-cyan-100 border-cyan-400/50'
                          : 'bg-slate-950/50 text-slate-400 border-slate-800 hover:text-slate-100'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </section>

              {latestScreenshot && (
                <section className="jb-panel rounded-xl p-4 space-y-2">
                  <div className="flex items-center justify-between">
                    <h2 className="text-xs font-semibold text-slate-300">
                      {latestScreenshot.somCount
                        ? `Screen Capture · ${latestScreenshot.somCount} Marks`
                        : 'Latest Screen Capture'}
                    </h2>
                    <button
                      type="button"
                      onClick={() => setLatestScreenshot(null)}
                      className="text-xs text-slate-500 hover:text-slate-300 cursor-pointer"
                    >
                      Clear
                    </button>
                  </div>
                  <img
                    src={`data:${latestScreenshot.mimeType};base64,${latestScreenshot.base64}`}
                    alt="Latest screen capture"
                    className="w-full rounded-lg border border-slate-800 object-contain max-h-40 bg-slate-950"
                  />
                </section>
              )}

              <section className="jb-panel rounded-xl p-5 flex flex-col h-[380px]">
                <div className="flex items-center justify-between mb-3">
                  <h2 className="text-sm font-semibold text-slate-200 tracking-wide">Live Action Log</h2>
                  {actionLog.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setActionLog([])}
                      className="text-xs text-slate-500 hover:text-slate-200 cursor-pointer"
                    >
                      Clear
                    </button>
                  )}
                </div>

                <div className="flex-1 overflow-y-auto space-y-2.5 jb-scroll pr-1">
                  {actionLog.length === 0 ? (
                    <p className="text-sm text-slate-500 pt-4">
                      Every tool call JB performs appears here in real time with risk tier and duration.
                    </p>
                  ) : (
                    actionLog.map((entry) => {
                      const openUrl =
                        entry.toolName === 'open_url' && typeof entry.args.url === 'string'
                          ? entry.args.url
                          : null;
                      return (
                        <div key={entry.id} className="pb-2.5 border-b border-slate-800/70 last:border-0">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-mono text-cyan-200 truncate">{entry.toolName}</span>
                            <span
                              className={`text-[11px] shrink-0 ${
                                entry.status === 'success'
                                  ? 'text-emerald-300'
                                  : entry.status === 'error' || entry.status === 'denied' || entry.status === 'aborted'
                                    ? 'text-rose-300'
                                    : entry.status === 'pending'
                                      ? 'text-amber-300'
                                      : 'text-cyan-300'
                              }`}
                            >
                              {entry.status}
                            </span>
                          </div>
                          <p className="text-xs text-slate-300 mt-0.5 leading-snug break-words">{entry.summary}</p>
                          <p className="text-[11px] text-slate-500 mt-0.5 font-mono jb-tabular">
                            {new Date(entry.timestamp).toLocaleTimeString()} · {entry.risk}
                            {entry.durationMs !== undefined ? ` · ${entry.durationMs}ms` : ''}
                          </p>
                          {openUrl && /^https?:\/\//i.test(openUrl) && (
                            <a
                              href={openUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 text-xs text-cyan-300 hover:underline mt-1"
                            >
                              Open link <ExternalLink className="w-3 h-3" />
                            </a>
                          )}
                        </div>
                      );
                    })
                  )}
                </div>
              </section>
            </aside>
          </div>
        )}

        {activeTab === 'dev' && (
          <DevStudioPanel
            isElectron={inElectron}
            tasks={devTasks}
            externalProject={externalDevProject}
            onUpdateTasks={(next) => {
              setDevTasks(next);
              persistDevTasks(next);
            }}
            onAudit={(entry) => globalThis.__jbDevHook?.logAudit(entry)}
            onExecuteDesktopTool={(name, args) =>
              registry.execute(name, args, {
                signal: abortRef.current?.signal ?? new AbortController().signal,
                platform: inElectron ? 'electron' : 'web',
              })
            }
          />
        )}

        {activeTab === 'secops' && (
          <SecOpsPanel
            auditLog={auditLog}
            onClearAudit={() => {
              setAuditLog([]);
              persistAuditLog([]);
            }}
            onAudit={(entry) => globalThis.__jbDevHook?.logAudit(entry)}
          />
        )}

        {activeTab === 'protocols' && (
          <>
            <ProtocolsPanel
              protocols={protocols}
              onRun={(proto) => void handleSend(proto.prompt)}
              onAdd={(proto) => {
                setProtocols((prev) => {
                  const next = [...prev, proto];
                  persistProtocols(next);
                  return next;
                });
              }}
              onDelete={(id) => {
                setProtocols((prev) => {
                  const next = prev.filter((p) => p.id !== id);
                  persistProtocols(next);
                  return next;
                });
              }}
            />
            <MacroPanel
              macros={macros}
              isElectron={inElectron}
              onSave={(macro) => {
                setMacros((prev) => {
                  const next = [macro, ...prev];
                  persistMacros(next);
                  return next;
                });
                setAlertBanner(`Saved macro skill "${macro.name}".`);
              }}
              onDelete={(id) => {
                setMacros((prev) => {
                  const next = prev.filter((m) => m.id !== id);
                  persistMacros(next);
                  return next;
                });
              }}
              onReplay={(macro) => {
                void (async () => {
                  const res = await globalThis.__jbMacroHook?.run(macro.id);
                  setAlertBanner(res?.summary || `Macro "${macro.name}" completed.`);
                })();
              }}
            />
          </>
        )}

        {activeTab === 'tools' && (
          <ToolsPanel tools={registry.list()} isElectron={inElectron} />
        )}

        {activeTab === 'memory' && (
          <>
            <MemoryPanel
              memories={memories}
              onAdd={(key, value, category) => globalThis.__jbMemoryHook?.remember(key, value, category)}
              onDelete={(id) => {
                setMemories((prev) => {
                  const next = prev.filter((m) => m.id !== id);
                  persistMemories(next);
                  return next;
                });
                void window.jbElectron?.deleteMemory(id);
              }}
            />
            <QuickNotesPanel
              notes={notes}
              onAdd={(title, content) => globalThis.__jbNotesHook?.add(title, content)}
              onDelete={(id) => {
                setNotes((prev) => {
                  const next = prev.filter((n) => n.id !== id);
                  persistNotes(next);
                  return next;
                });
              }}
            />
          </>
        )}

        {activeTab === 'reminders' && (
          <RemindersPanel
            reminders={reminders}
            now={now}
            onAdd={(title, kind, delaySeconds) =>
              globalThis.__jbReminderHook?.add(title, kind, Date.now() + delaySeconds * 1000)
            }
            onToggle={(id) => {
              setReminders((prev) => {
                const next = prev.map((r) => (r.id === id ? { ...r, completed: !r.completed } : r));
                persistReminders(next);
                return next;
              });
            }}
            onDelete={(id) => {
              setReminders((prev) => {
                const next = prev.filter((r) => r.id !== id);
                persistReminders(next);
                return next;
              });
            }}
          />
        )}

        {activeTab === 'plugins' && (
          <PluginsPanel
            plugins={plugins}
            onToggle={(id) => {
              setPlugins((prev) => {
                const next = prev.map((p) => (p.id === id ? { ...p, enabled: !p.enabled } : p));
                persistPlugins(next);
                return next;
              });
            }}
            onAdd={(plugin) => {
              setPlugins((prev) => {
                const next = [plugin, ...prev];
                persistPlugins(next);
                return next;
              });
            }}
            onDelete={(id) => {
              setPlugins((prev) => {
                const next = prev.filter((p) => p.id !== id);
                persistPlugins(next);
                return next;
              });
            }}
          />
        )}

        {activeTab === 'settings' && (
          <SettingsPanel
            settings={settings}
            voices={voices}
            inElectron={inElectron}
            onUpdateSettings={updateSettings}
            onSaveProvider={handleSaveSetup}
            onWindowPreset={applyWindowPreset}
            onToggleMini={toggleMiniMode}
            onMinimizeWindow={() => window.jbElectron?.minimizeWindow()}
            onHideToTray={() => window.jbElectron?.closeWindow()}
            onQuitApp={() => window.jbElectron?.quitApp?.()}
          />
        )}
      </main>
      <JarvisScreenAura
        orbState={orbState}
        caption={
          isListening
            ? inputText || 'Speak now — tap button again to stop & send'
            : activeSpeechText || statusCaption
        }
        audioLevel={audioLevel}
      />
      {!inElectron && settings.floatingButtonEnabled !== false && (
        <FloatingAssistantButton
          orbState={orbState}
          isListening={isListening}
          isRunning={isRunning}
          activeSpeechText={activeSpeechText}
          lastReplyText={
            lastReplyText ||
            [...messages].reverse().find((m) => m.role === 'assistant')?.content ||
            ''
          }
          liveUserTranscript={inputText}
          onToggleListening={() => void toggleListening()}
          onStopSpeaking={stopSpeaking}
          onEmergencyStop={emergencyStop}
          onSendPrompt={(text) => void handleSend(text)}
          onCaptureScreen={() => void handleManualScreenshot()}
          onEnterMiniMode={toggleMiniMode}
          onNavigate={(tab) => setActiveTab(tab)}
          onHideButton={() => updateSettings({ floatingButtonEnabled: false })}
        />
      )}
      {inElectron && (
        <div
          className="jb-resize-grip fixed bottom-1 right-1 pointer-events-none z-40"
          aria-hidden="true"
        />
      )}
    </div>
  );
}

function TelemetryRow({ label, value, pct }: { label: string; value: string; pct: number }) {
  const clamped = Math.max(0, Math.min(100, pct));
  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between text-xs">
        <span className="text-slate-400">{label}</span>
        <span className="font-mono jb-tabular text-cyan-200">{value}</span>
      </div>
      <div className="h-1.5 w-full rounded-full bg-slate-900 overflow-hidden">
        <div
          className="h-full bg-gradient-to-r from-blue-500 to-cyan-300 transition-[transform] duration-300"
          style={{ width: `${clamped}%` }}
        />
      </div>
    </div>
  );
}
