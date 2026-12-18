import { callLLM } from './llmClient';
import {
  buildConfirmationRequest,
  classifyToolRisk,
  shouldRequestConfirmation,
} from './safetyClassifier';
import { ToolRegistry } from './toolRegistry';
import type {
  ActionLogEntry,
  AgentEvent,
  AgentMessage,
  JBSettings,
  MemoryEntry,
  PendingConfirmation,
  ToolExecutionContext,
} from './types';

export interface AgentRunOptions {
  settings: JBSettings;
  history: AgentMessage[];
  userText: string;
  activeWindow?: string;
  memories?: MemoryEntry[];
  registry: ToolRegistry;
  signal: AbortSignal;
  platform: 'electron' | 'web';
  onEvent: (event: AgentEvent) => void;
  requestApproval: (req: PendingConfirmation) => Promise<boolean>;
  customFetch?: typeof fetch;
  callLLMOverride?: typeof callLLM;
  initialImages?: Array<{ base64: string; mimeType: string; label?: string }>;
}

export function buildSystemPrompt(
  settings: JBSettings,
  activeWindow: string,
  memories: MemoryEntry[],
  platform: 'electron' | 'web'
): string {
  const memoryBlock =
    memories.length > 0
      ? memories
          .slice(0, 18)
          .map((m) => `- ${m.key}: ${m.value}`)
          .join('\n')
      : '- No stored memories yet.';

  const userName = settings.userName?.trim() || 'User';

  return [
    `You are JB, a calm, sharp, Jarvis-style personal desktop AI assistant built for ${userName}.`,
    `Be concise, direct, and helpful. Avoid filler, emojis, and robotic boilerplate.`,
    `Runtime mode: ${platform === 'electron' ? 'Windows/Desktop Electron (full native control)' : 'Web Preview HUD (browser tools + desktop tool blueprints)'}.`,
    `Active window context: ${activeWindow || 'JB Command Console'}.`,
    `Safety mode: ${settings.safetyMode}. Dangerous actions always require confirmation.`,
    `Persistent memory about ${userName}:\n${memoryBlock}`,
    `Agent loop rules:`,
    `1. When asked to inspect or act on the screen, call screenshot first so you can see the current state.`,
    `2. Execute only the tools needed to accomplish the goal, verify results, and summarize clearly when done.`,
    `3. If a tool reports it is desktop-only while in Web Preview mode, explain clearly that it works in the Electron desktop build and offer a web-compatible alternative if available.`,
    `4. Never claim an action succeeded unless the tool returned ok: true.`,
  ].join('\n\n');
}

export async function runAgentLoop(options: AgentRunOptions): Promise<AgentMessage[]> {
  const {
    settings,
    history,
    userText,
    activeWindow = 'JB HUD',
    memories = [],
    registry,
    signal,
    platform,
    onEvent,
    requestApproval,
    customFetch,
    callLLMOverride,
    initialImages,
  } = options;

  const workingMessages: AgentMessage[] = [
    ...history.slice(-24),
    {
      id: `user_${Date.now()}`,
      role: 'user',
      content: userText,
      timestamp: Date.now(),
      images: initialImages,
    },
  ];

  const systemPrompt = buildSystemPrompt(settings, activeWindow, memories, platform);
  const tools = registry.listForPlatform(platform);
  const maxSteps = Math.max(1, Math.min(settings.maxAgentSteps || 8, 16));

  const ctx: ToolExecutionContext = {
    signal,
    platform,
    emitLog: (message) => onEvent({ type: 'thinking', message }),
  };

  for (let step = 1; step <= maxSteps; step++) {
    if (signal.aborted) {
      onEvent({ type: 'aborted', reason: 'Stopped by emergency hotkey or user command.' });
      return workingMessages;
    }

    const stepId = `step_${step}_${Date.now()}`;
    onEvent({
      type: 'step',
      step: {
        id: stepId,
        label: step === 1 ? 'Analyzing request' : `Reasoning step ${step}`,
        status: 'active',
      },
    });
    onEvent({ type: 'thinking', message: `Thinking (step ${step}/${maxSteps})` });

    let response;
    try {
      const invoke = callLLMOverride ?? callLLM;
      response = await invoke({
        config: settings.provider,
        messages: workingMessages,
        systemPrompt,
        tools,
        signal,
        fetchImpl: customFetch,
      });
    } catch (err) {
      if (signal.aborted) {
        onEvent({ type: 'aborted', reason: 'Agent halted immediately.' });
        return workingMessages;
      }
      const message = err instanceof Error ? err.message : String(err);
      onEvent({
        type: 'step',
        step: { id: stepId, label: `Step ${step} failed`, status: 'failed', detail: message },
      });
      onEvent({ type: 'error', message });
      return workingMessages;
    }

    if (signal.aborted) {
      onEvent({ type: 'aborted', reason: 'Agent halted immediately.' });
      return workingMessages;
    }

    // No tool calls means final natural response
    if (!response.toolCalls || response.toolCalls.length === 0) {
      const assistantMsg: AgentMessage = {
        id: `asst_${Date.now()}`,
        role: 'assistant',
        content: response.content || 'Done.',
        timestamp: Date.now(),
      };
      workingMessages.push(assistantMsg);
      onEvent({
        type: 'step',
        step: { id: stepId, label: 'Response ready', status: 'done' },
      });
      onEvent({
        type: 'assistant_message',
        content: assistantMsg.content,
        modelUsed: response.modelUsed,
      });
      onEvent({ type: 'done', summary: assistantMsg.content });
      return workingMessages;
    }

    // Append assistant turn carrying tool calls
    workingMessages.push({
      id: `asst_tc_${Date.now()}_${step}`,
      role: 'assistant',
      content: response.content || '',
      timestamp: Date.now(),
      toolCalls: response.toolCalls,
    });

    if (response.content) {
      onEvent({
        type: 'assistant_message',
        content: response.content,
        modelUsed: response.modelUsed,
      });
    }

    onEvent({
      type: 'step',
      step: {
        id: stepId,
        label: `Running ${response.toolCalls.length} tool call${response.toolCalls.length > 1 ? 's' : ''}`,
        status: 'done',
      },
    });

    // Execute requested tools sequentially for clear safety prompts & log ordering
    for (const tc of response.toolCalls) {
      if (signal.aborted) {
        onEvent({ type: 'aborted', reason: 'Agent halted before tool execution.' });
        return workingMessages;
      }

      const toolDef = registry.get(tc.name);
      const { risk, reason } = classifyToolRisk(tc, toolDef);
      const needsConfirm = shouldRequestConfirmation(settings.safetyMode, risk);

      const logEntry: ActionLogEntry = {
        id: `log_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        timestamp: Date.now(),
        toolName: tc.name,
        args: tc.arguments,
        risk,
        status: needsConfirm ? 'pending' : 'running',
        summary: needsConfirm ? `Awaiting approval: ${reason}` : `Executing ${tc.name}`,
      };
      onEvent({ type: 'log', entry: logEntry });

      if (needsConfirm) {
        const confirmReq = buildConfirmationRequest(tc, risk, reason);
        onEvent({ type: 'confirm_required', request: confirmReq });
        const approved = await requestApproval(confirmReq);
        if (signal.aborted) {
          onEvent({
            type: 'log',
            entry: { ...logEntry, status: 'aborted', summary: `Aborted ${tc.name}` },
          });
          onEvent({ type: 'aborted', reason: 'Stopped while awaiting approval.' });
          return workingMessages;
        }
        if (!approved) {
          onEvent({
            type: 'log',
            entry: { ...logEntry, status: 'denied', summary: `User denied ${tc.name}` },
          });
          workingMessages.push({
            id: `tool_denied_${Date.now()}`,
            role: 'tool',
            toolCallId: tc.id,
            toolName: tc.name,
            content: JSON.stringify({
              ok: false,
              summary: `User denied permission to run "${tc.name}". Choose a safer alternative or ask the user how to proceed.`,
            }),
            timestamp: Date.now(),
          });
          continue;
        }
        onEvent({
          type: 'log',
          entry: { ...logEntry, status: 'running', summary: `Approved — running ${tc.name}` },
        });
      }

      const startedAt = Date.now();
      const result = await registry.execute(tc.name, tc.arguments, ctx);
      const durationMs = Date.now() - startedAt;

      onEvent({
        type: 'log',
        entry: {
          ...logEntry,
          status: signal.aborted ? 'aborted' : result.ok ? 'success' : 'error',
          summary: result.summary,
          durationMs,
        },
      });

      if (result.imageBase64 && result.imageMimeType) {
        onEvent({
          type: 'screenshot',
          base64: result.imageBase64,
          mimeType: result.imageMimeType,
        });
      }

      workingMessages.push({
        id: `tool_res_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
        role: 'tool',
        toolCallId: tc.id,
        toolName: tc.name,
        content: JSON.stringify({
          ok: result.ok,
          summary: result.summary,
          data: result.data,
          error: result.error,
          simulated: result.simulated,
        }),
        timestamp: Date.now(),
      });

      // Attach fresh screenshot image so vision models see the screen on next turn
      if (result.imageBase64 && result.imageMimeType && settings.provider.supportsVision) {
        workingMessages.push({
          id: `user_img_${Date.now()}`,
          role: 'user',
          content: `Here is the captured screen from ${tc.name}. Continue the task based on what you see.`,
          timestamp: Date.now(),
          images: [
            {
              base64: result.imageBase64,
              mimeType: result.imageMimeType,
              label: tc.name,
            },
          ],
        });
      }
    }
  }

  onEvent({
    type: 'done',
    summary: `Reached maximum agent steps (${maxSteps}). Pause and review the action log.`,
  });
  return workingMessages;
}
