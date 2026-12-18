import type {
  AgentMessage,
  ConnectionTestResult,
  LLMChatResponse,
  ProviderConfig,
  ToolCallRequest,
  ToolDefinition,
} from './types';

function normalizeBaseUrl(raw: string): string {
  return raw.trim().replace(/\/+$/, '');
}

function buildOpenAIEndpoint(baseUrl: string): string {
  const clean = normalizeBaseUrl(baseUrl);
  if (clean.endsWith('/chat/completions')) return clean;
  if (clean.endsWith('/v1') || /\/v\d+$/.test(clean)) return `${clean}/chat/completions`;
  return `${clean}/v1/chat/completions`;
}

function buildAnthropicEndpoint(baseUrl: string): string {
  const clean = normalizeBaseUrl(baseUrl);
  if (clean.endsWith('/messages')) return clean;
  if (clean.endsWith('/v1')) return `${clean}/messages`;
  return `${clean}/v1/messages`;
}

function formatOpenAITools(tools: ToolDefinition[]) {
  return tools.map((tool) => ({
    type: 'function',
    function: {
      name: tool.name,
      description: tool.description,
      parameters: tool.parameters,
    },
  }));
}

function formatAnthropicTools(tools: ToolDefinition[]) {
  return tools.map((tool) => ({
    name: tool.name,
    description: tool.description,
    input_schema: tool.parameters,
  }));
}

function safeJsonParse(raw: string): Record<string, unknown> {
  if (!raw || typeof raw !== 'string') return {};
  try {
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? (parsed as Record<string, unknown>) : {};
  } catch {
    return { raw };
  }
}

export async function callLLM(params: {
  config: ProviderConfig;
  messages: AgentMessage[];
  systemPrompt: string;
  tools: ToolDefinition[];
  signal?: AbortSignal;
  maxTokens?: number;
  fetchImpl?: typeof fetch;
}): Promise<LLMChatResponse> {
  const { config, messages, systemPrompt, tools, signal, maxTokens = 1400, fetchImpl = fetch } = params;

  if (!config.baseUrl.trim()) {
    throw new Error('Provider Base URL is required.');
  }
  if (!config.model.trim()) {
    throw new Error('Model name is required.');
  }

  if (config.format === 'anthropic') {
    return callAnthropic({ config, messages, systemPrompt, tools, signal, maxTokens, fetchImpl });
  }
  return callOpenAICompatible({ config, messages, systemPrompt, tools, signal, maxTokens, fetchImpl });
}

async function callOpenAICompatible(params: {
  config: ProviderConfig;
  messages: AgentMessage[];
  systemPrompt: string;
  tools: ToolDefinition[];
  signal?: AbortSignal;
  maxTokens: number;
  fetchImpl: typeof fetch;
}): Promise<LLMChatResponse> {
  const { config, messages, systemPrompt, tools, signal, maxTokens, fetchImpl } = params;
  const endpoint = buildOpenAIEndpoint(config.baseUrl);

  const wireMessages: Array<Record<string, unknown>> = [
    { role: 'system', content: systemPrompt },
  ];

  for (const msg of messages) {
    if (msg.role === 'system') continue;

    if (msg.role === 'tool') {
      wireMessages.push({
        role: 'tool',
        tool_call_id: msg.toolCallId || `call_${Date.now()}`,
        content: msg.content,
      });
      continue;
    }

    if (msg.role === 'assistant' && msg.toolCalls && msg.toolCalls.length > 0) {
      wireMessages.push({
        role: 'assistant',
        content: msg.content || null,
        tool_calls: msg.toolCalls.map((tc) => ({
          id: tc.id,
          type: 'function',
          function: {
            name: tc.name,
            arguments: JSON.stringify(tc.arguments ?? {}),
          },
        })),
      });
      continue;
    }

    if (msg.images && msg.images.length > 0 && config.supportsVision) {
      const contentParts: Array<Record<string, unknown>> = [
        { type: 'text', text: msg.content || 'Analyze the attached screen image.' },
        ...msg.images.map((img) => ({
          type: 'image_url',
          image_url: {
            url: `data:${img.mimeType};base64,${img.base64}`,
          },
        })),
      ];
      wireMessages.push({ role: msg.role, content: contentParts });
    } else {
      wireMessages.push({ role: msg.role, content: msg.content });
    }
  }

  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };
  if (config.apiKey.trim()) {
    headers['Authorization'] = `Bearer ${config.apiKey.trim()}`;
  }
  if (config.preset === 'openrouter') {
    headers['HTTP-Referer'] = 'https://jb-assistant.local';
    headers['X-Title'] = 'JB Desktop AI Assistant';
  }

  const body: Record<string, unknown> = {
    model: config.model.trim(),
    messages: wireMessages,
    max_tokens: maxTokens,
  };

  if (tools.length > 0) {
    body.tools = formatOpenAITools(tools);
    body.tool_choice = 'auto';
  }

  const response = await fetchImpl(endpoint, {
    method: 'POST',
    headers,
    body: JSON.stringify(body),
    signal,
  });

  if (!response.ok) {
    const errText = await response.text().catch(() => '');
    throw new Error(`Provider returned HTTP ${response.status}: ${errText.slice(0, 320) || response.statusText}`);
  }

  const json = (await response.json()) as {
    model?: string;
    choices?: Array<{
      message?: {
        content?: string | Array<{ type?: string; text?: string }>;
        tool_calls?: Array<{
          id?: string;
          function?: { name?: string; arguments?: string };
        }>;
      };
    }>;
    usage?: { prompt_tokens?: number; completion_tokens?: number };
  };

  const message = json.choices?.[0]?.message;
  const content = Array.isArray(message?.content)
    ? message.content.map((p) => p.text ?? '').join('')
    : message?.content ?? '';

  const toolCalls: ToolCallRequest[] = (message?.tool_calls ?? [])
    .filter((tc) => Boolean(tc.function?.name))
    .map((tc, index) => ({
      id: tc.id || `call_${Date.now()}_${index}`,
      name: tc.function?.name || 'unknown',
      arguments: safeJsonParse(tc.function?.arguments || '{}'),
    }));

  return {
    content: content.trim(),
    toolCalls,
    modelUsed: json.model || config.model,
    usage: json.usage
      ? {
          promptTokens: json.usage.prompt_tokens,
          completionTokens: json.usage.completion_tokens,
        }
      : undefined,
  };
}

async function callAnthropic(params: {
  config: ProviderConfig;
  messages: AgentMessage[];
  systemPrompt: string;
  tools: ToolDefinition[];
  signal?: AbortSignal;
  maxTokens: number;
  fetchImpl: typeof fetch;
}): Promise<LLMChatResponse> {
  const { config, messages, systemPrompt, tools, signal, maxTokens, fetchImpl } = params;
  const endpoint = buildAnthropicEndpoint(config.baseUrl);

  const wireMessages: Array<Record<string, unknown>> = [];

  for (const msg of messages) {
    if (msg.role === 'system') continue;

    if (msg.role === 'tool') {
      wireMessages.push({
        role: 'user',
        content: [
          {
            type: 'tool_result',
            tool_use_id: msg.toolCallId || `tool_${Date.now()}`,
            content: msg.content,
          },
        ],
      });
      continue;
    }

    if (msg.role === 'assistant' && msg.toolCalls && msg.toolCalls.length > 0) {
      const blocks: Array<Record<string, unknown>> = [];
      if (msg.content) {
        blocks.push({ type: 'text', text: msg.content });
      }
      for (const tc of msg.toolCalls) {
        blocks.push({
          type: 'tool_use',
          id: tc.id,
          name: tc.name,
          input: tc.arguments ?? {},
        });
      }
      wireMessages.push({ role: 'assistant', content: blocks });
      continue;
    }

    if (msg.images && msg.images.length > 0 && config.supportsVision) {
      const blocks: Array<Record<string, unknown>> = msg.images.map((img) => ({
        type: 'image',
        source: {
          type: 'base64',
          media_type: img.mimeType,
          data: img.base64,
        },
      }));
      blocks.push({ type: 'text', text: msg.content || 'Analyze the attached screen image.' });
      wireMessages.push({ role: msg.role, content: blocks });
    } else {
      wireMessages.push({ role: msg.role, content: msg.content });
    }
  }

  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    'anthropic-version': '2023-06-01',
  };
  if (config.apiKey.trim()) {
    headers['x-api-key'] = config.apiKey.trim();
  }

  const body: Record<string, unknown> = {
    model: config.model.trim(),
    system: systemPrompt,
    messages: wireMessages,
    max_tokens: maxTokens,
  };

  if (tools.length > 0) {
    body.tools = formatAnthropicTools(tools);
  }

  const response = await fetchImpl(endpoint, {
    method: 'POST',
    headers,
    body: JSON.stringify(body),
    signal,
  });

  if (!response.ok) {
    const errText = await response.text().catch(() => '');
    throw new Error(`Anthropic API returned HTTP ${response.status}: ${errText.slice(0, 320) || response.statusText}`);
  }

  const json = (await response.json()) as {
    model?: string;
    content?: Array<{
      type: string;
      text?: string;
      id?: string;
      name?: string;
      input?: Record<string, unknown>;
    }>;
    usage?: { input_tokens?: number; output_tokens?: number };
  };

  const textParts: string[] = [];
  const toolCalls: ToolCallRequest[] = [];

  for (const block of json.content ?? []) {
    if (block.type === 'text' && block.text) {
      textParts.push(block.text);
    } else if (block.type === 'tool_use' && block.name) {
      toolCalls.push({
        id: block.id || `tool_${Date.now()}_${toolCalls.length}`,
        name: block.name,
        arguments: block.input ?? {},
      });
    }
  }

  return {
    content: textParts.join('\n').trim(),
    toolCalls,
    modelUsed: json.model || config.model,
    usage: json.usage
      ? {
          promptTokens: json.usage.input_tokens,
          completionTokens: json.usage.output_tokens,
        }
      : undefined,
  };
}

export async function testProviderConnection(
  config: ProviderConfig,
  fetchImpl?: typeof fetch
): Promise<ConnectionTestResult> {
  const started = Date.now();
  try {
    const result = await callLLM({
      config,
      systemPrompt: 'You are JB. Reply concisely with "JB link verified."',
      messages: [
        {
          id: 'ping',
          role: 'user',
          content: 'Connection test. Reply briefly confirming readiness.',
          timestamp: Date.now(),
        },
      ],
      tools: [],
      maxTokens: 48,
      fetchImpl,
    });
    return {
      ok: true,
      latencyMs: Date.now() - started,
      model: result.modelUsed,
      reply: result.content || 'OK',
    };
  } catch (err) {
    return {
      ok: false,
      latencyMs: Date.now() - started,
      model: config.model,
      error: err instanceof Error ? err.message : String(err),
    };
  }
}
