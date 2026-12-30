export interface TimelineRulerTick {
  percent: number;
  seconds: number;
}

export interface TimelineTrackSegment {
  durationSeconds: number;
  endSeconds: number;
  index: number;
  leftPercent: number;
  startSeconds: number;
  widthPercent: number;
}

export interface TimelineLocation {
  index: number;
  relativeSeconds: number;
}

/** 预览 video.currentTime 是源视频绝对秒；换算成当前片段内相对时间并夹在 [0,duration]。 */
export function clipRelativeSeconds(
  currentSeconds: number,
  sourceStartSeconds: number,
  durationSeconds: number,
): number {
  const start =
    Number.isFinite(sourceStartSeconds) && sourceStartSeconds > 0
      ? sourceStartSeconds
      : 0;
  const duration =
    Number.isFinite(durationSeconds) && durationSeconds > 0
      ? durationSeconds
      : 0;
  const current = Number.isFinite(currentSeconds) ? currentSeconds : 0;
  return Math.min(Math.max(current - start, 0), duration);
}

/** 按片段真实时长生成比例条带；非法/非正时长按 0 处理，不产生负宽度。 */
export function buildTimelineTrack(durations: number[]): TimelineTrackSegment[] {
  const safe = durations.map((duration) =>
    Number.isFinite(duration) && duration > 0 ? duration : 0,
  );
  const total = safe.reduce((sum, duration) => sum + duration, 0);
  if (total <= 0) {
    return [];
  }
  let cursor = 0;
  return safe.map((duration, index) => {
    const startSeconds = cursor;
    const endSeconds = startSeconds + duration;
    cursor = endSeconds;
    return {
      durationSeconds: duration,
      endSeconds,
      index,
      leftPercent: (startSeconds / total) * 100,
      startSeconds,
      widthPercent: (duration / total) * 100,
    };
  });
}

/** 生成时间标尺刻度（含首尾）；divisions 限制在 1..12，避免过密。 */
export function buildTimelineRuler(
  totalSeconds: number,
  divisions = 4,
): TimelineRulerTick[] {
  if (!Number.isFinite(totalSeconds) || totalSeconds <= 0) {
    return [];
  }
  const count = Math.max(1, Math.min(12, Math.floor(divisions)));
  return Array.from({ length: count + 1 }, (_, index) => {
    const ratio = index / count;
    return {
      percent: ratio * 100,
      seconds: ratio * totalSeconds,
    };
  });
}

/**
 * 把时间标尺上的 0..1 比例位置换算成片段索引 + 片段内相对秒。
 * 用于点击标尺定位播放头；空轨/零时长返回 undefined。
 */
export function timelineLocationAtRatio(
  durations: number[],
  ratio: number,
): TimelineLocation | undefined {
  const segments = buildTimelineTrack(durations);
  const last = segments[segments.length - 1];
  const total = last?.endSeconds ?? 0;
  if (!last || total <= 0) {
    return undefined;
  }
  const safeRatio = Number.isFinite(ratio)
    ? Math.min(1, Math.max(0, ratio))
    : 0;
  const target = safeRatio * total;
  for (const segment of segments) {
    if (target < segment.endSeconds || segment.index === last.index) {
      return {
        index: segment.index,
        relativeSeconds: Math.min(
          Math.max(target - segment.startSeconds, 0),
          segment.durationSeconds,
        ),
      };
    }
  }
  return undefined;
}

/** 当前预览片段内相对秒在整个时间轴条带上的位置（0..100）。 */
export function timelinePlayheadPercent(
  durations: number[],
  index: number,
  relativeSeconds: number,
): number {
  const segments = buildTimelineTrack(durations);
  const segment = segments[index];
  const last = segments[segments.length - 1];
  const total = last?.endSeconds ?? 0;
  if (!segment || total <= 0) {
    return 0;
  }
  const offset = Math.min(
    Math.max(Number.isFinite(relativeSeconds) ? relativeSeconds : 0, 0),
    segment.durationSeconds,
  );
  return Math.min(
    100,
    Math.max(0, ((segment.startSeconds + offset) / total) * 100),
  );
}
