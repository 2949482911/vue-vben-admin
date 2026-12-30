import { describe, expect, it } from 'vitest';

import { selectedShotTargets } from './batchExecution';

describe('canvas batch execution targets', () => {
  it('collects selected shot nodes with a real shotId only', () => {
    const nodes = [
      {
        data: { details: { shotId: 11 }, kind: 'shot', label: '分镜A' },
        id: 'a',
      },
      {
        data: { details: {}, kind: 'image', label: '图片节点' },
        id: 'b',
      },
      {
        data: { details: {}, kind: 'shot', label: '缺少 shotId' },
        id: 'c',
      },
      {
        data: { details: { shotId: '12' }, kind: 'shot', label: '' },
        id: 'd',
      },
      {
        data: { details: { shotId: 13 }, kind: 'shot', label: '未选中' },
        id: 'e',
      },
    ] as never;

    expect(selectedShotTargets(nodes, ['a', 'b', 'c', 'd'])).toEqual([
      { label: '分镜A', shotId: '11' },
      { label: '分镜', shotId: '12' },
    ]);
  });
});
