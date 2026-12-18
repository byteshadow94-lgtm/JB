import { useState } from 'react';
import { CheckCircle2, Eye, EyeOff, Loader2, ShieldCheck, AlertTriangle } from 'lucide-react';
import type { ConnectionTestResult, ProviderConfig, ProviderPresetId } from '../../agent/types';
import { PROVIDER_PRESETS, isElectronRuntime } from '../storage';
import { ArcReactorOrb } from './ArcReactorOrb';
import { WindowControls } from './WindowControls';

interface SetupScreenProps {
  initialProvider: ProviderConfig;
  initialUserName: string;
  initialWeatherCity: string;
  mode: 'first-run' | 'settings';
  onSave: (provider: ProviderConfig, userName: string, weatherCity: string) => Promise<void>;
  onSkipToHud?: () => void;
}

export function SetupScreen({
  initialProvider,
  initialUserName,
  initialWeatherCity,
  mode,
  onSave,
  onSkipToHud,
}: SetupScreenProps) {
  const [provider, setProvider] = useState<ProviderConfig>(initialProvider);
  const [userName, setUserName] = useState(initialUserName);
  const [weatherCity, setWeatherCity] = useState(initialWeatherCity || 'London');
  const [showKey, setShowKey] = useState(false);
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState<ConnectionTestResult | null>(null);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const inElectron = isElectronRuntime();

  const applyPreset = (preset: ProviderPresetId) => {
    const info = PROVIDER_PRESETS[preset];
    setProvider((prev) => ({
      ...prev,
      preset,
      providerName: info.label,
      format: info.format,
      baseUrl: info.baseUrl,
      model: info.defaultModel || prev.model,
      supportsVision: info.supportsVision,
    }));
    setTestResult(null);
    setFormError(null);
  };

  const handleTest = async () => {
    setFormError(null);
    if (!provider.baseUrl.trim() || !provider.model.trim()) {
      setFormError('Enter both a Base URL and a model name before testing.');
      return;
    }
    setTesting(true);
    setTestResult(null);
    try {
      const data = window.jbElectron?.llmTest
        ? await window.jbElectron.llmTest(provider)
        : ((await (
            await fetch('/api/llm/test', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify(provider),
            })
          ).json()) as ConnectionTestResult);
      setTestResult(data);
    } catch (err) {
      setTestResult({
        ok: false,
        latencyMs: 0,
        model: provider.model,
        error: err instanceof Error ? err.message : 'Unable to reach connection test endpoint.',
      });
    } finally {
      setTesting(false);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    if (!provider.providerName.trim() || !provider.baseUrl.trim() || !provider.model.trim()) {
      setFormError('Provider name, Base URL, and Model name are required.');
      return;
    }
    setSaving(true);
    try {
      await onSave(provider, userName.trim(), weatherCity.trim() || 'London');
    } finally {
      setSaving(false);
    }
  };

  const presetKeys = Object.keys(PROVIDER_PRESETS) as ProviderPresetId[];

  const hasNativeControls = Boolean(inElectron && window.jbElectron?.hasNativeWindowControls);

  return (
    <div
      className={
        mode === 'first-run'
          ? 'min-h-screen w-full jb-grid-bg flex flex-col pt-14'
          : 'w-full'
      }
    >
      {mode === 'first-run' && (
        <header
          className={`jb-drag fixed top-0 inset-x-0 z-30 h-14 px-5 flex items-center justify-between border-b border-cyan-400/15 bg-[#05080f]/88 backdrop-blur-md ${
            hasNativeControls ? 'pr-[144px]' : 'pr-1'
          }`}
        >
          <span
            className="text-sm font-semibold tracking-[0.22em] text-cyan-200 select-none"
            style={{ fontFamily: 'Orbitron, sans-serif' }}
          >
            JB
          </span>
          <WindowControls onFallbackClose={onSkipToHud} />
        </header>
      )}
      <div className={mode === 'first-run' ? 'flex-1 flex items-center justify-center p-4 md:p-8' : 'w-full'}>
      <div
        className={
          mode === 'first-run'
            ? 'w-full max-w-4xl grid grid-cols-1 lg:grid-cols-12 jb-panel-strong rounded-xl overflow-hidden shadow-2xl shadow-cyan-950/30'
            : 'w-full space-y-5'
        }
      >
        {mode === 'first-run' && (
          <div className="lg:col-span-5 p-8 flex flex-col justify-between bg-slate-950/45 border-b lg:border-b-0 lg:border-r border-cyan-400/15">
            <div>
              <p
                className="text-xl font-semibold tracking-[0.2em] text-cyan-200"
                style={{ fontFamily: 'Orbitron, sans-serif' }}
              >
                JB
              </p>
              <h1 className="mt-4 text-2xl md:text-3xl font-semibold text-slate-100 leading-tight text-balance">
                Configure your AI provider
              </h1>
              <p className="mt-3 text-base text-slate-300 leading-relaxed">
                Connect OpenAI, Anthropic, OpenRouter, Ollama, or any OpenAI-compatible endpoint with optional vision support for screen inspection.
              </p>
            </div>

            <div className="my-6 flex justify-center">
              <ArcReactorOrb state={testing ? 'thinking' : testResult?.ok ? 'acting' : 'idle'} size={172} />
            </div>

            <div className="flex items-start gap-2.5 text-sm text-slate-400">
              <ShieldCheck className="w-4 h-4 text-cyan-400 shrink-0 mt-0.5" />
              <span>
                {inElectron
                  ? 'API keys are encrypted locally on your PC using Electron safeStorage.'
                  : 'In web preview, requests proxy through the local server without logging keys. Desktop Electron mode encrypts keys with safeStorage.'}
              </span>
            </div>
          </div>
        )}

        <form
          onSubmit={handleSave}
          className={mode === 'first-run' ? 'lg:col-span-7 p-6 md:p-8 space-y-5' : 'space-y-5'}
        >
          <div>
            <span className="block text-xs font-medium text-slate-400 mb-2">Provider preset</span>
            <div className="flex flex-wrap gap-1.5">
              {presetKeys.map((key) => {
                const active = provider.preset === key;
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => applyPreset(key)}
                    className={`px-3 py-1.5 text-sm rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer border ${
                      active
                        ? 'bg-cyan-500/20 text-cyan-100 border-cyan-400/50'
                        : 'bg-slate-900/60 text-slate-300 border-slate-700/70 hover:border-cyan-400/35 hover:text-slate-100'
                    }`}
                  >
                    {PROVIDER_PRESETS[key].label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <label className="block">
              <span className="block text-xs font-medium text-slate-400 mb-1.5">Provider name</span>
              <input
                type="text"
                value={provider.providerName}
                onChange={(e) => setProvider((p) => ({ ...p, providerName: e.target.value }))}
                placeholder="OpenAI"
                className="w-full px-3.5 py-2.5 text-base rounded-lg bg-slate-950/70 border border-slate-700/80 text-slate-100 placeholder-slate-500 focus:outline-none focus:border-cyan-400"
              />
            </label>

            <label className="block">
              <span className="block text-xs font-medium text-slate-400 mb-1.5">API format</span>
              <select
                value={provider.format}
                onChange={(e) =>
                  setProvider((p) => ({
                    ...p,
                    format: e.target.value === 'anthropic' ? 'anthropic' : 'openai',
                  }))
                }
                className="w-full px-3.5 py-2.5 text-base rounded-lg bg-slate-950/70 border border-slate-700/80 text-slate-100 focus:outline-none focus:border-cyan-400"
              >
                <option value="openai">OpenAI-compatible (/chat/completions)</option>
                <option value="anthropic">Anthropic (/v1/messages)</option>
              </select>
            </label>
          </div>

          <label className="block">
            <span className="block text-xs font-medium text-slate-400 mb-1.5">Base URL</span>
            <input
              type="url"
              value={provider.baseUrl}
              onChange={(e) => setProvider((p) => ({ ...p, baseUrl: e.target.value }))}
              placeholder="https://api.openai.com/v1"
              className="w-full px-3.5 py-2.5 text-sm font-mono rounded-lg bg-slate-950/70 border border-slate-700/80 text-slate-100 placeholder-slate-500 focus:outline-none focus:border-cyan-400"
            />
          </label>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <label className="block">
              <span className="block text-xs font-medium text-slate-400 mb-1.5">Model name</span>
              <input
                type="text"
                value={provider.model}
                onChange={(e) => setProvider((p) => ({ ...p, model: e.target.value }))}
                placeholder="gpt-4o-mini"
                className="w-full px-3.5 py-2.5 text-sm font-mono rounded-lg bg-slate-950/70 border border-slate-700/80 text-slate-100 placeholder-slate-500 focus:outline-none focus:border-cyan-400"
              />
            </label>

            <label className="block">
              <span className="block text-xs font-medium text-slate-400 mb-1.5">
                API key {provider.preset === 'ollama' ? '(optional)' : ''}
              </span>
              <div className="relative">
                <input
                  type={showKey ? 'text' : 'password'}
                  value={provider.apiKey}
                  onChange={(e) => setProvider((p) => ({ ...p, apiKey: e.target.value }))}
                  placeholder={provider.preset === 'ollama' ? 'Not required locally' : 'Enter API key'}
                  autoComplete="off"
                  className="w-full pl-3.5 pr-10 py-2.5 text-sm font-mono rounded-lg bg-slate-950/70 border border-slate-700/80 text-slate-100 placeholder-slate-500 focus:outline-none focus:border-cyan-400"
                />
                <button
                  type="button"
                  onClick={() => setShowKey((s) => !s)}
                  aria-label={showKey ? 'Hide API key' : 'Show API key'}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-cyan-300 cursor-pointer"
                >
                  {showKey ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </label>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <label className="block">
              <span className="block text-xs font-medium text-slate-400 mb-1.5">Your name</span>
              <input
                type="text"
                value={userName}
                onChange={(e) => setUserName(e.target.value)}
                placeholder="How JB should address you"
                className="w-full px-3.5 py-2.5 text-base rounded-lg bg-slate-950/70 border border-slate-700/80 text-slate-100 placeholder-slate-500 focus:outline-none focus:border-cyan-400"
              />
            </label>

            <label className="block">
              <span className="block text-xs font-medium text-slate-400 mb-1.5">Weather city</span>
              <input
                type="text"
                value={weatherCity}
                onChange={(e) => setWeatherCity(e.target.value)}
                placeholder="London"
                className="w-full px-3.5 py-2.5 text-base rounded-lg bg-slate-950/70 border border-slate-700/80 text-slate-100 placeholder-slate-500 focus:outline-none focus:border-cyan-400"
              />
            </label>
          </div>

          <label className="flex items-center gap-3 text-sm text-slate-300 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={provider.supportsVision}
              onChange={(e) => setProvider((p) => ({ ...p, supportsVision: e.target.checked }))}
              className="w-4 h-4 accent-cyan-400"
            />
            <span>Enable vision input (attach captured screenshots to LLM turns)</span>
          </label>

          {formError && (
            <div className="flex items-start gap-2.5 p-3 rounded-lg bg-rose-950/40 border border-rose-500/35 text-sm text-rose-200">
              <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
              <span>{formError}</span>
            </div>
          )}

          {testResult && (
            <div
              className={`flex items-start gap-2.5 p-3 rounded-lg border text-sm ${
                testResult.ok
                  ? 'bg-emerald-950/35 border-emerald-500/35 text-emerald-200'
                  : 'bg-rose-950/40 border-rose-500/35 text-rose-200'
              }`}
            >
              {testResult.ok ? (
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
              ) : (
                <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
              )}
              <div className="min-w-0">
                <p className="font-medium">
                  {testResult.ok
                    ? `Connection succeeded · ${testResult.latencyMs} ms · ${testResult.model}`
                    : `Connection failed · ${testResult.latencyMs} ms`}
                </p>
                <p className="text-xs opacity-90 mt-0.5 break-words">
                  {testResult.ok ? testResult.reply : testResult.error}
                </p>
              </div>
            </div>
          )}

          <div className="flex flex-wrap items-center gap-3 pt-2">
            <button
              type="button"
              onClick={handleTest}
              disabled={testing}
              className="px-4 py-2.5 text-sm font-medium rounded-lg border border-cyan-400/40 text-cyan-200 hover:bg-cyan-500/15 transition-colors flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60"
            >
              {testing && <Loader2 className="w-4 h-4 animate-spin" />}
              Test Connection
            </button>

            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2.5 text-sm font-semibold rounded-lg bg-cyan-500 text-slate-950 hover:bg-cyan-400 transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60"
            >
              {mode === 'first-run' ? 'Save and Launch JB' : 'Save Settings'}
            </button>

            {mode === 'first-run' && onSkipToHud && (
              <button
                type="button"
                onClick={onSkipToHud}
                className="ml-auto text-sm text-slate-400 hover:text-cyan-200 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Explore HUD first
              </button>
            )}
          </div>
        </form>
      </div>
      </div>
    </div>
  );
}
