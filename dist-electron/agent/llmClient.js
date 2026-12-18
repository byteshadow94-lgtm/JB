"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.callLLM = callLLM;
exports.testProviderConnection = testProviderConnection;
function normalizeBaseUrl(raw) {
    return raw.trim().replace(/\/+$/, '');
}
function buildOpenAIEndpoint(baseUrl) {
    const clean = normalizeBaseUrl(baseUrl);
    if (clean.endsWith('/chat/completions'))
        return clean;
    if (clean.endsWith('/v1') || /\/v\d+$/.test(clean))
        return `${clean}/chat/completions`;
    return `${clean}/v1/chat/completions`;
}
function buildAnthropicEndpoint(baseUrl) {
    const clean = normalizeBaseUrl(baseUrl);
    if (clean.endsWith('/messages'))
        return clean;
    if (clean.endsWith('/v1'))
        return `${clean}/messages`;
    return `${clean}/v1/messages`;
}
function formatOpenAITools(tools) {
    return tools.map((tool) => ({
        type: 'function',
        function: {
            name: tool.name,
            description: tool.description,
            parameters: tool.parameters,
        },
    }));
}
function formatAnthropicTools(tools) {
    return tools.map((tool) => ({
        name: tool.name,
        description: tool.description,
        input_schema: tool.parameters,
    }));
}
function safeJsonParse(raw) {
    if (!raw || typeof raw !== 'string')
        return {};
    try {
        const parsed = JSON.parse(raw);
        return parsed && typeof parsed === 'object' ? parsed : {};
    }
    catch {
        return { raw };
    }
}
async function callLLM(params) {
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
async function callOpenAICompatible(params) {
    const { config, messages, systemPrompt, tools, signal, maxTokens, fetchImpl } = params;
    const endpoint = buildOpenAIEndpoint(config.baseUrl);
    const wireMessages = [
        { role: 'system', content: systemPrompt },
    ];
    for (const msg of messages) {
        if (msg.role === 'system')
            continue;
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
            const contentParts = [
                { type: 'text', text: msg.content || 'Analyze the attached screen image.' },
                ...msg.images.map((img) => ({
                    type: 'image_url',
                    image_url: {
                        url: `data:${img.mimeType};base64,${img.base64}`,
                    },
                })),
            ];
            wireMessages.push({ role: msg.role, content: contentParts });
        }
        else {
            wireMessages.push({ role: msg.role, content: msg.content });
        }
    }
    const headers = {
        'Content-Type': 'application/json',
    };
    if (config.apiKey.trim()) {
        headers['Authorization'] = `Bearer ${config.apiKey.trim()}`;
    }
    if (config.preset === 'openrouter') {
        headers['HTTP-Referer'] = 'https://jb-assistant.local';
        headers['X-Title'] = 'JB Desktop AI Assistant';
    }
    const body = {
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
    const json = (await response.json());
    const message = json.choices?.[0]?.message;
    const content = Array.isArray(message?.content)
        ? message.content.map((p) => p.text ?? '').join('')
        : message?.content ?? '';
    const toolCalls = (message?.tool_calls ?? [])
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
async function callAnthropic(params) {
    const { config, messages, systemPrompt, tools, signal, maxTokens, fetchImpl } = params;
    const endpoint = buildAnthropicEndpoint(config.baseUrl);
    const wireMessages = [];
    for (const msg of messages) {
        if (msg.role === 'system')
            continue;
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
            const blocks = [];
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
            const blocks = msg.images.map((img) => ({
                type: 'image',
                source: {
                    type: 'base64',
                    media_type: img.mimeType,
                    data: img.base64,
                },
            }));
            blocks.push({ type: 'text', text: msg.content || 'Analyze the attached screen image.' });
            wireMessages.push({ role: msg.role, content: blocks });
        }
        else {
            wireMessages.push({ role: msg.role, content: msg.content });
        }
    }
    const headers = {
        'Content-Type': 'application/json',
        'anthropic-version': '2023-06-01',
    };
    if (config.apiKey.trim()) {
        headers['x-api-key'] = config.apiKey.trim();
    }
    const body = {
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
    const json = (await response.json());
    const textParts = [];
    const toolCalls = [];
    for (const block of json.content ?? []) {
        if (block.type === 'text' && block.text) {
            textParts.push(block.text);
        }
        else if (block.type === 'tool_use' && block.name) {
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
async function testProviderConnection(config, fetchImpl) {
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
    }
    catch (err) {
        return {
            ok: false,
            latencyMs: Date.now() - started,
            model: config.model,
            error: err instanceof Error ? err.message : String(err),
        };
    }
}
