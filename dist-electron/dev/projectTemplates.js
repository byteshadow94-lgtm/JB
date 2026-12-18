"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.sanitizeProjectSlug = sanitizeProjectSlug;
exports.escapeHtmlText = escapeHtmlText;
exports.generateFullStackProject = generateFullStackProject;
exports.buildLivePreviewHtml = buildLivePreviewHtml;
exports.sanitizeHtmlForLayoutReference = sanitizeHtmlForLayoutReference;
exports.formatBugBountyMarkdown = formatBugBountyMarkdown;
exports.getPlatformConnectorGuide = getPlatformConnectorGuide;
exports.computeLineDiff = computeLineDiff;
function sanitizeProjectSlug(raw) {
    const cleaned = raw
        .toLowerCase()
        .trim()
        .replace(/[^a-z0-9-_]+/g, '-')
        .replace(/^-+|-+$/g, '')
        .slice(0, 48);
    return cleaned || 'jb-web-app';
}
function escapeHtmlText(text) {
    return text
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}
function generateFullStackProject(config) {
    const slug = sanitizeProjectSlug(config.projectName);
    const title = config.projectName.trim() || 'JB Web App';
    const desc = config.description.trim() || 'Full-stack web application scaffolded by JB Dev Studio.';
    const files = [];
    const envLines = ['# Environment variables — copy to .env and fill in real values (never commit .env)', 'PORT=4000'];
    if (config.database === 'postgres') {
        envLines.push('DATABASE_URL="postgresql://user:password@localhost:5432/appdb"');
    }
    else if (config.database === 'sqlite') {
        envLines.push('DATABASE_FILE="./data/app.sqlite"');
    }
    else if (config.database === 'mongodb') {
        envLines.push('MONGODB_URI="mongodb://localhost:27017/appdb"');
    }
    if (config.platform === 'supabase') {
        envLines.push('SUPABASE_URL="https://YOUR_PROJECT.supabase.co"');
        envLines.push('SUPABASE_ANON_KEY="YOUR_SUPABASE_ANON_KEY"');
    }
    else if (config.platform === 'firebase') {
        envLines.push('VITE_FIREBASE_API_KEY="YOUR_FIREBASE_API_KEY"');
        envLines.push('VITE_FIREBASE_PROJECT_ID="YOUR_PROJECT_ID"');
    }
    files.push({
        path: '.env.example',
        language: 'dotenv',
        content: `${envLines.join('\n')}\n`,
    });
    files.push({
        path: '.gitignore',
        language: 'text',
        content: `node_modules/\ndist/\n.next/\n.env\n.env.local\ndata/*.sqlite\n__pycache__/\n.venv/\n`,
    });
    const deps = {};
    const devDeps = {};
    if (config.frontend === 'nextjs') {
        deps.next = '^15.0.0';
        deps.react = '^19.0.0';
        deps['react-dom'] = '^19.0.0';
        devDeps.typescript = '^5.6.0';
        devDeps['@types/react'] = '^19.0.0';
    }
    else {
        deps.react = '^19.0.0';
        deps['react-dom'] = '^19.0.0';
        devDeps.vite = '^6.0.0';
        devDeps['@vitejs/plugin-react'] = '^4.3.0';
        devDeps.typescript = '^5.6.0';
        devDeps.vitest = '^2.1.0';
    }
    if (config.backend === 'express') {
        deps.express = '^4.21.2';
        deps.cors = '^2.8.5';
        deps.dotenv = '^16.4.7';
        deps.zod = '^3.23.8';
    }
    if (config.database === 'postgres') {
        deps.pg = '^8.13.1';
        deps['drizzle-orm'] = '^0.36.0';
    }
    else if (config.database === 'sqlite') {
        deps['better-sqlite3'] = '^11.5.0';
    }
    else if (config.database === 'mongodb') {
        deps.mongoose = '^8.8.0';
    }
    files.push({
        path: 'package.json',
        language: 'json',
        content: JSON.stringify({
            name: slug,
            private: true,
            version: '0.1.0',
            type: 'module',
            scripts: config.frontend === 'nextjs'
                ? { dev: 'next dev -p 3000', build: 'next build', start: 'next start -p 3000', test: 'node --test' }
                : {
                    dev: config.backend === 'express' ? 'node server/index.js' : 'vite --port 3000',
                    build: 'vite build',
                    preview: 'vite preview --port 3000',
                    test: 'vitest run',
                },
            dependencies: deps,
            devDependencies: devDeps,
        }, null, 2),
    });
    // Frontend starter
    const safeTitle = escapeHtmlText(title);
    const safeDesc = escapeHtmlText(desc);
    if (config.frontend === 'nextjs') {
        files.push({
            path: 'app/layout.tsx',
            language: 'tsx',
            content: `import './globals.css';\n\nexport const metadata = {\n  title: '${title.replace(/'/g, '')}',\n  description: '${desc.replace(/'/g, '')}',\n};\n\nexport default function RootLayout({ children }: { children: React.ReactNode }) {\n  return (\n    <html lang="en">\n      <body>{children}</body>\n    </html>\n  );\n}\n`,
        });
        files.push({
            path: 'app/globals.css',
            language: 'css',
            content: buildStarterCss(),
        });
        files.push({
            path: 'app/page.tsx',
            language: 'tsx',
            content: buildReactPageCode(title, desc, config.backend !== 'none'),
        });
    }
    else {
        files.push({
            path: 'index.html',
            language: 'html',
            content: `<!doctype html>\n<html lang="en">\n  <head>\n    <meta charset="UTF-8" />\n    <meta name="viewport" content="width=device-width, initial-scale=1.0" />\n    <title>${safeTitle}</title>\n    <link rel="stylesheet" href="./src/styles.css" />\n  </head>\n  <body>\n    <div id="root"></div>\n    <script type="module" src="/src/main.tsx"></script>\n  </body>\n</html>\n`,
        });
        files.push({
            path: 'src/styles.css',
            language: 'css',
            content: buildStarterCss(),
        });
        files.push({
            path: 'src/main.tsx',
            language: 'tsx',
            content: `import { createRoot } from 'react-dom/client';\nimport App from './App';\nimport './styles.css';\n\ncreateRoot(document.getElementById('root')!).render(<App />);\n`,
        });
        files.push({
            path: 'src/App.tsx',
            language: 'tsx',
            content: buildReactPageCode(title, desc, config.backend !== 'none'),
        });
    }
    // Backend starter
    if (config.backend === 'express') {
        files.push({
            path: 'server/index.js',
            language: 'javascript',
            content: `import 'dotenv/config';\nimport express from 'express';\nimport cors from 'cors';\nimport { z } from 'zod';\n\nconst app = express();\napp.use(cors());\napp.use(express.json());\n\nconst items = [\n  { id: 1, title: 'Initial item for ${title.replace(/'/g, '')}', done: false },\n];\n\nconst ItemSchema = z.object({ title: z.string().min(1).max(160) });\n\napp.get('/api/health', (_req, res) => {\n  res.json({ ok: true, service: '${slug}', database: '${config.database}' });\n});\n\napp.get('/api/items', (_req, res) => {\n  res.json({ items });\n});\n\napp.post('/api/items', (req, res) => {\n  const parsed = ItemSchema.safeParse(req.body);\n  if (!parsed.success) return res.status(400).json({ error: 'Title is required' });\n  const item = { id: Date.now(), title: parsed.data.title, done: false };\n  items.unshift(item);\n  res.status(201).json({ item });\n});\n\nconst port = Number(process.env.PORT || 4000);\napp.listen(port, () => console.log('${slug} API running on http://localhost:' + port));\n`,
        });
    }
    else if (config.backend === 'fastapi') {
        files.push({
            path: 'backend/requirements.txt',
            language: 'text',
            content: `fastapi>=0.115.0\nuvicorn[standard]>=0.32.0\npydantic>=2.9.0\npython-dotenv>=1.0.1\n`,
        });
        files.push({
            path: 'backend/main.py',
            language: 'python',
            content: `from fastapi import FastAPI\nfrom fastapi.middleware.cors import CORSMiddleware\nfrom pydantic import BaseModel, Field\n\napp = FastAPI(title="${title.replace(/"/g, '')} API")\napp.add_middleware(CORSMiddleware, allow_origins=["http://localhost:3000"], allow_methods=["*"], allow_headers=["*"])\n\nitems = [{"id": 1, "title": "Initial item", "done": False}]\n\nclass NewItem(BaseModel):\n    title: str = Field(min_length=1, max_length=160)\n\n@app.get("/api/health")\ndef health():\n    return {"ok": True, "service": "${slug}", "database": "${config.database}"}\n\n@app.get("/api/items")\ndef list_items():\n    return {"items": items}\n\n@app.post("/api/items", status_code=201)\ndef create_item(body: NewItem):\n    item = {"id": len(items) + 1, "title": body.title, "done": False}\n    items.insert(0, item)\n    return {"item": item}\n`,
        });
    }
    // Database schema
    if (config.database === 'postgres') {
        files.push({
            path: 'db/schema.sql',
            language: 'sql',
            content: `-- PostgreSQL schema for ${title}\nCREATE TABLE IF NOT EXISTS items (\n  id SERIAL PRIMARY KEY,\n  title TEXT NOT NULL,\n  done BOOLEAN NOT NULL DEFAULT FALSE,\n  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()\n);\n`,
        });
    }
    else if (config.database === 'sqlite') {
        files.push({
            path: 'db/schema.sql',
            language: 'sql',
            content: `-- SQLite schema for ${title}\nCREATE TABLE IF NOT EXISTS items (\n  id INTEGER PRIMARY KEY AUTOINCREMENT,\n  title TEXT NOT NULL,\n  done INTEGER NOT NULL DEFAULT 0,\n  created_at TEXT NOT NULL DEFAULT (datetime('now'))\n);\n`,
        });
    }
    else if (config.database === 'mongodb') {
        files.push({
            path: 'db/itemModel.js',
            language: 'javascript',
            content: `import mongoose from 'mongoose';\n\nconst itemSchema = new mongoose.Schema(\n  {\n    title: { type: String, required: true, maxlength: 160 },\n    done: { type: Boolean, default: false },\n  },\n  { timestamps: true }\n);\n\nexport const Item = mongoose.models.Item || mongoose.model('Item', itemSchema);\n`,
        });
    }
    // Starter test file
    files.push({
        path: 'tests/app.test.js',
        language: 'javascript',
        content: `import assert from 'node:assert/strict';\nimport { describe, it } from 'node:test';\n\ndescribe('${slug} smoke tests', () => {\n  it('validates item payload contract', () => {\n    const item = { id: 1, title: 'Sample task', done: false };\n    assert.equal(typeof item.title, 'string');\n    assert.ok(item.title.length > 0);\n    assert.equal(item.done, false);\n  });\n});\n`,
    });
    // Deployment / connector guide
    const deployLines = [
        `# ${title}`,
        '',
        safeDesc,
        '',
        '## Stack',
        `- Frontend: ${config.frontend}`,
        `- Backend: ${config.backend}`,
        `- Database: ${config.database}`,
        '',
        '## Run locally',
        '```bash',
        'cp .env.example .env',
        'npm install',
        config.backend === 'fastapi' ? 'uvicorn backend.main:app --reload --port 4000' : 'npm run dev',
        '```',
        '',
        '## Run tests',
        '```bash',
        'npm test',
        '```',
    ];
    files.push({
        path: 'README.md',
        language: 'markdown',
        content: `${deployLines.join('\n')}\n`,
    });
    return files;
}
function buildStarterCss() {
    return `:root {\n  color-scheme: dark;\n  font-family: Inter, system-ui, sans-serif;\n}\n* { box-sizing: border-box; }\nbody {\n  margin: 0;\n  min-height: 100vh;\n  background: radial-gradient(circle at top, #0f172a, #030712 65%);\n  color: #f1f5f9;\n}\n.shell { max-width: 960px; margin: 0 auto; padding: 56px 24px; }\n.hero { display: flex; flex-direction: column; gap: 16px; margin-bottom: 40px; }\n.eyebrow { color: #38bdf8; font-size: 13px; letter-spacing: 0.14em; text-transform: uppercase; }\nh1 { font-size: clamp(2rem, 5vw, 3.4rem); line-height: 1.08; margin: 0; }\n.lead { color: #94a3b8; font-size: 1.05rem; max-width: 640px; margin: 0; }\n.panel { background: rgba(15, 23, 42, 0.72); border: 1px solid rgba(56, 189, 248, 0.22); border-radius: 16px; padding: 24px; }\n.row { display: flex; gap: 10px; margin-bottom: 18px; }\ninput { flex: 1; padding: 12px 14px; border-radius: 10px; border: 1px solid #334155; background: #020617; color: #f8fafc; font-size: 15px; }\nbutton { padding: 12px 20px; border-radius: 10px; border: none; background: #22d3ee; color: #082f49; font-weight: 700; cursor: pointer; }\n.list { list-style: none; padding: 0; margin: 0; display: grid; gap: 10px; }\n.item { padding: 12px 14px; border-radius: 10px; background: rgba(2, 6, 23, 0.7); border: 1px solid #1e293b; display: flex; justify-content: space-between; align-items: center; }\n`;
}
function buildReactPageCode(title, desc, hasApi) {
    const safeTitle = title.replace(/'/g, "\\'");
    const safeDesc = desc.replace(/'/g, "\\'");
    return `import { useState } from 'react';

export default function App() {
  const [items, setItems] = useState([
    { id: 1, title: 'Review architecture and database schema', done: false },
    { id: 2, title: 'Run automated smoke tests before deploy', done: false },
  ]);
  const [draft, setDraft] = useState('');

  const addItem = (e: React.FormEvent) => {
    e.preventDefault();
    if (!draft.trim()) return;
    setItems((prev) => [{ id: Date.now(), title: draft.trim(), done: false }, ...prev]);
    setDraft('');
  };

  return (
    <main className="shell">
      <section className="hero">
        <span className="eyebrow">JB Full-Stack Starter${hasApi ? ' · API Ready' : ''}</span>
        <h1>${safeTitle}</h1>
        <p className="lead">${safeDesc}</p>
      </section>
      <section className="panel">
        <form onSubmit={addItem} className="row">
          <input
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            placeholder="Add a milestone or task..."
          />
          <button type="submit">Add</button>
        </form>
        <ul className="list">
          {items.map((item) => (
            <li key={item.id} className="item">
              <span>{item.title}</span>
              <button
                type="button"
                onClick={() =>
                  setItems((prev) =>
                    prev.map((x) => (x.id === item.id ? { ...x, done: !x.done } : x))
                  )
                }
              >
                {item.done ? 'Done' : 'Complete'}
              </button>
            </li>
          ))}
        </ul>
      </section>
    </main>
  );
}
`;
}
/**
 * Generates an immediately runnable HTML preview document for the HUD iframe sandbox.
 */
function buildLivePreviewHtml(config, customBodyHtml) {
    const safeTitle = escapeHtmlText(config.projectName || 'JB Web App');
    const safeDesc = escapeHtmlText(config.description || 'Live interactive preview generated by JB Dev Studio.');
    const css = buildStarterCss();
    if (customBodyHtml) {
        return `<!doctype html>
<html lang="en">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${safeTitle}</title><style>${css}</style></head>
<body>${customBodyHtml}</body>
</html>`;
    }
    return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${safeTitle}</title>
<style>${css}</style>
</head>
<body>
  <main class="shell">
    <section class="hero">
      <span class="eyebrow">${escapeHtmlText(config.frontend)} · ${escapeHtmlText(config.backend)} · ${escapeHtmlText(config.database)}</span>
      <h1>${safeTitle}</h1>
      <p class="lead">${safeDesc}</p>
    </section>
    <section class="panel">
      <form id="f" class="row">
        <input id="inp" placeholder="Try adding an item in live preview..." />
        <button type="submit">Add</button>
      </form>
      <ul id="list" class="list">
        <li class="item"><span>Scaffolded project ready for Desktop export</span><span style="color:#38bdf8;font-size:12px;">Live</span></li>
        <li class="item"><span>Database schema (${escapeHtmlText(config.database)}) wired</span><span style="color:#34d399;font-size:12px;">Ready</span></li>
      </ul>
    </section>
  </main>
  <script>
    const f = document.getElementById('f');
    const inp = document.getElementById('inp');
    const list = document.getElementById('list');
    f.addEventListener('submit', function(e) {
      e.preventDefault();
      const val = inp.value.trim();
      if (!val) return;
      const li = document.createElement('li');
      li.className = 'item';
      const span = document.createElement('span');
      span.textContent = val;
      const badge = document.createElement('span');
      badge.style.color = '#22d3ee';
      badge.style.fontSize = '12px';
      badge.textContent = 'Added';
      li.appendChild(span);
      li.appendChild(badge);
      list.prepend(li);
      inp.value = '';
    });
  </script>
</body>
</html>`;
}
/**
 * Strips scripts, forms, login/password fields, and tracking from fetched HTML
 * to produce a safe editable design-reference starter (never a phishing/login clone).
 */
function sanitizeHtmlForLayoutReference(rawHtml, sourceUrl) {
    let removed = 0;
    const countAndStrip = (input, regex) => input.replace(regex, () => {
        removed += 1;
        return '';
    });
    const titleMatch = rawHtml.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
    const title = (titleMatch?.[1] ?? 'Migrated Layout').replace(/\s+/g, ' ').trim().slice(0, 80);
    let body = rawHtml;
    const bodyMatch = rawHtml.match(/<body[^>]*>([\s\S]*?)<\/body>/i);
    if (bodyMatch?.[1])
        body = bodyMatch[1];
    // Remove scripts, iframes, embeds, forms, password/input fields, noscript, and inline event handlers
    body = countAndStrip(body, /<script[\s\S]*?<\/script>/gi);
    body = countAndStrip(body, /<noscript[\s\S]*?<\/noscript>/gi);
    body = countAndStrip(body, /<iframe[\s\S]*?<\/iframe>/gi);
    body = countAndStrip(body, /<form[\s\S]*?<\/form>/gi);
    body = countAndStrip(body, /<input[^>]*>/gi);
    body = countAndStrip(body, /<style[\s\S]*?<\/style>/gi);
    body = body.replace(/\s+on[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, '');
    body = body.replace(/javascript:/gi, '#');
    const safeBanner = `<div style="padding:12px 16px;margin-bottom:20px;border:1px solid rgba(56,189,248,0.4);border-radius:10px;font-size:13px;color:#bae6fd;">Layout reference imported from ${escapeHtmlText(sourceUrl)} · Scripts, forms, and inputs stripped for safe migration.</div>`;
    return {
        title,
        cleanedHtml: `${safeBanner}\n<div class="shell">${body.slice(0, 14000)}</div>`,
        removedCount: removed,
    };
}
function formatBugBountyMarkdown(draft) {
    return `# ${draft.title.trim() || 'Vulnerability Report'}

- **Target:** ${draft.target.trim() || 'TBD'}
- **Severity:** ${draft.severity.toUpperCase()}
- **Date:** ${new Date().toISOString().slice(0, 10)}

## Summary
${draft.summary.trim() || 'Provide a clear, concise summary of the issue.'}

## Steps to Reproduce
${draft.stepsToReproduce.trim() || '1. Navigate to ...\n2. Observe ...'}

## Impact
${draft.impact.trim() || 'Describe the realistic security or business impact.'}

## Suggested Remediation
${draft.remediation.trim() || 'Describe the recommended fix.'}
`;
}
function getPlatformConnectorGuide(platform, projectName) {
    const slug = sanitizeProjectSlug(projectName);
    switch (platform) {
        case 'vercel':
            return {
                name: 'Vercel',
                commands: ['npm i -g vercel', 'vercel login', `cd ~/Desktop/${slug}`, 'vercel --prod'],
                envVars: ['Configure production keys via Vercel Dashboard or `vercel env add` (never commit .env).'],
                notes: 'Supports React/Vite and Next.js out of the box.',
            };
        case 'netlify':
            return {
                name: 'Netlify',
                commands: ['npm i -g netlify-cli', 'netlify login', `cd ~/Desktop/${slug}`, 'netlify deploy --prod --dir=dist'],
                envVars: ['Use `netlify env:set KEY value` to store secrets securely.'],
                notes: 'Ideal for Vite/React SPAs and serverless functions.',
            };
        case 'github':
            return {
                name: 'GitHub',
                commands: [`cd ~/Desktop/${slug}`, 'git init', 'git add .', 'git commit -m "Initial scaffold"', `gh repo create ${slug} --private --source=. --push`],
                envVars: ['Run JB Secret Scanner before committing to ensure zero leaked keys.'],
                notes: 'Creates a private repository by default for safety.',
            };
        case 'supabase':
            return {
                name: 'Supabase (Postgres)',
                commands: ['npm i @supabase/supabase-js', 'npx supabase login', 'npx supabase init'],
                envVars: ['SUPABASE_URL', 'SUPABASE_ANON_KEY'],
                notes: 'Use RLS policies on all public tables.',
            };
        case 'firebase':
            return {
                name: 'Firebase',
                commands: ['npm i firebase', 'npm i -g firebase-tools', 'firebase login', 'firebase init'],
                envVars: ['VITE_FIREBASE_API_KEY', 'VITE_FIREBASE_PROJECT_ID'],
                notes: 'Configure Firestore security rules before deploying.',
            };
        default:
            return {
                name: 'Database / Cloud',
                commands: ['cp .env.example .env', 'npm install', 'npm test'],
                envVars: ['DATABASE_URL'],
                notes: 'Store credentials in .env locally and platform secret managers in production.',
            };
    }
}
function computeLineDiff(previousContent, nextContent) {
    if (!previousContent) {
        return nextContent.split(/\r?\n/).map((text, idx) => ({ kind: 'add', text, lineNo: idx + 1 }));
    }
    const prevLines = previousContent.split(/\r?\n/);
    const nextLines = nextContent.split(/\r?\n/);
    const max = Math.max(prevLines.length, nextLines.length);
    const out = [];
    for (let i = 0; i < max; i++) {
        const a = prevLines[i];
        const b = nextLines[i];
        if (a === b && b !== undefined) {
            out.push({ kind: 'same', text: b, lineNo: i + 1 });
        }
        else {
            if (a !== undefined)
                out.push({ kind: 'del', text: a, lineNo: i + 1 });
            if (b !== undefined)
                out.push({ kind: 'add', text: b, lineNo: i + 1 });
        }
    }
    return out;
}
