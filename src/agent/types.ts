export type ProviderFormat = 'openai' | 'anthropic';

export type ProviderPresetId =
  | 'openai'
  | 'anthropic'
  | 'openrouter'
  | 'ollama'
  | 'custom';

export interface ProviderConfig {
  providerName: string;
  preset: ProviderPresetId;
  format: ProviderFormat;
  baseUrl: string;
  apiKey: string;
  model: string;
  supportsVision: boolean;
}

export type WindowSizePreset = 'compact' | 'standard' | 'large' | 'maximized';

export interface JBSettings {
  provider: ProviderConfig;
  safetyMode: 'ask_every' | 'smart_confirm' | 'autonomous';
  emergencyHotkey: string;
  summonHotkey: string;
  startOnBoot: boolean;
  alwaysOnTop: boolean;
  soundEnabled: boolean;
  wakeWordEnabled: boolean;
  wakeWord: string;
  voiceName: string;
  voiceRate: number;
  autoSpeak: boolean;
  userName: string;
  weatherCity: string;
  maxAgentSteps: number;
  uiScale?: number;
  windowOpacity?: number;
  windowPreset?: WindowSizePreset;
  floatingButtonEnabled?: boolean;
  setupCompleted: boolean;
}

export type OrbState = 'booting' | 'idle' | 'listening' | 'thinking' | 'speaking' | 'acting' | 'confirming' | 'stopped' | 'error';

export type RiskLevel = 'safe' | 'confirm' | 'dangerous';

export interface ToolPropertySchema {
  type: 'string' | 'number' | 'boolean' | 'object' | 'array';
  description: string;
  enum?: string[];
  default?: unknown;
}

export interface ToolInputSchema {
  type: 'object';
  properties: Record<string, ToolPropertySchema>;
  required?: string[];
}

export interface ToolExecutionContext {
  signal: AbortSignal;
  platform: 'electron' | 'web';
  displayScale?: number;
  monitorIndex?: number;
  workDir?: string;
  emitLog?: (message: string, level?: 'info' | 'warn' | 'error') => void;
}

export interface ToolResult {
  ok: boolean;
  summary: string;
  data?: unknown;
  imageBase64?: string;
  imageMimeType?: string;
  error?: string;
  simulated?: boolean;
}

export interface ToolDefinition {
  name: string;
  description: string;
  category: 'screen' | 'input' | 'apps' | 'shell' | 'files' | 'web' | 'system' | 'memory' | 'schedule' | 'plugin';
  riskLevel: RiskLevel;
  desktopOnly?: boolean;
  parameters: ToolInputSchema;
  execute: (args: Record<string, unknown>, ctx: ToolExecutionContext) => Promise<ToolResult>;
}

export interface ToolCallRequest {
  id: string;
  name: string;
  arguments: Record<string, unknown>;
}

export interface ChatImageAttachment {
  base64: string;
  mimeType: string;
  label?: string;
}

export interface AgentMessage {
  id: string;
  role: 'system' | 'user' | 'assistant' | 'tool';
  content: string;
  timestamp: number;
  images?: ChatImageAttachment[];
  toolCalls?: ToolCallRequest[];
  toolCallId?: string;
  toolName?: string;
}

export interface ActionLogEntry {
  id: string;
  timestamp: number;
  toolName: string;
  args: Record<string, unknown>;
  risk: RiskLevel;
  status: 'pending' | 'approved' | 'denied' | 'running' | 'success' | 'error' | 'aborted';
  summary: string;
  durationMs?: number;
}

export interface AgentTaskStep {
  id: string;
  label: string;
  status: 'pending' | 'active' | 'done' | 'failed';
  detail?: string;
}

export interface PendingConfirmation {
  id: string;
  toolCall: ToolCallRequest;
  risk: RiskLevel;
  reason: string;
  preview?: string;
}

export interface ReminderItem {
  id: string;
  title: string;
  kind: 'reminder' | 'timer' | 'alarm';
  dueAt: number;
  createdAt: number;
  completed: boolean;
  repeatCron?: string;
}

export interface MemoryEntry {
  id: string;
  key: string;
  value: string;
  category: 'profile' | 'preference' | 'fact' | 'conversation';
  updatedAt: number;
}

export interface PluginDefinition {
  id: string;
  name: string;
  description: string;
  version: string;
  enabled: boolean;
  endpointUrl?: string;
  method?: 'GET' | 'POST';
  parameters: ToolInputSchema;
  riskLevel: RiskLevel;
}

export interface SystemStats {
  cpuPercent: number;
  cpuCores: number;
  cpuModel: string;
  ramUsedGb: number;
  ramTotalGb: number;
  ramPercent: number;
  gpuName: string;
  gpuPercent: number | null;
  batteryPercent: number | null;
  batteryCharging: boolean | null;
  diskUsedPercent?: number | null;
  networkStatus: string;
  networkDownMbps: number | null;
  uptimeSeconds: number;
  platform: string;
  hostname: string;
  activeWindow: string;
  runtimeMode: 'electron' | 'web';
}

export interface ProtocolRoutine {
  id: string;
  name: string;
  triggerPhrase: string;
  description: string;
  prompt: string;
  builtIn?: boolean;
}

export interface QuickNote {
  id: string;
  title: string;
  content: string;
  createdAt: number;
}

export interface UIElementNode {
  markId: number;
  name: string;
  controlType: string;
  automationId: string;
  x: number;
  y: number;
  width: number;
  height: number;
  centerX: number;
  centerY: number;
  enabled: boolean;
}

export interface MacroStep {
  id: string;
  type: 'click' | 'double_click' | 'type_text' | 'hotkey' | 'wait' | 'ui_click';
  label: string;
  args: Record<string, unknown>;
  delayMs: number;
}

export interface MacroSkill {
  id: string;
  name: string;
  description: string;
  triggerPhrase: string;
  steps: MacroStep[];
  createdAt: number;
}

export interface WeatherInfo {
  city: string;
  temperatureC: number;
  condition: string;
  humidity: number;
  windKmh: number;
  updatedAt: number;
}

export interface LLMChatResponse {
  content: string;
  toolCalls: ToolCallRequest[];
  modelUsed: string;
  usage?: {
    promptTokens?: number;
    completionTokens?: number;
  };
}

export interface ConnectionTestResult {
  ok: boolean;
  latencyMs: number;
  model: string;
  reply?: string;
  error?: string;
}

export type AgentEvent =
  | { type: 'step'; step: AgentTaskStep }
  | { type: 'thinking'; message: string }
  | { type: 'log'; entry: ActionLogEntry }
  | { type: 'confirm_required'; request: PendingConfirmation }
  | { type: 'assistant_message'; content: string; modelUsed?: string }
  | { type: 'screenshot'; base64: string; mimeType: string; somElements?: UIElementNode[] }
  | { type: 'done'; summary: string }
  | { type: 'aborted'; reason: string }
  | { type: 'error'; message: string };

export type DevFrontendStack = 'react-vite' | 'nextjs';
export type DevBackendStack = 'express' | 'fastapi' | 'none';
export type DevDatabaseStack = 'sqlite' | 'postgres' | 'mongodb' | 'none';

export interface DevProjectConfig {
  projectName: string;
  description: string;
  frontend: DevFrontendStack;
  backend: DevBackendStack;
  database: DevDatabaseStack;
  platform?: 'vercel' | 'netlify' | 'github' | 'supabase' | 'firebase';
}

export interface GeneratedProjectFile {
  path: string;
  content: string;
  language: string;
  previousContent?: string;
}

export interface BackgroundCodingTask {
  id: string;
  title: string;
  projectName: string;
  status: 'queued' | 'running' | 'review' | 'approved' | 'failed';
  progressPct: number;
  summary: string;
  files: GeneratedProjectFile[];
  testResult?: { passed: boolean; output: string };
  createdAt: number;
  updatedAt: number;
}

export interface SecretFinding {
  id: string;
  rule: string;
  severity: 'high' | 'medium' | 'low';
  filePath: string;
  line: number;
  preview: string;
}

export interface BugBountyReportDraft {
  title: string;
  target: string;
  severity: 'critical' | 'high' | 'medium' | 'low' | 'info';
  summary: string;
  stepsToReproduce: string;
  impact: string;
  remediation: string;
}

export interface AuditLogEntry {
  id: string;
  timestamp: number;
  category: 'dev' | 'deploy' | 'database' | 'git' | 'secrets' | 'migration' | 'safety';
  action: string;
  target: string;
  status: 'completed' | 'approved' | 'denied' | 'blocked' | 'error';
  detail: string;
}
