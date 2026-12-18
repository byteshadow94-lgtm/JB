import type { ToolExecutionContext, ToolResult } from '../agent/types';

export interface DesktopToolAdapter {
  invoke: (
    toolName: string,
    args: Record<string, unknown>,
    ctx: ToolExecutionContext
  ) => Promise<ToolResult>;
}

declare global {
  // Injected by Electron main process or preload bridge
  var __jbDesktopAdapter: DesktopToolAdapter | undefined;
}

export async function runDesktopAction(
  toolName: string,
  args: Record<string, unknown>,
  ctx: ToolExecutionContext,
  fallbackMessage: string
): Promise<ToolResult> {
  if (typeof globalThis.__jbDesktopAdapter?.invoke === 'function') {
    return globalThis.__jbDesktopAdapter.invoke(toolName, args, ctx);
  }

  return {
    ok: false,
    simulated: true,
    summary: fallbackMessage,
    data: { toolName, args, requiresDesktop: true },
    error: 'DESKTOP_RUNTIME_REQUIRED',
  };
}

export function scaleCoordinates(
  x: number,
  y: number,
  displayScale = 1,
  offsetX = 0,
  offsetY = 0
): { x: number; y: number } {
  const safeScale = Number.isFinite(displayScale) && displayScale > 0 ? displayScale : 1;
  return {
    x: Math.round(x * safeScale + offsetX),
    y: Math.round(y * safeScale + offsetY),
  };
}
