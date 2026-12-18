import 'dotenv/config';
import express, { type Request, type Response } from 'express';
import * as os from 'os';
import * as path from 'path';
import * as fs from 'fs';
import { z } from 'zod';
import { callLLM, testProviderConnection } from './src/agent/llmClient.js';
import type { AgentMessage, ProviderConfig, ToolDefinition } from './src/agent/types.js';

const PORT = Number(process.env.PORT ?? 3000);
const isProduction = process.env.NODE_ENV === 'production';

const ProviderSchema = z.object({
  providerName: z.string().min(1).max(120),
  preset: z.enum(['openai', 'anthropic', 'openrouter', 'ollama', 'custom']),
  format: z.enum(['openai', 'anthropic']),
  baseUrl: z.string().url().max(400),
  apiKey: z.string().max(600).default(''),
  model: z.string().min(1).max(160),
  supportsVision: z.boolean().default(true),
});

function validateOutboundUrl(raw: string): { ok: boolean; error?: string } {
  let parsed: URL;
  try {
    parsed = new URL(raw);
  } catch {
    return { ok: false, error: 'Invalid Base URL format.' };
  }
  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    return { ok: false, error: 'Only http:// and https:// URLs are allowed.' };
  }
  const host = parsed.hostname.toLowerCase();
  if (
    host === '169.254.169.254' ||
    host === 'metadata.google.internal' ||
    host === '0.0.0.0' ||
    host === '127.0.0.1' ||
    host === 'localhost' ||
    host === '::1' ||
    host.startsWith('10.') ||
    host.startsWith('192.168.') ||
    /^172\.(1[6-9]|2\d|3[0-1])\./.test(host)
  ) {
    return {
      ok: false,
      error:
        'Local/private network endpoints cannot be reached from the web preview server. Run JB in Electron on your PC to connect to local Ollama or LAN servers.',
    };
  }
  return { ok: true };
}

function mapWeatherCode(code: number): string {
  if (code === 0) return 'Clear';
  if (code <= 3) return 'Partly Cloudy';
  if (code <= 48) return 'Fog';
  if (code <= 57) return 'Drizzle';
  if (code <= 67) return 'Rain';
  if (code <= 77) return 'Snow';
  if (code <= 82) return 'Rain Showers';
  if (code <= 86) return 'Snow Showers';
  if (code >= 95) return 'Thunderstorm';
  return 'Fair';
}

let prevCpuTimes = os.cpus().map((c) => ({ ...c.times }));
function sampleCpuPercent(): number {
  const current = os.cpus().map((c) => ({ ...c.times }));
  let idleDelta = 0;
  let totalDelta = 0;
  for (let i = 0; i < current.length; i++) {
    const prev = prevCpuTimes[i];
    const curr = current[i];
    if (!prev || !curr) continue;
    const prevTotal = prev.user + prev.nice + prev.sys + prev.idle + prev.irq;
    const currTotal = curr.user + curr.nice + curr.sys + curr.idle + curr.irq;
    idleDelta += curr.idle - prev.idle;
    totalDelta += currTotal - prevTotal;
  }
  prevCpuTimes = current;
  if (totalDelta <= 0) {
    const avg = os.loadavg()[0] ?? 0;
    return Math.min(100, Math.max(2, Math.round((avg / Math.max(1, current.length)) * 100)));
  }
  return Math.min(100, Math.max(1, Math.round((1 - idleDelta / totalDelta) * 100)));
}

async function startServer(): Promise<void> {
  const app = express();
  app.use(express.json({ limit: '16mb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ status: 'ok', service: 'jb-hud-server', uptime: Math.round(os.uptime()) });
  });

  app.post('/api/llm/test', async (req: Request, res: Response) => {
    const parsed = ProviderSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ ok: false, latencyMs: 0, model: '', error: 'Invalid provider configuration fields.' });
      return;
    }
    const urlCheck = validateOutboundUrl(parsed.data.baseUrl);
    if (!urlCheck.ok) {
      res.status(400).json({ ok: false, latencyMs: 0, model: parsed.data.model, error: urlCheck.error });
      return;
    }
    const result = await testProviderConnection(parsed.data as ProviderConfig);
    res.status(result.ok ? 200 : 502).json(result);
  });

  app.post('/api/llm/chat', async (req: Request, res: Response) => {
    const bodySchema = z.object({
      config: ProviderSchema,
      systemPrompt: z.string().max(12000),
      messages: z.array(z.any()).max(80),
      tools: z.array(z.any()).max(60).default([]),
      maxTokens: z.number().min(32).max(4096).optional(),
    });
    const parsed = bodySchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid chat request payload.' });
      return;
    }
    const urlCheck = validateOutboundUrl(parsed.data.config.baseUrl);
    if (!urlCheck.ok) {
      res.status(400).json({ error: urlCheck.error });
      return;
    }
    try {
      const response = await callLLM({
        config: parsed.data.config as ProviderConfig,
        systemPrompt: parsed.data.systemPrompt,
        messages: parsed.data.messages as AgentMessage[],
        tools: parsed.data.tools as ToolDefinition[],
        maxTokens: parsed.data.maxTokens,
      });
      res.json(response);
    } catch (err) {
      res.status(502).json({
        error: err instanceof Error ? err.message : 'Upstream provider request failed.',
      });
    }
  });

  app.get('/api/system/stats', (_req: Request, res: Response) => {
    const totalMem = os.totalmem();
    const freeMem = os.freemem();
    const usedMem = totalMem - freeMem;
    const cpus = os.cpus();
    res.json({
      cpuPercent: sampleCpuPercent(),
      cpuCores: cpus.length,
      cpuModel: cpus[0]?.model ?? 'Host CPU',
      ramUsedGb: Number((usedMem / 1024 ** 3).toFixed(1)),
      ramTotalGb: Number((totalMem / 1024 ** 3).toFixed(1)),
      ramPercent: Math.round((usedMem / totalMem) * 100),
      gpuName: 'Host / Browser Renderer',
      gpuPercent: null,
      batteryPercent: null,
      batteryCharging: null,
      networkStatus: 'Online',
      networkDownMbps: null,
      uptimeSeconds: Math.round(os.uptime()),
      platform: `${os.platform()} ${os.release()}`,
      hostname: os.hostname(),
      activeWindow: 'JB HUD Console',
      runtimeMode: 'web',
    });
  });

  app.get('/api/weather', async (req: Request, res: Response) => {
    const city = String(req.query.city ?? 'London').trim().slice(0, 80);
    if (!city) {
      res.status(400).json({ error: 'City is required.' });
      return;
    }
    try {
      const geoRes = await fetch(
        `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(city)}&count=1&language=en&format=json`
      );
      if (!geoRes.ok) throw new Error('Geocoding unavailable');
      const geo = (await geoRes.json()) as {
        results?: Array<{ name: string; latitude: number; longitude: number; country_code?: string }>;
      };
      const hit = geo.results?.[0];
      if (!hit) {
        res.status(404).json({ error: `Location "${city}" not found.` });
        return;
      }

      const wxRes = await fetch(
        `https://api.open-meteo.com/v1/forecast?latitude=${hit.latitude}&longitude=${hit.longitude}&current=temperature_2m,relative_humidity_2m,weather_code,wind_speed_10m`
      );
      if (!wxRes.ok) throw new Error('Weather feed unavailable');
      const wx = (await wxRes.json()) as {
        current?: {
          temperature_2m: number;
          relative_humidity_2m: number;
          weather_code: number;
          wind_speed_10m: number;
        };
      };
      if (!wx.current) throw new Error('Empty weather reading');
      res.json({
        city: hit.country_code ? `${hit.name}, ${hit.country_code}` : hit.name,
        temperatureC: Math.round(wx.current.temperature_2m),
        condition: mapWeatherCode(wx.current.weather_code),
        humidity: Math.round(wx.current.relative_humidity_2m),
        windKmh: Math.round(wx.current.wind_speed_10m),
        updatedAt: Date.now(),
      });
    } catch (err) {
      res.status(502).json({ error: err instanceof Error ? err.message : 'Weather lookup failed.' });
    }
  });

  app.get('/api/web/search', async (req: Request, res: Response) => {
    const q = String(req.query.q ?? '').trim().slice(0, 200);
    if (!q) {
      res.status(400).json({ error: 'Search query is required.' });
      return;
    }
    try {
      const ddgRes = await fetch(
        `https://api.duckduckgo.com/?q=${encodeURIComponent(q)}&format=json&no_redirect=1&no_html=1`
      );
      if (!ddgRes.ok) throw new Error(`HTTP ${ddgRes.status}`);
      const ddg = (await ddgRes.json()) as {
        Heading?: string;
        AbstractText?: string;
        AbstractURL?: string;
        RelatedTopics?: Array<{ Text?: string; FirstURL?: string }>;
      };
      const results: Array<{ title: string; snippet: string; url: string }> = [];
      if (ddg.AbstractText && ddg.AbstractURL) {
        results.push({
          title: ddg.Heading || q,
          snippet: ddg.AbstractText,
          url: ddg.AbstractURL,
        });
      }
      for (const topic of ddg.RelatedTopics ?? []) {
        if (topic.Text && topic.FirstURL && results.length < 6) {
          results.push({
            title: topic.Text.split(' - ')[0]?.slice(0, 80) || q,
            snippet: topic.Text,
            url: topic.FirstURL,
          });
        }
      }
      res.json({ query: q, results });
    } catch (err) {
      res.status(502).json({ error: err instanceof Error ? err.message : 'Search failed.' });
    }
  });

  app.get('/api/web/fetch', async (req: Request, res: Response) => {
    const rawUrl = String(req.query.url ?? '').trim();
    const urlCheck = validateOutboundUrl(rawUrl);
    if (!urlCheck.ok) {
      res.status(400).json({ error: urlCheck.error });
      return;
    }
    try {
      const fetchRes = await fetch(rawUrl, {
        headers: { 'User-Agent': 'JB-Assistant/1.0' },
      });
      const html = await fetchRes.text();
      const text = html
        .replace(/<script[\s\S]*?<\/script>/gi, ' ')
        .replace(/<style[\s\S]*?<\/style>/gi, ' ')
        .replace(/<[^>]+>/g, ' ')
        .replace(/\s+/g, ' ')
        .trim()
        .slice(0, 6000);
      res.json({ url: rawUrl, status: fetchRes.status, text });
    } catch (err) {
      res.status(502).json({ error: err instanceof Error ? err.message : 'Page fetch failed.' });
    }
  });

  app.post('/api/dev/fetch-layout', async (req: Request, res: Response) => {
    const schema = z.object({
      url: z.string().url().max(500),
      rightsConfirmed: z.boolean(),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success || !parsed.data.rightsConfirmed) {
      res.status(400).json({ error: 'Valid URL and explicit rights confirmation are required.' });
      return;
    }
    const urlCheck = validateOutboundUrl(parsed.data.url);
    if (!urlCheck.ok) {
      res.status(400).json({ error: urlCheck.error });
      return;
    }
    try {
      const fetchRes = await fetch(parsed.data.url, {
        headers: { 'User-Agent': 'JB-Layout-Migration/1.0' },
      });
      if (!fetchRes.ok) {
        res.status(502).json({ error: `Remote server returned HTTP ${fetchRes.status}.` });
        return;
      }
      const html = await fetchRes.text();
      const { sanitizeHtmlForLayoutReference } = await import('./src/dev/projectTemplates.js');
      const cleaned = sanitizeHtmlForLayoutReference(html, parsed.data.url);
      res.json({ url: parsed.data.url, ...cleaned });
    } catch (err) {
      res.status(502).json({ error: err instanceof Error ? err.message : 'Layout fetch failed.' });
    }
  });

  app.post('/api/llm/transcribe', async (req: Request, res: Response) => {
    const schema = z.object({
      baseUrl: z.string().url().max(400),
      apiKey: z.string().max(600).default(''),
      audioBase64: z.string().min(10).max(12_000_000),
      mimeType: z.string().max(80).default('audio/webm'),
      model: z.string().max(80).default('whisper-1'),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid transcription request.' });
      return;
    }
    const urlCheck = validateOutboundUrl(parsed.data.baseUrl);
    if (!urlCheck.ok) {
      res.status(400).json({ error: urlCheck.error });
      return;
    }
    try {
      const cleanBase = parsed.data.baseUrl.replace(/\/+$/, '');
      const endpoint = cleanBase.endsWith('/v1')
        ? `${cleanBase}/audio/transcriptions`
        : `${cleanBase}/v1/audio/transcriptions`;
      const buffer = Buffer.from(parsed.data.audioBase64, 'base64');
      const form = new FormData();
      const ext = parsed.data.mimeType.includes('mp4') ? 'm4a' : 'webm';
      form.append('file', new Blob([buffer], { type: parsed.data.mimeType }), `jb-voice.${ext}`);
      form.append('model', parsed.data.model);

      const upstream = await fetch(endpoint, {
        method: 'POST',
        headers: parsed.data.apiKey ? { Authorization: `Bearer ${parsed.data.apiKey}` } : undefined,
        body: form,
      });
      if (!upstream.ok) {
        const errText = await upstream.text().catch(() => '');
        res.status(502).json({ error: `Whisper HTTP ${upstream.status}: ${errText.slice(0, 200)}` });
        return;
      }
      const data = (await upstream.json()) as { text?: string };
      res.json({ text: (data.text ?? '').trim() });
    } catch (err) {
      res.status(502).json({ error: err instanceof Error ? err.message : 'Transcription failed.' });
    }
  });

  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir));
      app.get('*', (_req, res) => {
        res.sendFile(path.join(distDir, 'index.html'));
      });
    }
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`JB HUD server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start JB server:', err);
  process.exit(1);
});
