import { useMemo, useState } from 'react';
import { Check, Copy, Download, FileText, ShieldAlert, Trash2 } from 'lucide-react';
import type { AuditLogEntry, BugBountyReportDraft, SecretFinding } from '../../agent/types';
import { formatBugBountyMarkdown } from '../../dev/projectTemplates';
import { scanTextForSecrets } from '../../dev/secretScanner';

export function SecOpsPanel({
  auditLog,
  onClearAudit,
  onAudit,
}: {
  auditLog: AuditLogEntry[];
  onClearAudit: () => void;
  onAudit: (entry: Omit<AuditLogEntry, 'id' | 'timestamp'>) => void;
}) {
  // Defensive code secrets scanner
  const [scanInput, setScanInput] = useState('');
  const [secretFindings, setSecretFindings] = useState<SecretFinding[]>([]);
  const [scanRan, setScanRan] = useState(false);

  // Report formatter (user enters their own findings)
  const [draft, setDraft] = useState<BugBountyReportDraft>({
    title: '',
    target: '',
    severity: 'medium',
    summary: '',
    stepsToReproduce: '',
    impact: '',
    remediation: '',
  });
  const [copied, setCopied] = useState(false);

  // Audit filter
  const [auditFilter, setAuditFilter] = useState<string>('all');

  const markdownOutput = useMemo(() => formatBugBountyMarkdown(draft), [draft]);

  const filteredAudit = useMemo(
    () => (auditFilter === 'all' ? auditLog : auditLog.filter((a) => a.category === auditFilter)),
    [auditFilter, auditLog]
  );

  const runSecretScan = () => {
    const found = scanTextForSecrets(scanInput, 'pasted-code');
    setSecretFindings(found);
    setScanRan(true);
    onAudit({
      category: 'secrets',
      action: 'scan_code_snippet',
      target: 'pasted snippet',
      status: 'completed',
      detail: `${found.length} potential credential leak(s) detected (redacted).`,
    });
  };

  const copyMarkdown = async () => {
    try {
      await navigator.clipboard.writeText(markdownOutput);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // ignore clipboard restrictions
    }
  };

  const downloadFile = (filename: string, content: string, mime: string) => {
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      {/* Defensive Secret Scanner */}
      <section className="jb-panel rounded-xl p-6 space-y-4">
        <div>
          <h2 className="text-xl font-semibold text-slate-100">Pre-Push Secret Scanner</h2>
          <p className="text-sm text-slate-400 mt-1">
            Paste code, config, or `.env` text to check for leaked API keys, private keys, JWTs, or database passwords before pushing to Git. Matches are always redacted.
          </p>
        </div>

        <textarea
          rows={5}
          value={scanInput}
          onChange={(e) => setScanInput(e.target.value)}
          placeholder="Paste source code or config to scan locally in your browser..."
          className="w-full px-3.5 py-2.5 text-xs font-mono rounded-lg bg-[#03060c] border border-slate-700/80 text-slate-100 placeholder-slate-500 focus:outline-none focus:border-cyan-400"
        />

        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={runSecretScan}
            disabled={!scanInput.trim()}
            className="px-4 py-2 text-xs font-semibold rounded-lg bg-cyan-500 text-slate-950 hover:bg-cyan-400 disabled:opacity-45 flex items-center gap-1.5 cursor-pointer"
          >
            <ShieldAlert className="w-4 h-4" />
            Scan Code for Secrets
          </button>
          {scanRan && (
            <span className={`text-xs ${secretFindings.length === 0 ? 'text-emerald-300' : 'text-amber-300'}`}>
              {secretFindings.length === 0
                ? 'Clean: no hardcoded secrets detected.'
                : `Found ${secretFindings.length} potential leak(s) — rotate keys and move to .env.`}
            </span>
          )}
        </div>

        {secretFindings.length > 0 && (
          <div className="divide-y divide-slate-800/80 pt-2 border-t border-slate-800/80">
            {secretFindings.map((f) => (
              <div key={f.id} className="py-2.5 flex items-center justify-between gap-4 text-xs">
                <div className="min-w-0">
                  <p className="font-medium text-amber-200">{f.rule}</p>
                  <p className="font-mono text-slate-400 mt-0.5">
                    Line {f.line} · {f.preview}
                  </p>
                </div>
                <span className="uppercase font-mono text-rose-300 shrink-0">{f.severity}</span>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Bug Bounty / Security Report Formatter */}
      <section className="jb-panel rounded-xl p-6 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-xl font-semibold text-slate-100">Security Report Formatter</h2>
            <p className="text-sm text-slate-400 mt-1">
              Format your own documented findings into a clean HackerOne or Bugcrowd-ready Markdown report.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => void copyMarkdown()}
              className="px-3 py-1.5 text-xs font-medium rounded-lg border border-cyan-400/40 text-cyan-100 hover:bg-cyan-500/15 flex items-center gap-1.5 cursor-pointer"
            >
              {copied ? <Check className="w-3.5 h-3.5 text-emerald-300" /> : <Copy className="w-3.5 h-3.5" />}
              {copied ? 'Copied' : 'Copy Markdown'}
            </button>
            <button
              type="button"
              onClick={() =>
                downloadFile(
                  `${(draft.title || 'security-report').toLowerCase().replace(/[^a-z0-9]+/g, '-')}.md`,
                  markdownOutput,
                  'text/markdown'
                )
              }
              className="px-3 py-1.5 text-xs font-semibold rounded-lg bg-cyan-500 text-slate-950 hover:bg-cyan-400 flex items-center gap-1.5 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              Export .md
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
          <input
            value={draft.title}
            onChange={(e) => setDraft((d) => ({ ...d, title: e.target.value }))}
            placeholder="Finding title"
            className="md:col-span-5 px-3 py-2 text-sm rounded-lg bg-slate-950/70 border border-slate-700/80 text-slate-100 placeholder-slate-500 focus:outline-none focus:border-cyan-400"
          />
          <input
            value={draft.target}
            onChange={(e) => setDraft((d) => ({ ...d, target: e.target.value }))}
            placeholder="Authorized asset / scope reference"
            className="md:col-span-4 px-3 py-2 text-sm rounded-lg bg-slate-950/70 border border-slate-700/80 text-slate-100 placeholder-slate-500 focus:outline-none focus:border-cyan-400"
          />
          <select
            value={draft.severity}
            onChange={(e) => setDraft((d) => ({ ...d, severity: e.target.value as BugBountyReportDraft['severity'] }))}
            className="md:col-span-3 px-3 py-2 text-sm rounded-lg bg-slate-950/70 border border-slate-700/80 text-slate-100 focus:outline-none focus:border-cyan-400"
          >
            <option value="critical">Critical</option>
            <option value="high">High</option>
            <option value="medium">Medium</option>
            <option value="low">Low</option>
            <option value="info">Info</option>
          </select>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <textarea
            rows={3}
            value={draft.summary}
            onChange={(e) => setDraft((d) => ({ ...d, summary: e.target.value }))}
            placeholder="Summary of the issue..."
            className="px-3 py-2 text-xs rounded-lg bg-slate-950/70 border border-slate-700/80 text-slate-100 placeholder-slate-500 focus:outline-none focus:border-cyan-400"
          />
          <textarea
            rows={3}
            value={draft.stepsToReproduce}
            onChange={(e) => setDraft((d) => ({ ...d, stepsToReproduce: e.target.value }))}
            placeholder="Steps to reproduce (1, 2, 3)..."
            className="px-3 py-2 text-xs rounded-lg bg-slate-950/70 border border-slate-700/80 text-slate-100 placeholder-slate-500 focus:outline-none focus:border-cyan-400"
          />
          <textarea
            rows={3}
            value={draft.impact}
            onChange={(e) => setDraft((d) => ({ ...d, impact: e.target.value }))}
            placeholder="Realistic security / business impact..."
            className="px-3 py-2 text-xs rounded-lg bg-slate-950/70 border border-slate-700/80 text-slate-100 placeholder-slate-500 focus:outline-none focus:border-cyan-400"
          />
          <textarea
            rows={3}
            value={draft.remediation}
            onChange={(e) => setDraft((d) => ({ ...d, remediation: e.target.value }))}
            placeholder="Suggested fix / remediation..."
            className="px-3 py-2 text-xs rounded-lg bg-slate-950/70 border border-slate-700/80 text-slate-100 placeholder-slate-500 focus:outline-none focus:border-cyan-400"
          />
        </div>
      </section>

      {/* Persistent Audit Log */}
      <section className="jb-panel rounded-xl p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-xl font-semibold text-slate-100 flex items-center gap-2">
              <FileText className="w-5 h-5 text-cyan-300" />
              Local Audit Log
            </h2>
            <p className="text-sm text-slate-400 mt-0.5">
              Records every dev build, layout import, secret check, connector action, and safety decision locally.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <select
              value={auditFilter}
              onChange={(e) => setAuditFilter(e.target.value)}
              className="px-2.5 py-1.5 text-xs rounded-lg bg-slate-950 border border-slate-700 text-slate-200"
            >
              <option value="all">All categories</option>
              <option value="dev">Dev</option>
              <option value="deploy">Deploy</option>
              <option value="database">Database</option>
              <option value="git">Git</option>
              <option value="secrets">Secrets</option>
              <option value="migration">Migration</option>
              <option value="safety">Safety</option>
            </select>
            <button
              type="button"
              onClick={() => downloadFile('jb-audit-log.json', JSON.stringify(auditLog, null, 2), 'application/json')}
              className="px-3 py-1.5 text-xs rounded-lg border border-cyan-400/35 text-cyan-100 hover:bg-cyan-500/15 cursor-pointer"
            >
              Export JSON
            </button>
            {auditLog.length > 0 && (
              <button
                type="button"
                onClick={onClearAudit}
                aria-label="Clear audit log"
                className="p-1.5 text-slate-500 hover:text-rose-400 cursor-pointer"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>

        <div className="divide-y divide-slate-800/80 max-h-80 overflow-y-auto jb-scroll">
          {filteredAudit.length === 0 ? (
            <p className="py-6 text-center text-sm text-slate-400">No audit entries recorded yet.</p>
          ) : (
            filteredAudit.map((entry) => (
              <div key={entry.id} className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                <div className="min-w-0">
                  <p className="text-slate-100 font-medium">
                    <span className="font-mono text-cyan-300 mr-2">{entry.category}</span>
                    {entry.action} — <span className="text-slate-300">{entry.target}</span>
                  </p>
                  <p className="text-slate-400 mt-0.5 break-words">{entry.detail}</p>
                </div>
                <div className="font-mono text-[11px] text-slate-500 whitespace-nowrap shrink-0">
                  {entry.status} · {new Date(entry.timestamp).toLocaleString()}
                </div>
              </div>
            ))
          )}
        </div>
      </section>
    </div>
  );
}
