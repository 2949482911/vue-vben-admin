export interface ImageRect {
  height: number;
  width: number;
  x: number;
  y: number;
}

export interface AnnotatedImageResult {
  blob: Blob;
  height: number;
  width: number;
}

function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value));
}

export function rectFromPoints(
  start: { x: number; y: number },
  end: { x: number; y: number },
): ImageRect {
  const x = clamp(Math.min(start.x, end.x), 0, 1);
  const y = clamp(Math.min(start.y, end.y), 0, 1);
  const right = clamp(Math.max(start.x, end.x), 0, 1);
  const bottom = clamp(Math.max(start.y, end.y), 0, 1);
  return { height: bottom - y, width: right - x, x, y };
}

export function isMeaningfulRect(rect: ImageRect) {
  return rect.width >= 0.01 && rect.height >= 0.01;
}

export function annotationFileName(
  label: string | undefined,
  count: number,
) {
  const base = (label || '图片')
    .trim()
    .replaceAll(/[\\/:*?"<>|\s]+/g, '_')
    .replace(/^\.+|\.+$/g, '')
    .slice(0, 40);
  return `${base || '图片'}-annotated-${Math.max(1, count)}.png`;
}

/**
 * 将图片与归一化红框合成 PNG。框使用红色描边 + 浅红底，便于广告素材审阅/圈出重点。
 * 远程图片需要 OSS 允许 CORS，否则 canvas 会因污染而无法导出。
 */
export async function annotateImageToBlob(
  image: HTMLImageElement,
  rects: ImageRect[],
  maxEdge = 2048,
): Promise<AnnotatedImageResult> {
  if (!image.naturalWidth || !image.naturalHeight) {
    throw new Error('图片尚未加载完成，无法标注');
  }
  if (!rects.length) {
    throw new Error('请先在图片上画出至少一个标注框');
  }
  const limit =
    Number.isFinite(maxEdge) && maxEdge > 0 ? maxEdge : 2048;
  const scale = Math.min(
    1,
    limit / Math.max(image.naturalWidth, image.naturalHeight),
  );
  const width = Math.max(1, Math.round(image.naturalWidth * scale));
  const height = Math.max(1, Math.round(image.naturalHeight * scale));
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext('2d');
  if (!context) {
    throw new Error('当前浏览器不支持图片标注');
  }
  context.drawImage(image, 0, 0, width, height);
  context.lineWidth = Math.max(3, Math.round(width * 0.005));
  context.strokeStyle = '#ff4d4f';
  context.fillStyle = 'rgba(255, 77, 79, 0.16)';
  for (const rect of rects) {
    const x = Math.round(rect.x * width);
    const y = Math.round(rect.y * height);
    const rectWidth = Math.max(1, Math.round(rect.width * width));
    const rectHeight = Math.max(1, Math.round(rect.height * height));
    context.fillRect(x, y, rectWidth, rectHeight);
    context.strokeRect(x, y, rectWidth, rectHeight);
  }
  const blob = await new Promise<Blob>((resolve, reject) => {
    try {
      canvas.toBlob((result) => {
        if (result) {
          resolve(result);
        } else {
          reject(new Error('标注图片导出失败'));
        }
      }, 'image/png');
    } catch (error) {
      reject(
        error instanceof Error
          ? error
          : new Error('标注图片导出失败，请确认图片允许跨域访问'),
      );
    }
  });
  return { blob, height, width };
}
