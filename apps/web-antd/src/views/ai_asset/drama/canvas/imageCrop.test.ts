import { describe, expect, it } from 'vitest';

import {
  cropPixels,
  imageCropFileName,
  selectionFromPoints,
} from './imageCrop';

describe('image crop helpers', () => {
  it('builds a normalized selection from drag points', () => {
    const selection = selectionFromPoints(
      { x: 0.8, y: 0.7 },
      { x: 0.2, y: 0.1 },
    );
    expect(selection.x).toBeCloseTo(0.2);
    expect(selection.y).toBeCloseTo(0.1);
    expect(selection.width).toBeCloseTo(0.6);
    expect(selection.height).toBeCloseTo(0.6);
    const tiny = selectionFromPoints({ x: 1, y: 1 }, { x: 1, y: 1 });
    expect(tiny.x).toBeCloseTo(0.99, 2);
    expect(tiny.width).toBeCloseTo(0.01, 2);
    expect(tiny.height).toBeCloseTo(0.01, 2);
  });

  it('converts normalized selection to clamped natural pixels', () => {
    expect(
      cropPixels(
        { height: 0.5, width: 0.5, x: 0.25, y: 0.25 },
        1080,
        1920,
      ),
    ).toEqual({ height: 960, width: 540, x: 270, y: 480 });
    expect(
      cropPixels({ height: 2, width: 2, x: 0.9, y: 0.9 }, 100, 80),
    ).toEqual({ height: 8, width: 10, x: 90, y: 72 });
  });

  it('creates safe crop file names and rejects invalid image sizes', () => {
    expect(
      imageCropFileName('主/视觉?', { height: 960, width: 540, x: 0, y: 0 }),
    ).toBe('主_视觉_-crop-540x960.png');
    expect(() => cropPixels({ height: 1, width: 1, x: 0, y: 0 }, 0, 100)).toThrow(
      '图片尺寸无效',
    );
  });
});
