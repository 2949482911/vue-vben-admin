import type { CanvasTimelineItem } from '#/api/models/ai_asset_canvas';

export function timelineClipStart(item: CanvasTimelineItem) {
  const value = Number(item.sourceStartSeconds ?? 0);
  return Number.isFinite(value) && value > 0 ? value : 0;
}

export function timelineClipDuration(item: CanvasTimelineItem) {
  const value = Number(item.durationSeconds ?? 0);
  return Number.isFinite(value) && value > 0 ? value : 0;
}

export function timelineClipRange(item: CanvasTimelineItem) {
  const duration = timelineClipDuration(item);
  if (!duration) {
    return undefined;
  }
  const start = timelineClipStart(item);
  return { end: start + duration, start };
}

export function renumberTimelineClips(items: CanvasTimelineItem[]) {
  return items.map((item, index) => ({ ...item, order: index + 1 }));
}

/** 按台词行比例分配字幕，避免同一 segment 切开后每段都显示整段台词。 */
export function splitSubtitleText(
  text: null | string | undefined,
  ratio: number,
): [string, string] | undefined {
  if (typeof text !== 'string' || text.trim() === '') {
    return undefined;
  }
  const lines = text
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean);
  if (!lines.length) {
    return undefined;
  }
  if (lines.length === 1) {
    const line = lines[0]!;
    if (line.length < 2) {
      return ratio < 0.5 ? [line, ''] : ['', line];
    }
    const cut = Math.min(
      line.length - 1,
      Math.max(1, Math.round(line.length * ratio)),
    );
    return [line.slice(0, cut), line.slice(cut)];
  }
  const leftCount = Math.min(
    lines.length - 1,
    Math.max(1, Math.round(lines.length * ratio)),
  );
  return [lines.slice(0, leftCount).join('\n'), lines.slice(leftCount).join('\n')];
}

/** 在片段内 offsetSeconds 秒处切开；只接受整数秒，避免与 Airflow 整数契约冲突。 */
export function splitTimelineClip(
  item: CanvasTimelineItem,
  offsetSeconds: number,
): [CanvasTimelineItem, CanvasTimelineItem] | undefined {
  const duration = timelineClipDuration(item);
  if (
    duration <= 0 ||
    !Number.isInteger(offsetSeconds) ||
    offsetSeconds <= 0 ||
    offsetSeconds >= duration
  ) {
    return undefined;
  }
  const start = timelineClipStart(item);
  const subtitles = splitSubtitleText(item.subtitleText, offsetSeconds / duration);
  return [
    {
      ...item,
      durationSeconds: offsetSeconds,
      sourceStartSeconds: start,
      subtitleText: subtitles ? subtitles[0] : item.subtitleText,
    },
    {
      ...item,
      durationSeconds: duration - offsetSeconds,
      sourceStartSeconds: start + offsetSeconds,
      subtitleText: subtitles ? subtitles[1] : item.subtitleText,
    },
  ];
}

export function duplicateTimelineClip(item: CanvasTimelineItem) {
  return { ...item };
}

/** 合并相邻且源区间连续的同一段视频片段；跨 segment/take 不合并。 */
export function mergeTimelineClips(
  first: CanvasTimelineItem,
  second: CanvasTimelineItem,
): CanvasTimelineItem | undefined {
  if (
    first.videoNodeClientId !== second.videoNodeClientId ||
    String(first.segmentId ?? '') !== String(second.segmentId ?? '') ||
    String(first.takeId ?? '') !== String(second.takeId ?? '')
  ) {
    return undefined;
  }
  const firstRange = timelineClipRange(first);
  const secondRange = timelineClipRange(second);
  if (!firstRange || !secondRange || firstRange.end !== secondRange.start) {
    return undefined;
  }
  const sameSubtitle =
    (first.subtitleText ?? '') === (second.subtitleText ?? '');
  const subtitleText = sameSubtitle
    ? first.subtitleText
    : [first.subtitleText, second.subtitleText].filter(Boolean).join('\n');
  return {
    ...first,
    durationSeconds: secondRange.end - firstRange.start,
    sourceStartSeconds: firstRange.start,
    subtitleText,
  };
}

/**
 * 按分镜段序重排已有片段并重编号：同段多片段保持原有相对顺序，
 * 缺失/非法段序放到末尾；不增删或改写片段内容。
 */
export function sortTimelineClipsByNarrative(
  items: CanvasTimelineItem[],
): CanvasTimelineItem[] {
  return items
    .map((item, index) => ({ index, item }))
    .sort((a, b) => {
      const aSeq = Number(a.item.segmentSeq);
      const bSeq = Number(b.item.segmentSeq);
      const aOrder = Number.isFinite(aSeq) ? aSeq : Number.POSITIVE_INFINITY;
      const bOrder = Number.isFinite(bSeq) ? bSeq : Number.POSITIVE_INFINITY;
      return aOrder === bOrder ? a.index - b.index : aOrder - bOrder;
    })
    .map(({ item }, index) => ({ ...item, order: index + 1 }));
}

/** 把片段从 fromIndex 移到 toIndex（插入位置），返回重编号后的新数组；越界/原地返回 undefined。 */
export function moveTimelineClip(
  items: CanvasTimelineItem[],
  fromIndex: number,
  toIndex: number,
): CanvasTimelineItem[] | undefined {
  if (
    fromIndex < 0 ||
    fromIndex >= items.length ||
    toIndex < 0 ||
    toIndex >= items.length ||
    fromIndex === toIndex
  ) {
    return undefined;
  }
  const next = [...items];
  const [moved] = next.splice(fromIndex, 1);
  if (!moved) {
    return undefined;
  }
  next.splice(toIndex, 0, moved);
  return next.map((item, index) => ({ ...item, order: index + 1 }));
}

/** 按 order 批量移除片段并重编号；未命中任何 order 返回 undefined，全删返回 []。 */
export function removeTimelineClipsByOrders(
  items: CanvasTimelineItem[],
  orders: number[],
): CanvasTimelineItem[] | undefined {
  const orderSet = new Set(orders);
  if (!orderSet.size) {
    return undefined;
  }
  const kept = items.filter(
    (item, index) => !orderSet.has(Number(item.order ?? index + 1)),
  );
  if (kept.length === items.length) {
    return undefined;
  }
  return kept.map((item, index) => ({ ...item, order: index + 1 }));
}
