import { describe, expect, it } from 'vitest';

import { nodeMaterialId, shouldConfirmMaterial } from './materialPush';

describe('canvas material feedback helpers', () => {
  it('resolves materialId from node details before assetId', () => {
    expect(nodeMaterialId({ assetId: 'a1', details: { materialId: 'm2' } })).toBe(
      'm2',
    );
    expect(nodeMaterialId({ assetId: 'a1', details: {} })).toBe('a1');
    expect(nodeMaterialId({ assetId: '', details: {} })).toBeUndefined();
    expect(nodeMaterialId({ details: {} })).toBeUndefined();
  });

  it('only drafts need confirmation before marketing push', () => {
    expect(shouldConfirmMaterial({ status: 1 })).toBe(true);
    expect(shouldConfirmMaterial({})).toBe(true);
    expect(shouldConfirmMaterial({ status: 2 })).toBe(false);
    expect(shouldConfirmMaterial({ status: 3 })).toBe(false);
  });
});
