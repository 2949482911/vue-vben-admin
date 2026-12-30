import { describe, expect, it } from 'vitest';

import {
  frameFileName,
  resolveFrameSize,
} from './videoFrameCapture';

describe('video frame capture helpers', () => {
  it('builds safe filenames with time suffixes', () => {
    expect(frameFileName('海边的风/片段?', 12.34)).toBe(
      '海边的风_片段_-frame-12.3s.png',
    );
    expect(frameFileName('   ', Number.NaN)).toBe('视频-frame-0.0s.png');
    expect(frameFileName('a'.repeat(80), 1)).toHaveLength(48 + 15);
  });

  it('keeps small frames and downscales large frames proportionally', () => {
    expect(resolveFrameSize(1080, 1920)).toEqual({
      height: 1920,
      width: 1080,
    });
    expect(resolveFrameSize(3840, 2160)).toEqual({
      height: 1080,
      width: 1920,
    });
    expect(resolveFrameSize(1280, 720, 640)).toEqual({
      height: 360,
      width: 640,
    });
  });

  it('rejects invalid video dimensions', () => {
    expect(() => resolveFrameSize(0, 1080)).toThrow('视频尺寸无效');
    expect(() => resolveFrameSize(1920, Number.NaN)).toThrow('视频尺寸无效');
  });
});
