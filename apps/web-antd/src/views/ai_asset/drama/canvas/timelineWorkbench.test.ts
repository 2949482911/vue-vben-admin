import { describe, expect, it } from 'vitest';

import {
  buildTimelineRuler,
  buildTimelineTrack,
  clipRelativeSeconds,
  timelineLocationAtRatio,
  timelinePlayheadPercent,
} from './timelineWorkbench';

describe('timeline workbench helpers', () => {
  it('lays out segments proportionally and treats invalid durations as zero', () => {
    const segments = buildTimelineTrack([10, 5, 0, -2, Number.NaN, 5]);

    expect(segments).toHaveLength(6);
    expect(segments.map((segment) => segment.widthPercent)).toEqual([
      50, 25, 0, 0, 0, 25,
    ]);
    expect(segments[1]).toMatchObject({
      endSeconds: 15,
      leftPercent: 50,
      startSeconds: 10,
    });
    expect(segments[5]).toMatchObject({
      endSeconds: 20,
      startSeconds: 15,
    });
  });

  it('returns an empty track when there is no positive duration', () => {
    expect(buildTimelineTrack([])).toEqual([]);
    expect(buildTimelineTrack([0, -1, Number.NaN])).toEqual([]);
  });

  it('builds an inclusive ruler and clamps divisions', () => {
    const ticks = buildTimelineRuler(30, 4);
    expect(ticks).toHaveLength(5);
    expect(ticks[0]).toEqual({ percent: 0, seconds: 0 });
    expect(ticks.at(-1)).toEqual({ percent: 100, seconds: 30 });
    expect(ticks[2]).toEqual({ percent: 50, seconds: 15 });
    expect(buildTimelineRuler(10, 0)).toHaveLength(2);
    expect(buildTimelineRuler(10, 100)).toHaveLength(13);
    expect(buildTimelineRuler(0)).toEqual([]);
  });

  it('converts absolute source time to clamped clip-relative time', () => {
    expect(clipRelativeSeconds(80, 50, 20)).toBe(20);
    expect(clipRelativeSeconds(55, 50, 20)).toBe(5);
    expect(clipRelativeSeconds(20, 50, 20)).toBe(0);
    expect(clipRelativeSeconds(Number.NaN, 50, 20)).toBe(0);
    expect(clipRelativeSeconds(80, 50, 0)).toBe(0);
  });

  it('computes playhead position across the whole track', () => {
    expect(timelinePlayheadPercent([10, 20], 0, 0)).toBe(0);
    expect(timelinePlayheadPercent([10, 20], 0, 5)).toBeCloseTo(16.6667, 3);
    expect(timelinePlayheadPercent([10, 20], 1, 5)).toBe(50);
    expect(timelinePlayheadPercent([10, 20], 1, 99)).toBe(100);
    expect(timelinePlayheadPercent([10, 20], 5, 5)).toBe(0);
    expect(timelinePlayheadPercent([], 0, 5)).toBe(0);
  });

  it('maps ruler ratio to clip index and clip-relative seconds', () => {
    expect(timelineLocationAtRatio([10, 20], 0)).toEqual({
      index: 0,
      relativeSeconds: 0,
    });
    const first = timelineLocationAtRatio([10, 20], 0.2);
    expect(first?.index).toBe(0);
    expect(first?.relativeSeconds).toBeCloseTo(6, 5);
    const second = timelineLocationAtRatio([10, 20], 0.5);
    expect(second?.index).toBe(1);
    expect(second?.relativeSeconds).toBeCloseTo(5, 5);
    const end = timelineLocationAtRatio([10, 20], 1);
    expect(end?.index).toBe(1);
    expect(end?.relativeSeconds).toBeCloseTo(20, 5);
    expect(timelineLocationAtRatio([10, 20], Number.NaN)?.index).toBe(0);
    expect(timelineLocationAtRatio([], 0.5)).toBeUndefined();
    expect(timelineLocationAtRatio([0, 0], 0.5)).toBeUndefined();
  });
});
