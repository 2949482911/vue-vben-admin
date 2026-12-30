export interface CropSelection {
  height: number;
  width: number;
  x: number;
  y: number;
}

export interface CropPixels {
  height: number;
  width: number;
  x: number;
  y: number;
}

export interface CropImageResult extends CropPixels {
  blob: Blob;
}

const MIN_SELECTION = 0.01;

function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value));
}

function normalize(selection: CropSelection): CropSelection {
  const x = clamp(Number.isFinite(selection.x) ? selection.x : 0, 0, 1 - MIN_SELECTION);
  const y = clamp(Number.isFinite(selection.y) ? selection.y : 0, 0, 1 - MIN_SELECTION);
  return {
    height: clamp(selection.height, MIN_SELECTION, 1 - y),
    width: clamp(selection.width, MIN_SELECTION, 1 - x),
    x,
    y,
  };
}

export function selectionFromPoints(
  start: { x: number; y: number },
  end: { x: number; y: number },
): CropSelection {
  const x = clamp(Math.min(start.x, end.x), 0, 1);
  const y = clamp(Math.min(start.y, end.y), 0, 1);
  const width = Math.abs(start.x - end.x);
  const height = Math.abs(start.y - end.y);
  return normalize({ height, width, x, y });
}

export function cropPixels(
  selection: CropSelection,
  naturalWidth: number,
  naturalHeight: number,
): CropPixels {
  if (
    !Number.isFinite(naturalWidth) ||
    !Number.isFinite(naturalHeight) ||
    naturalWidth <= 0 ||
    naturalHeight <= 0
  ) {
    throw new Error('图片尺寸无效，无法裁剪');
  }
  const s = normalize(selection);
  const x = Math.min(naturalWidth - 1, Math.floor(s.x * naturalWidth));
  const y = Math.min(naturalHeight - 1, Math.floor(s.y * naturalHeight));
  return {
    height: Math.max(
      1,
      Math.min(naturalHeight - y, Math.round(s.height * naturalHeight)),
    ),
    width: Math.max(
      1,
      Math.min(naturalWidth - x, Math.round(s.width * naturalWidth)),
    ),
    x,
    y,
  };
}

export function imageCropFileName(label: string | undefined, pixels: CropPixels) {
  const base = (label || '图片')
    .trim()
    .replaceAll(/[\\/:*?"<>|\s]+/g, '_')
    .replace(/^\.+|\.+$/g, '')
    .slice(0, 40);
  return `${base || '图片'}-crop-${pixels.width}x${pixels.height}.png`;
}

export async function cropImageToBlob(
  image: HTMLImageElement,
  pixels: CropPixels,
  maxEdge = 2048,
): Promise<CropImageResult> {
  if (!image.naturalWidth || !image.naturalHeight) {
    throw new Error('图片尚未加载完成，无法裁剪');
  }
  const limit =
    Number.isFinite(maxEdge) && maxEdge > 0 ? maxEdge : 2048;
  const scale = Math.min(
    1,
    limit / Math.max(pixels.width, pixels.height),
  );
  const width = Math.max(1, Math.round(pixels.width * scale));
  const height = Math.max(1, Math.round(pixels.height * scale));
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext('2d');
  if (!context) {
    throw new Error('当前浏览器不支持图片裁剪');
  }
  context.drawImage(
    image,
    pixels.x,
    pixels.y,
    pixels.width,
    pixels.height,
    0,
    0,
    width,
    height,
  );
  const blob = await new Promise<Blob>((resolve, reject) => {
    try {
      canvas.toBlob((result) => {
        if (result) {
          resolve(result);
        } else {
          reject(new Error('裁剪图片导出失败'));
        }
      }, 'image/png');
    } catch (error) {
      reject(
        error instanceof Error
          ? error
          : new Error('裁剪图片导出失败，请确认图片允许跨域访问'),
      );
    }
  });
  return { blob, height, width, x: pixels.x, y: pixels.y };
}
