export interface VideoFrameSize {
  height: number;
  width: number;
}

export interface CapturedVideoFrame extends VideoFrameSize {
  blob: Blob;
  timeSeconds: number;
}

export function frameFileName(label: string | undefined, timeSeconds: number) {
  const base = (label || '视频')
    .trim()
    .replaceAll(/[\\/:*?"<>|\s]+/g, '_')
    .replace(/^\.+|\.+$/g, '')
    .slice(0, 48);
  const time = Number.isFinite(timeSeconds)
    ? Math.max(0, timeSeconds).toFixed(1)
    : '0.0';
  return `${base || '视频'}-frame-${time}s.png`;
}

export function resolveFrameSize(
  width: number,
  height: number,
  maxEdge = 1920,
): VideoFrameSize {
  if (!Number.isFinite(width) || !Number.isFinite(height) || width <= 0 || height <= 0) {
    throw new Error('视频尺寸无效，无法截帧');
  }
  const limit = Number.isFinite(maxEdge) && maxEdge > 0 ? maxEdge : 1920;
  const scale = Math.min(1, limit / Math.max(width, height));
  return {
    height: Math.max(1, Math.round(height * scale)),
    width: Math.max(1, Math.round(width * scale)),
  };
}

/**
 * 浏览器端从当前视频帧绘制 PNG。
 * 远程视频需要 OSS 返回 CORS 允许，否则浏览器会因 canvas 污染拒绝导出。
 */
export async function captureVideoFrame(
  video: HTMLVideoElement,
  maxEdge = 1920,
): Promise<CapturedVideoFrame> {
  const sourceWidth = video.videoWidth;
  const sourceHeight = video.videoHeight;
  const size = resolveFrameSize(sourceWidth, sourceHeight, maxEdge);
  const canvas = document.createElement('canvas');
  canvas.width = size.width;
  canvas.height = size.height;
  const context = canvas.getContext('2d');
  if (!context) {
    throw new Error('当前浏览器不支持画布截帧');
  }
  context.drawImage(video, 0, 0, size.width, size.height);
  const blob = await new Promise<Blob>((resolve, reject) => {
    try {
      canvas.toBlob((result) => {
        if (result) {
          resolve(result);
        } else {
          reject(new Error('截帧导出失败'));
        }
      }, 'image/png');
    } catch (error) {
      reject(
        error instanceof Error
          ? error
          : new Error('截帧导出失败，请确认视频允许跨域访问'),
      );
    }
  });
  return {
    blob,
    height: size.height,
    timeSeconds: video.currentTime || 0,
    width: size.width,
  };
}
