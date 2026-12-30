import type { CanvasTimelineItem } from '#/api/models/ai_asset_canvas';

import { describe, expect, it } from 'vitest';

import {
  mergeTimelineClips,
  moveTimelineClip,
  removeTimelineClipsByOrders,
  sortTimelineClipsByNarrative,
  splitSubtitleText,
  splitTimelineClip,
  timelineClipRange,
} from './timelineClips';

function clip(overrides: Partial<CanvasTimelineItem> = {}): CanvasTimelineItem {
  return {
    durationSeconds: 10,
    materialId: 'm1',
    order: 1,
    segmentId: 's1',
    segmentSeq: 1,
    sourceStartSeconds: 2,
    subtitleText: '台词',
    takeId: 't1',
    videoNodeClientId: 'v1',
    ...overrides,
  };
}

describe('timeline clip operations', () => {
  it('splits a clip at an integer second within its source window', () => {
    const parts = splitTimelineClip(
      clip({ subtitleText: '第一句\n第二句\n第三句\n第四句' }),
      4,
    );
    expect(parts).toBeDefined();
    expect(
      parts?.map((item) => ({
        duration: item.durationSeconds,
        start: item.sourceStartSeconds,
      })),
    ).toEqual([
      { duration: 4, start: 2 },
      { duration: 6, start: 6 },
    ]);
    expect(parts?.map((item) => item.subtitleText)).toEqual([
      '第一句\n第二句',
      '第三句\n第四句',
    ]);
    expect(splitTimelineClip(clip(), 0)).toBeUndefined();
    expect(splitTimelineClip(clip(), 10)).toBeUndefined();
    expect(splitTimelineClip(clip(), 1.5)).toBeUndefined();
  });

  it('merges only adjacent clips of the same source with contiguous ranges', () => {
    const first = clip({ durationSeconds: 3, sourceStartSeconds: 2 });
    const second = clip({ durationSeconds: 4, sourceStartSeconds: 5 });
    const merged = mergeTimelineClips(first, second);
    expect(merged).toMatchObject({
      durationSeconds: 7,
      sourceStartSeconds: 2,
    });
    expect(
      mergeTimelineClips(
        first,
        clip({ durationSeconds: 4, sourceStartSeconds: 6 }),
      ),
    ).toBeUndefined();
    expect(
      mergeTimelineClips(first, clip({ sourceStartSeconds: 5, takeId: 't2' })),
    ).toBeUndefined();
    expect(timelineClipRange(first)).toEqual({ start: 2, end: 5 });
  });

  it('splits single-line subtitles by character position and keeps empty text empty', () => {
    expect(splitSubtitleText('前半句后半句', 0.5)).toEqual([
      '前半句',
      '后半句',
    ]);
    expect(splitSubtitleText('', 0.5)).toBeUndefined();
    expect(splitSubtitleText(undefined, 0.5)).toBeUndefined();
  });

  it('sorts existing clips by segment order and keeps same-segment relative order', () => {
    const items = [
      clip({ order: 1, segmentSeq: 3, videoNodeClientId: 'v3' }),
      clip({ order: 2, segmentSeq: 1, videoNodeClientId: 'v1a' }),
      clip({ order: 3, segmentSeq: 2, videoNodeClientId: 'v2' }),
      clip({ order: 4, segmentSeq: 1, videoNodeClientId: 'v1b' }),
      clip({ order: 5, segmentSeq: undefined, videoNodeClientId: 'vx' }),
    ];

    const sorted = sortTimelineClipsByNarrative(items);

    expect(sorted.map((item) => item.videoNodeClientId)).toEqual([
      'v1a',
      'v1b',
      'v2',
      'v3',
      'vx',
    ]);
    expect(sorted.map((item) => item.order)).toEqual([1, 2, 3, 4, 5]);
    expect(sorted[0]?.subtitleText).toBe('台词');
    expect(items[0]?.order).toBe(1);
  });

  it('moves a clip to a new index and renumbers the result', () => {
    const items = [
      clip({ order: 1, videoNodeClientId: 'a' }),
      clip({ order: 2, videoNodeClientId: 'b' }),
      clip({ order: 3, videoNodeClientId: 'c' }),
    ];

    const moved = moveTimelineClip(items, 2, 0);

    expect(moved?.map((item) => item.videoNodeClientId)).toEqual([
      'c',
      'a',
      'b',
    ]);
    expect(moved?.map((item) => item.order)).toEqual([1, 2, 3]);
    expect(moveTimelineClip(items, 0, 0)).toBeUndefined();
    expect(moveTimelineClip(items, -1, 0)).toBeUndefined();
    expect(moveTimelineClip(items, 0, 3)).toBeUndefined();
    expect(items.map((item) => item.videoNodeClientId)).toEqual([
      'a',
      'b',
      'c',
    ]);
  });

  it('removes selected clips by order and renumbers the remaining clips', () => {
    const items = [
      clip({ order: 1, videoNodeClientId: 'a' }),
      clip({ order: 2, videoNodeClientId: 'b' }),
      clip({ order: 3, videoNodeClientId: 'c' }),
    ];

    const removed = removeTimelineClipsByOrders(items, [2]);

    expect(removed?.map((item) => item.videoNodeClientId)).toEqual(['a', 'c']);
    expect(removed?.map((item) => item.order)).toEqual([1, 2]);
    expect(removeTimelineClipsByOrders(items, [])).toBeUndefined();
    expect(removeTimelineClipsByOrders(items, [99])).toBeUndefined();
    expect(removeTimelineClipsByOrders(items, [1, 2, 3])).toEqual([]);
    expect(items.map((item) => item.videoNodeClientId)).toEqual([
      'a',
      'b',
      'c',
    ]);
  });
});
