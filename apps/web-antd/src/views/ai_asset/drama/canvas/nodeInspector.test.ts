import { describe, expect, it } from 'vitest';

import {
  buildGenericInspectorSections,
  buildShotInspectorSections,
} from './nodeInspector';

describe('node inspector sections', () => {
  it('builds the six shot sections with real details', () => {
    const sections = buildShotInspectorSections(
      {
        camera: 'push',
        characters: ['阿昭', '阿宁'],
        description: '两人在展厅牵手',
        dialogue: '牵住了，就不许放。',
        direction: {
          blocking: '并肩牵手',
          composition: '居中',
          continuity: '同一展厅连续',
          lens: '中景缓推',
          lighting: '雪夜冷光',
          mood: '温柔',
        },
        durationSeconds: 15,
        imagePrompt: '展厅，双人',
        sceneName: '古陶馆·北魏厅',
        shotId: 's1',
        shotType: 'medium',
      },
      '分镜节点文本',
    );
    expect(sections.map((item) => item.title)).toEqual([
      '概览',
      '剧本',
      '画面描述',
      '镜头动态',
      '资产',
      '原文',
    ]);
    expect(sections[0]?.rows).toEqual([
      { label: '分镜 ID', value: 's1' },
      { label: '时长', value: '15s' },
      { label: '场景', value: '古陶馆·北魏厅' },
    ]);
    expect(sections[3]?.rows).toContainEqual({
      label: '运镜',
      value: '中景缓推',
    });
    expect(sections[4]?.rows).toContainEqual({
      label: '角色',
      value: '阿昭、阿宁',
    });
    expect(sections[5]?.rows[0]).toEqual({
      label: '节点文本',
      value: '分镜节点文本',
    });
  });

  it('falls back to em dashes when shot fields are missing', () => {
    const sections = buildShotInspectorSections(undefined);
    expect(sections).toHaveLength(6);
    expect(
      sections.every((section) =>
        section.rows.every((row) => row.value.length > 0),
      ),
    ).toBe(true);
    expect(sections[0]?.rows[0]?.value).toBe('—');
    expect(sections[5]?.rows[0]?.value).toBe('—');
  });

  it('builds generic sections for media and entity nodes', () => {
    const sections = buildGenericInspectorSections({
      body: '',
      details: {
        entityName: '阿昭',
        entityType: 'character',
        hasImage: true,
        materialId: 'm1',
        materialName: '参考图',
        materialType: 'image',
        materialUrl: 'https://example.com/a.png',
      },
      groupClientId: 'group_1',
      kind: 'character',
      nodeStatus: 'ready',
    });
    expect(sections.map((item) => item.title)).toEqual([
      '概览',
      '内容',
      '关联',
    ]);
    expect(sections[0]?.rows).toContainEqual({ label: '类型', value: '角色' });
    expect(sections[2]?.rows).toContainEqual({
      label: '素材地址',
      value: 'https://example.com/a.png',
    });
    expect(sections[2]?.rows).toContainEqual({
      label: '参考图',
      value: '有',
    });
  });
});
