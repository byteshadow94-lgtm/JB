import { useEffect, useRef, useState } from 'react';
import { Circle, Play, Plus, Square, Trash2 } from 'lucide-react';
import type { MacroSkill, MacroStep } from '../../agent/types';

export function MacroPanel({
  macros,
  isElectron,
  onSave,
  onDelete,
  onReplay,
}: {
  macros: MacroSkill[];
  isElectron: boolean;
  onSave: (macro: MacroSkill) => void;
  onDelete: (id: string) => void;
  onReplay: (macro: MacroSkill) => void;
}) {
  const [name, setName] = useState('');
  const [triggerPhrase, setTriggerPhrase] = useState('');
  const [description, setDescription] = useState('');
  const [steps, setSteps] = useState<MacroStep[]>([]);
  const [isRecording, setIsRecording] = useState(false);

  // Manual step builder
  const [stepType, setStepType] = useState<MacroStep['type']>('ui_click');
  const [stepTarget, setStepTarget] = useState('');
  const [stepDelay, setStepDelay] = useState('300');

  const lastEventTsRef = useRef<number>(Date.now());
  const textBufferRef = useRef<string>('');
  const bufferFlushRef = useRef<number>(0);

  // Record in-window keyboard shortcuts, typing, and click coordinates while armed
  useEffect(() => {
    if (!isRecording) return;
    lastEventTsRef.current = Date.now();

    const flushText = () => {
      if (!textBufferRef.current) return;
      const buffered = textBufferRef.current;
      textBufferRef.current = '';
      setSteps((prev) => [
        ...prev,
        {
          id: `st_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
          type: 'type_text',
          label: `Type "${buffered.slice(0, 28)}"`,
          args: { text: buffered },
          delayMs: 250,
        },
      ]);
    };

    const onKeyDown = (e: KeyboardEvent) => {
      // Ignore keys pressed directly inside the macro panel control inputs
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

      const now = Date.now();
      const delay = Math.min(3000, Math.max(80, now - lastEventTsRef.current));
      lastEventTsRef.current = now;

      if (e.ctrlKey || e.altKey || e.metaKey || ['Enter', 'Tab', 'Escape'].includes(e.key)) {
        flushText();
        const combo = [
          e.ctrlKey ? 'ctrl' : '',
          e.altKey ? 'alt' : '',
          e.shiftKey ? 'shift' : '',
          e.metaKey ? 'win' : '',
          e.key.toLowerCase(),
        ]
          .filter(Boolean)
          .join('+');
        setSteps((prev) => [
          ...prev,
          {
            id: `st_${now}_${Math.random().toString(36).slice(2, 5)}`,
            type: 'hotkey',
            label: `Hotkey ${combo}`,
            args: { keys: combo },
            delayMs: delay,
          },
        ]);
      } else if (e.key.length === 1) {
        textBufferRef.current += e.key;
        window.clearTimeout(bufferFlushRef.current);
        bufferFlushRef.current = window.setTimeout(flushText, 650);
      }
    };

    const onClick = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null;
      if (target?.closest('[data-macro-recorder-ui="true"]')) return;
      flushText();
      const now = Date.now();
      const delay = Math.min(3000, Math.max(80, now - lastEventTsRef.current));
      lastEventTsRef.current = now;
      setSteps((prev) => [
        ...prev,
        {
          id: `st_${now}_${Math.random().toString(36).slice(2, 5)}`,
          type: 'click',
          label: `Click (${Math.round(e.screenX)}, ${Math.round(e.screenY)})`,
          args: { x: Math.round(e.screenX), y: Math.round(e.screenY) },
          delayMs: delay,
        },
      ]);
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('click', onClick);
    return () => {
      window.clearTimeout(bufferFlushRef.current);
      flushText();
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('click', onClick);
    };
  }, [isRecording]);

  const addManualStep = () => {
    const raw = stepTarget.trim();
    const delayMs = Math.max(50, Math.min(10000, Number(stepDelay) || 300));
    let args: Record<string, unknown> = {};
    let label = '';

    if (stepType === 'ui_click') {
      if (!raw) return;
      args = { name: raw };
      label = `UI Click "${raw}"`;
    } else if (stepType === 'type_text') {
      if (!raw) return;
      args = { text: raw };
      label = `Type "${raw.slice(0, 32)}"`;
    } else if (stepType === 'hotkey') {
      if (!raw) return;
      args = { keys: raw };
      label = `Hotkey ${raw}`;
    } else if (stepType === 'click' || stepType === 'double_click') {
      const [xs, ys] = raw.split(',').map((s) => Number(s.trim()));
      if (!Number.isFinite(xs) || !Number.isFinite(ys)) return;
      args = { x: Math.round(xs), y: Math.round(ys) };
      label = `${stepType === 'double_click' ? 'Double-click' : 'Click'} (${Math.round(xs)}, ${Math.round(ys)})`;
    } else {
      args = { ms: delayMs };
      label = `Wait ${delayMs}ms`;
    }

    setSteps((prev) => [
      ...prev,
      {
        id: `st_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
        type: stepType,
        label,
        args,
        delayMs,
      },
    ]);
    setStepTarget('');
  };

  const saveSkill = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || steps.length === 0) return;
    onSave({
      id: `macro_${Date.now()}`,
      name: name.trim(),
      description: description.trim() || `${steps.length}-step recorded macro`,
      triggerPhrase: (triggerPhrase.trim() || name.trim()).toLowerCase(),
      steps,
      createdAt: Date.now(),
    });
    setName('');
    setTriggerPhrase('');
    setDescription('');
    setSteps([]);
    setIsRecording(false);
  };

  return (
    <div data-macro-recorder-ui="true" className="jb-panel rounded-xl p-6 max-w-4xl mx-auto space-y-6 mt-5">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h2 className="text-xl font-semibold text-slate-100">Macro Recorder & Skills</h2>
          <p className="text-sm text-slate-400 mt-1">
            Record click, hotkey, typing, or UI Automation steps, save them as named skills, and replay anytime
            {isElectron ? ' natively across Windows.' : ' (native replay runs in Electron desktop mode).'}
          </p>
        </div>

        <button
          type="button"
          onClick={() => setIsRecording((r) => !r)}
          className={`px-3.5 py-2 text-xs font-semibold rounded-lg border transition-colors flex items-center gap-1.5 whitespace-nowrap cursor-pointer ${
            isRecording
              ? 'bg-rose-500/20 border-rose-400/60 text-rose-200'
              : 'bg-cyan-500/15 border-cyan-400/45 text-cyan-100 hover:bg-cyan-500/25'
          }`}
        >
          {isRecording ? <Square className="w-3.5 h-3.5" /> : <Circle className="w-3.5 h-3.5" />}
          {isRecording ? 'Stop Recording' : 'Record Actions'}
        </button>
      </div>

      {isRecording && (
        <p className="text-xs text-amber-200">
          Recording armed: clicks, hotkeys, and typing inside this window are captured below. Click Stop Recording when finished.
        </p>
      )}

      {/* Manual step builder */}
      <div className="grid grid-cols-1 md:grid-cols-12 gap-2.5 pt-3 border-t border-slate-800/80">
        <select
          value={stepType}
          onChange={(e) => setStepType(e.target.value as MacroStep['type'])}
          className="md:col-span-3 px-3 py-2 text-xs rounded-lg bg-slate-950/70 border border-slate-700/80 text-slate-100 focus:outline-none focus:border-cyan-400"
        >
          <option value="ui_click">UI Click (by name)</option>
          <option value="click">Click (x,y)</option>
          <option value="double_click">Double-click (x,y)</option>
          <option value="type_text">Type text</option>
          <option value="hotkey">Hotkey combo</option>
          <option value="wait">Wait (ms)</option>
        </select>

        <input
          value={stepTarget}
          onChange={(e) => setStepTarget(e.target.value)}
          disabled={stepType === 'wait'}
          placeholder={
            stepType === 'ui_click'
              ? 'Button label (e.g. Save)'
              : stepType === 'hotkey'
                ? 'e.g. ctrl+s'
                : stepType === 'type_text'
                  ? 'Text to type'
                  : stepType === 'wait'
                    ? 'Delay in ms ->'
                    : 'x, y (e.g. 640, 360)'
          }
          className="md:col-span-5 px-3 py-2 text-xs rounded-lg bg-slate-950/70 border border-slate-700/80 text-slate-100 placeholder-slate-500 focus:outline-none focus:border-cyan-400 disabled:opacity-50"
        />

        <input
          type="number"
          min="50"
          step="50"
          value={stepDelay}
          onChange={(e) => setStepDelay(e.target.value)}
          placeholder="Delay ms"
          className="md:col-span-2 px-3 py-2 text-xs font-mono rounded-lg bg-slate-950/70 border border-slate-700/80 text-slate-100 focus:outline-none focus:border-cyan-400"
        />

        <button
          type="button"
          onClick={addManualStep}
          className="md:col-span-2 px-3 py-2 text-xs font-medium rounded-lg border border-cyan-400/35 text-cyan-100 hover:bg-cyan-500/15 flex items-center justify-center gap-1 whitespace-nowrap cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5" />
          Add Step
        </button>
      </div>

      {/* Captured step queue */}
      {steps.length > 0 && (
        <div className="space-y-3 pt-2">
          <div className="divide-y divide-slate-800/70 max-h-48 overflow-y-auto jb-scroll">
            {steps.map((st, idx) => (
              <div key={st.id} className="py-2 flex items-center justify-between gap-3 text-xs">
                <div className="min-w-0 truncate">
                  <span className="font-mono text-cyan-300 mr-2">{idx + 1}.</span>
                  <span className="text-slate-100">{st.label}</span>
                  <span className="text-slate-500 ml-2 font-mono">{st.delayMs}ms</span>
                </div>
                <button
                  type="button"
                  onClick={() => setSteps((prev) => prev.filter((item) => item.id !== st.id))}
                  aria-label="Remove step"
                  className="text-slate-500 hover:text-rose-400 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>

          <form onSubmit={saveSkill} className="grid grid-cols-1 md:grid-cols-12 gap-2.5 pt-2 border-t border-slate-800/80">
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Macro skill name"
              className="md:col-span-3 px-3 py-2 text-xs rounded-lg bg-slate-950/70 border border-slate-700/80 text-slate-100 placeholder-slate-500 focus:outline-none focus:border-cyan-400"
            />
            <input
              value={triggerPhrase}
              onChange={(e) => setTriggerPhrase(e.target.value)}
              placeholder="Trigger phrase"
              className="md:col-span-3 px-3 py-2 text-xs rounded-lg bg-slate-950/70 border border-slate-700/80 text-slate-100 placeholder-slate-500 focus:outline-none focus:border-cyan-400"
            />
            <input
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Short description"
              className="md:col-span-4 px-3 py-2 text-xs rounded-lg bg-slate-950/70 border border-slate-700/80 text-slate-100 placeholder-slate-500 focus:outline-none focus:border-cyan-400"
            />
            <button
              type="submit"
              className="md:col-span-2 px-3 py-2 text-xs font-semibold rounded-lg bg-cyan-500 text-slate-950 hover:bg-cyan-400 whitespace-nowrap cursor-pointer"
            >
              Save Skill
            </button>
          </form>
        </div>
      )}

      {/* Saved macros list */}
      <div className="divide-y divide-slate-800/80 pt-2 border-t border-slate-800/80">
        {macros.length === 0 ? (
          <p className="py-6 text-center text-sm text-slate-400">
            No saved macros yet. Record or add steps above to build reusable automation skills.
          </p>
        ) : (
          macros.map((macro) => (
            <div key={macro.id} className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="text-base font-medium text-cyan-100">
                  {macro.name}
                  <span className="ml-2 text-xs font-mono font-normal text-slate-400">
                    “{macro.triggerPhrase}” · {macro.steps.length} step{macro.steps.length === 1 ? '' : 's'}
                  </span>
                </p>
                <p className="text-sm text-slate-400 mt-0.5">{macro.description}</p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => onReplay(macro)}
                  className="px-3.5 py-1.5 text-xs font-semibold rounded-lg bg-cyan-500 text-slate-950 hover:bg-cyan-400 transition-colors flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
                >
                  <Play className="w-3.5 h-3.5" />
                  Replay
                </button>
                <button
                  type="button"
                  onClick={() => onDelete(macro.id)}
                  aria-label={`Delete macro ${macro.name}`}
                  className="p-2 text-slate-500 hover:text-rose-400 cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
