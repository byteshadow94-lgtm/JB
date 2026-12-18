import type { UIElementNode } from '../agent/types';

/**
 * Overlays numbered Set-of-Marks cyan bounding boxes onto a base64 screenshot
 * using an offscreen HTML5 canvas so vision models can reference elements by ID.
 */
export async function annotateScreenshotWithMarks(
  base64: string,
  mimeType: string,
  elements: UIElementNode[],
  display?: { x?: number; y?: number; width?: number; height?: number; scaleFactor?: number }
): Promise<{ base64: string; mimeType: string }> {
  if (!elements.length || typeof document === 'undefined' || typeof Image === 'undefined') {
    return { base64, mimeType };
  }

  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      try {
        const canvas = document.createElement('canvas');
        canvas.width = img.naturalWidth || img.width;
        canvas.height = img.naturalHeight || img.height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve({ base64, mimeType });
          return;
        }

        ctx.drawImage(img, 0, 0);

        const logicalW = display?.width && display.width > 0 ? display.width : canvas.width;
        const logicalH = display?.height && display.height > 0 ? display.height : canvas.height;
        const offsetX = display?.x ?? 0;
        const offsetY = display?.y ?? 0;
        const scaleX = canvas.width / logicalW;
        const scaleY = canvas.height / logicalH;

        ctx.lineWidth = Math.max(1.5, Math.min(3, canvas.width / 800));
        ctx.font = `bold ${Math.max(11, Math.round(canvas.width / 110))}px "JetBrains Mono", monospace`;
        ctx.textBaseline = 'top';

        for (const el of elements) {
          const x = (el.x - offsetX) * scaleX;
          const y = (el.y - offsetY) * scaleY;
          const w = el.width * scaleX;
          const h = el.height * scaleY;
          if (x + w < 0 || y + h < 0 || x > canvas.width || y > canvas.height) continue;

          ctx.strokeStyle = 'rgba(34, 211, 238, 0.9)';
          ctx.fillStyle = 'rgba(34, 211, 238, 0.12)';
          ctx.strokeRect(x, y, w, h);
          ctx.fillRect(x, y, w, h);

          const label = String(el.markId);
          const metrics = ctx.measureText(label);
          const padX = 5;
          const tagH = Math.max(15, Math.round(canvas.width / 95));
          const tagW = metrics.width + padX * 2;
          const tagY = y - tagH >= 0 ? y - tagH : y;

          ctx.fillStyle = '#0891b2';
          ctx.fillRect(x, tagY, tagW, tagH);
          ctx.fillStyle = '#f8fafc';
          ctx.fillText(label, x + padX, tagY + 2);
        }

        const dataUrl = canvas.toDataURL('image/png');
        const outBase64 = dataUrl.split(',')[1] || base64;
        resolve({ base64: outBase64, mimeType: 'image/png' });
      } catch {
        resolve({ base64, mimeType });
      }
    };
    img.onerror = () => resolve({ base64, mimeType });
    img.src = `data:${mimeType};base64,${base64}`;
  });
}
