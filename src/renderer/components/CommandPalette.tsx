import { useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { Search, CornerDownLeft } from 'lucide-react';

export interface PaletteCommand {
  id: string;
  label: string;
  hint: string;
  group: 'Protocol' | 'Action' | 'Navigate';
  run: () => void;
}

export function CommandPalette({
  commands,
  onClose,
}: {
  commands: PaletteCommand[];
  onClose: () => void;
}) {
  const [query, setQuery] = useState('');
  const [selected, setSelected] = useState(0);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return commands;
    return commands.filter(
      (c) =>
        c.label.toLowerCase().includes(q) ||
        c.hint.toLowerCase().includes(q) ||
        c.group.toLowerCase().includes(q)
    );
  }, [commands, query]);

  useEffect(() => {
    setSelected(0);
  }, [query]);

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      onClose();
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      setSelected((s) => (filtered.length ? (s + 1) % filtered.length : 0));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setSelected((s) => (filtered.length ? (s - 1 + filtered.length) % filtered.length : 0));
    } else if (e.key === 'Enter' && filtered[selected]) {
      e.preventDefault();
      filtered[selected].run();
      onClose();
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center pt-[14vh] bg-slate-950/70 backdrop-blur-sm px-4"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.97, y: -6 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={{ duration: 0.14 }}
        className="w-full max-w-xl jb-panel-strong rounded-xl overflow-hidden shadow-2xl shadow-cyan-950/40"
      >
        <div className="flex items-center gap-3 px-4 py-3 border-b border-cyan-400/15">
          <Search className="w-4 h-4 text-cyan-300 shrink-0" />
          <input
            ref={inputRef}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Run a protocol, tool, or jump to a panel..."
            className="flex-1 bg-transparent text-base text-slate-100 placeholder-slate-500 focus:outline-none"
          />
          <span className="text-xs font-mono text-slate-500">ESC</span>
        </div>

        <div className="max-h-80 overflow-y-auto py-1.5 jb-scroll">
          {filtered.length === 0 ? (
            <p className="px-4 py-6 text-center text-sm text-slate-400">No matching commands.</p>
          ) : (
            filtered.map((cmd, idx) => (
              <button
                key={cmd.id}
                type="button"
                onMouseEnter={() => setSelected(idx)}
                onClick={() => {
                  cmd.run();
                  onClose();
                }}
                className={`w-full px-4 py-2.5 flex items-center justify-between gap-3 text-left cursor-pointer transition-colors ${
                  idx === selected ? 'bg-cyan-500/15 text-cyan-100' : 'text-slate-200 hover:bg-slate-800/60'
                }`}
              >
                <div className="min-w-0">
                  <p className="text-sm font-medium truncate">{cmd.label}</p>
                  <p className="text-xs text-slate-400 truncate">
                    {cmd.group} · {cmd.hint}
                  </p>
                </div>
                {idx === selected && <CornerDownLeft className="w-3.5 h-3.5 text-cyan-300 shrink-0" />}
              </button>
            ))
          )}
        </div>
      </motion.div>
    </div>
  );
}
