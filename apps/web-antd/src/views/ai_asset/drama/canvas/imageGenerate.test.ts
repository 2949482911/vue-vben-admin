import { describe, expect, it } from 'vitest';

import {
  buildImageGenerateRequest,
  composeImagePrompt,
  generatedMaterialIds,
  pickGeneratedMaterial,
} from './imageGenerate';

describe('canvas image node generation', () => {
  it('builds text2img and img2img requests and omits smart ratio', () => {
    const base = {
      modelId: 7,
      prompt: '雪夜展厅双人',
      ratio: 'smart',
      requestId: 'req-1',
      resolution: '2K',
    };
    expect(buildImageGenerateRequest(base)).toEqual({
      modelId: 7,
      params: { count: 1, resolution: '2K' },
      prompt: '雪夜展厅双人',
      refImages: undefined,
      requestId: 'req-1',
      size: undefined,
      skill: 'text2img',
    });
    expect(
      buildImageGenerateRequest({
        ...base,
        negativePrompt: '避免真人',
        ratio: '9:16',
        referenceUrl: 'https://example.com/ref.png',
      }),
    ).toMatchObject({
      negativePrompt: '避免真人',
      refImages: ['https://example.com/ref.png'],
      size: '9:16',
      skill: 'img2img',
    });
    expect(composeImagePrompt('雪夜展厅', '3D国创动画风格')).toBe(
      '3D国创动画风格\n雪夜展厅',
    );
    expect(composeImagePrompt('雪夜展厅', '  ')).toBe('雪夜展厅');
  });

  it('resolves output material ids from materialIds or materialId', () => {
    expect(
      generatedMaterialIds({ id: 't1', materialId: 'm2' }),
    ).toEqual(['m2']);
    expect(
      generatedMaterialIds({
        id: 't2',
        materialId: 'm1',
        materialIds: ['m1', 'm2'],
      }),
    ).toEqual(['m1', 'm2']);
    expect(
      pickGeneratedMaterial(
        { id: 't1', materialIds: ['m2'] },
        [
          { id: 'm1', storageUrl: 'https://example.com/1.png' },
          { id: 'm2', storageUrl: 'https://example.com/2.png' },
        ],
      ),
    ).toMatchObject({ id: 'm2' });
  });
});
