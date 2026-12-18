"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.screenshotTool = void 0;
const _bridge_1 = require("./_bridge");
exports.screenshotTool = {
    name: 'screenshot',
    description: 'Captures the current screen (supports multi-monitor display index) and returns a PNG image for vision inspection.',
    category: 'screen',
    riskLevel: 'safe',
    parameters: {
        type: 'object',
        properties: {
            monitorIndex: {
                type: 'number',
                description: 'Zero-based monitor index to capture (default 0 for primary display).',
                default: 0,
            },
        },
    },
    execute: async (args, ctx) => {
        if (ctx.platform === 'electron') {
            return (0, _bridge_1.runDesktopAction)('screenshot', args, ctx, 'Electron screenshot bridge unavailable.');
        }
        // Browser preview: try Screen Capture API when permitted
        if (typeof navigator !== 'undefined' && navigator.mediaDevices?.getDisplayMedia) {
            try {
                const stream = await navigator.mediaDevices.getDisplayMedia({
                    video: { cursor: 'always' },
                    audio: false,
                });
                const video = document.createElement('video');
                video.srcObject = stream;
                await video.play();
                const canvas = document.createElement('canvas');
                const maxWidth = 1280;
                const ratio = video.videoWidth > maxWidth ? maxWidth / video.videoWidth : 1;
                canvas.width = Math.max(1, Math.round(video.videoWidth * ratio));
                canvas.height = Math.max(1, Math.round(video.videoHeight * ratio));
                const g = canvas.getContext('2d');
                g?.drawImage(video, 0, 0, canvas.width, canvas.height);
                stream.getTracks().forEach((t) => t.stop());
                const dataUrl = canvas.toDataURL('image/png');
                const base64 = dataUrl.split(',')[1] ?? '';
                return {
                    ok: true,
                    summary: `Captured browser display frame (${canvas.width}x${canvas.height}).`,
                    imageBase64: base64,
                    imageMimeType: 'image/png',
                    data: { width: canvas.width, height: canvas.height },
                };
            }
            catch (err) {
                return {
                    ok: false,
                    summary: 'Screen capture was cancelled or denied by the browser.',
                    error: err instanceof Error ? err.message : String(err),
                };
            }
        }
        return (0, _bridge_1.runDesktopAction)('screenshot', args, ctx, 'Screen capture requires browser display permission or the JB Electron desktop build.');
    },
};
