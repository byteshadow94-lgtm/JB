"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.runDesktopAction = runDesktopAction;
exports.scaleCoordinates = scaleCoordinates;
async function runDesktopAction(toolName, args, ctx, fallbackMessage) {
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
function scaleCoordinates(x, y, displayScale = 1, offsetX = 0, offsetY = 0) {
    const safeScale = Number.isFinite(displayScale) && displayScale > 0 ? displayScale : 1;
    return {
        x: Math.round(x * safeScale + offsetX),
        y: Math.round(y * safeScale + offsetY),
    };
}
