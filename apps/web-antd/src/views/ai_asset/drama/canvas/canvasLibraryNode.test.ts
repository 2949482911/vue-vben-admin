import { describe, expect, it } from 'vitest';

import {
  entityToCanvasNode,
  formatFileSize,
  materialToCanvasNode,
  mediaKindOfFile,
} from './canvasLibraryNode';

describe('canvas library node payloads', () => {
  it('maps image and video materials to media nodes with url fields', () => {
    const image = materialToCanvasNode({
      id: 'm1',
      materialType: 'image',
      name: '参考图.png',
      storageUrl: 'https://example.com/a.png',
      thumbnailUrl: 'https://example.com/a-thumb.png',
    });
    expect(image).toMatchObject({
      kind: 'image',
      label: '参考图.png',
      patch: {
        assetId: 'm1',
        referenceIds: ['m1'],
        details: {
          materialId: 'm1',
          materialName: '参考图.png',
          materialType: 'image',
          materialUrl: 'https://example.com/a.png',
          sourceType: 'library',
          thumbnailUrl: 'https://example.com/a-thumb.png',
          url: 'https://example.com/a.png',
        },
      },
    });

    const video = materialToCanvasNode({
      id: 'm2',
      materialType: 'video',
      name: '片段.mp4',
      storageUrl: 'https://example.com/a.mp4',
    });
    expect(video).toMatchObject({
      kind: 'video',
      patch: {
        details: {
          thumbnailUrl: '',
          url: 'https://example.com/a.mp4',
        },
      },
    });
  });

  it('maps text material to a text node body and rejects media without url', () => {
    const text = materialToCanvasNode({
      id: 'm3',
      materialType: 'text',
      name: '标题',
      remark: '两分钟短剧钩子',
    });
    expect(text).toMatchObject({
      body: '两分钟短剧钩子',
      kind: 'text',
      label: '标题',
      patch: { body: '两分钟短剧钩子' },
    });

    const empty = materialToCanvasNode({
      id: 'm4',
      materialType: 'image',
      name: '空图',
    });
    expect(empty).toBeUndefined();
  });

  it('maps entity library items to character or entity nodes', () => {
    expect(
      entityToCanvasNode({
        hasImage: true,
        id: 11,
        name: '阿昭',
        refUrl: 'https://example.com/zhao.png',
        type: 'character',
        typeLabel: '角色',
      }),
    ).toEqual({
      kind: 'character',
      label: '阿昭',
      patch: {
        details: {
          entityId: 11,
          entityName: '阿昭',
          entityType: 'character',
          hasImage: true,
          refUrl: 'https://example.com/zhao.png',
        },
      },
    });
    expect(
      entityToCanvasNode({
        hasImage: false,
        id: 22,
        name: '展厅',
        refUrl: '',
        type: 'scene',
        typeLabel: '场景',
      }).kind,
    ).toBe('entity');
  });

  it('classifies library import files by mime or extension and formats sizes', () => {
    expect(mediaKindOfFile({ name: 'a.bin', type: 'image/png' })).toBe(
      'image',
    );
    expect(mediaKindOfFile({ name: 'A.MP4', type: '' })).toBe('video');
    expect(mediaKindOfFile({ name: 'voice.wav' })).toBe('audio');
    expect(mediaKindOfFile({ name: 'story.txt', type: 'text/plain' })).toBe(
      undefined,
    );
    expect(formatFileSize(0)).toBe('');
    expect(formatFileSize(512)).toBe('512 B');
    expect(formatFileSize(2048)).toBe('2.0 KB');
    expect(formatFileSize(2 * 1024 * 1024)).toBe('2.0 MB');
  });
});
