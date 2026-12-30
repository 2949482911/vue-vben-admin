import { describe, expect, it } from 'vitest';

import {
  annotateImageToBlob,
  annotationFileName,
  isMeaningfulRect,
  rectFromPoints,
} from './imageAnnotate';

describe('image annotation helpers', () => {
  it('builds normalized rectangles from any drag direction', () => {
    const first = rectFromPoints({ x: 0.7, y: 0.6 }, { x: 0.2, y: 0.1 });
    expect(first.x).toBeCloseTo(0.2);
    expect(first.y).toBeCloseTo(0.1);
    expect(first.width).toBeCloseTo(0.5);
    expect(first.height).toBeCloseTo(0.5);
    const clamped = rectFromPoints({ x: 1.5, y: -0.5 }, { x: 0.8, y: 0.2 });
    expect(clamped.x).toBeCloseTo(0.8);
    expect(clamped.y).toBeCloseTo(0);
    expect(clamped.width).toBeCloseTo(0.2);
    expect(clamped.height).toBeCloseTo(0.2);
  });

  it('filters accidental tiny drags and makes safe file names', () => {
    expect(isMeaningfulRect({ height: 0.1, width: 0.1, x: 0, y: 0 })).toBe(true);
    expect(isMeaningfulRect({ height: 0.009, width: 0.5, x: 0, y: 0 })).toBe(
      false,
    );
    expect(annotationFileName('投放/主图?', 2)).toBe(
      '投放_主图_-annotated-2.png',
    );
    expect(annotationFileName(undefined, 0)).toBe('图片-annotated-1.png');
  });

  it('rejects missing image data or empty annotation lists', async () => {
    await expect(
      annotateImageToBlob({} as HTMLImageElement, []),
    ).rejects.toThrow('图片尚未加载完成');
    await expect(
      annotateImageToBlob(
        { naturalHeight: 100, naturalWidth: 100 } as HTMLImageElement,
        [],
      ),
    ).rejects.toThrow('请先在图片上画出至少一个标注框');
  });
});
