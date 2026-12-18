import { ShieldAlert, OctagonX } from 'lucide-react';
import { motion } from 'framer-motion';
import type { PendingConfirmation } from '../../agent/types';

interface SafetyModalProps {
  request: PendingConfirmation;
  onDecision: (approved: boolean) => void;
  onEmergencyStop: () => void;
}

export function SafetyModal({ request, onDecision, onEmergencyStop }: SafetyModalProps) {
  const isDangerous = request.risk === 'dangerous';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 backdrop-blur-sm p-4">
      <motion.div
        initial={{ opacity: 0, scale: 0.96, y: 8 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
        className={`w-full max-w-lg rounded-xl jb-panel-strong p-6 ${
          isDangerous ? 'border-rose-500/50' : 'border-amber-400/45'
        }`}
      >
        <div className="flex items-start gap-3">
          <ShieldAlert
            className={`w-5 h-5 shrink-0 mt-0.5 ${isDangerous ? 'text-rose-400' : 'text-amber-400'}`}
          />
          <div className="min-w-0">
            <h2 className="text-lg font-semibold text-slate-100">
              {isDangerous ? 'High-risk action approval required' : 'Confirm agent action'}
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Tool: <span className="font-mono text-slate-200">{request.toolCall.name}</span>
              <span className="mx-2" aria-hidden="true">·</span>
              Risk: <span className={isDangerous ? 'text-rose-300' : 'text-amber-300'}>{request.risk}</span>
            </p>
          </div>
        </div>

        <p className="mt-4 text-base text-slate-200 leading-relaxed">{request.reason}</p>

        {request.preview && (
          <pre className="mt-3 p-3 rounded-lg bg-slate-950/80 border border-slate-800 text-xs font-mono text-cyan-100 overflow-x-auto max-h-48 jb-scroll">
            {request.preview}
          </pre>
        )}

        <div className="mt-6 flex flex-wrap items-center justify-end gap-2.5">
          <button
            type="button"
            onClick={onEmergencyStop}
            className="mr-auto px-3 py-2 text-sm font-medium rounded-lg border border-rose-500/40 text-rose-300 hover:bg-rose-500/15 transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <OctagonX className="w-4 h-4" />
            Stop Agent
          </button>

          <button
            type="button"
            onClick={() => onDecision(false)}
            className="px-4 py-2 text-sm font-medium rounded-lg border border-slate-700 text-slate-200 hover:bg-slate-800/80 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Deny
          </button>

          <button
            type="button"
            onClick={() => onDecision(true)}
            className={`px-4 py-2 text-sm font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              isDangerous
                ? 'bg-rose-500 text-white hover:bg-rose-400'
                : 'bg-cyan-500 text-slate-950 hover:bg-cyan-400'
            }`}
          >
            Approve Action
          </button>
        </div>
      </motion.div>
    </div>
  );
}
