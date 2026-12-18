"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.buildSystemPrompt = buildSystemPrompt;
exports.runAgentLoop = runAgentLoop;
const llmClient_1 = require("./llmClient");
const safetyClassifier_1 = require("./safetyClassifier");
function buildSystemPrompt(settings, activeWindow, memories, platform) {
    const memoryBlock = memories.length > 0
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
        `1. When interacting with Windows apps, prefer ui_get_tree + ui_click_element (semantic control names) or screenshot_som + ui_click_mark (numbered elements) before blind coordinate clicking. Fall back to screenshot + vision click if no UI Automation element matches.`,
        `2. Execute only the tools needed to accomplish the goal, verify results, and summarize clearly when done.`,
        `3. If a tool reports it is desktop-only while in Web Preview mode, explain clearly that it works in the Electron desktop build and offer a web-compatible alternative if available.`,
        `4. Never claim an action succeeded unless the tool returned ok: true.`,
        `5. Use window_manage for window layout/virtual desktops, process_manager for processes/admin launches, system_settings for allowlisted Windows settings, winget_manage for software install/uninstall, file_search (Everything CLI) + document_read for PDFs/DOCX/XLSX/images, and macro_list/macro_run for saved macros.`,
        `6. For software building, use dev_scaffold_project, dev_write_file, dev_run_tests, dev_git_status, and dev_platform_connect. For security, only assist with defensive checks (security_scan_secrets for catching leaked credentials, code hardening, and report formatting). Refuse requests to run offensive scanning, exploitation, or brand/login impersonation.`,
    ].join('\n\n');
}
async function runAgentLoop(options) {
    const { settings, history, userText, activeWindow = 'JB HUD', memories = [], registry, signal, platform, onEvent, requestApproval, customFetch, callLLMOverride, initialImages, annotateSomImage, } = options;
    const workingMessages = [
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
    const ctx = {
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
            const invoke = callLLMOverride ?? llmClient_1.callLLM;
            response = await invoke({
                config: settings.provider,
                messages: workingMessages,
                systemPrompt,
                tools,
                signal,
                fetchImpl: customFetch,
            });
        }
        catch (err) {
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
            const assistantMsg = {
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
            const { risk, reason } = (0, safetyClassifier_1.classifyToolRisk)(tc, toolDef);
            const needsConfirm = (0, safetyClassifier_1.shouldRequestConfirmation)(settings.safetyMode, risk);
            const logEntry = {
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
                const confirmReq = (0, safetyClassifier_1.buildConfirmationRequest)(tc, risk, reason);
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
            let frameBase64 = result.imageBase64;
            let frameMimeType = result.imageMimeType;
            const somPayload = result.data && typeof result.data === 'object'
                ? result.data
                : undefined;
            const somElements = Array.isArray(somPayload?.elements) ? somPayload.elements : undefined;
            if (frameBase64 && frameMimeType && somElements?.length && annotateSomImage) {
                const annotated = await annotateSomImage(frameBase64, frameMimeType, somElements, somPayload?.display);
                frameBase64 = annotated.base64;
                frameMimeType = annotated.mimeType;
            }
            if (frameBase64 && frameMimeType) {
                onEvent({
                    type: 'screenshot',
                    base64: frameBase64,
                    mimeType: frameMimeType,
                    somElements,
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
            // Attach fresh (and Set-of-Marks annotated when available) screenshot image for vision models
            if (frameBase64 && frameMimeType && settings.provider.supportsVision) {
                workingMessages.push({
                    id: `user_img_${Date.now()}`,
                    role: 'user',
                    content: somElements?.length
                        ? `Here is the Set-of-Marks annotated screen from ${tc.name} (${somElements.length} numbered controls). Call ui_click_mark with the matching markId or continue the task.`
                        : `Here is the captured screen from ${tc.name}. Continue the task based on what you see.`,
                    timestamp: Date.now(),
                    images: [
                        {
                            base64: frameBase64,
                            mimeType: frameMimeType,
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
