import { describe, expect, it } from 'vitest';

import {
  buildTemplateFromSelection,
  type CanvasTemplate,
  fromServerTemplate,
  loadTemplates,
  saveTemplates,
  TEMPLATE_STORAGE_KEY,
  toServerTemplatePayload,
} from './canvasTemplates';

function node(id: string, kind: string, x: number, y: number) {
  return {
    id,
    position: { x, y },
    type: 'canvas',
    data: {
      body: `body-${id}`,
      clientId: id,
      details: { kind, nested: { value: id } },
      height: 180,
      kind,
      label: `节点${id}`,
      width: 320,
    },
  };
}

describe('canvas templates', () => {
  it('captures selected nodes and only internal edges with normalized positions', () => {
    const nodes = [
      node('a', 'text', 100, 200),
      node('b', 'image', 420, 230),
      node('c', 'video', 800, 300),
    ] as never[];
    const edges = [
      {
        id: 'e1',
        label: '引用',
        source: 'a',
        sourceHandle: 'text',
        target: 'b',
        targetHandle: 'prompt',
        type: 'canvas',
        data: { clientId: 'e1', referenceType: 'uses' },
      },
      {
        id: 'e2',
        label: '引用',
        source: 'b',
        sourceHandle: 'image',
        target: 'c',
        targetHandle: 'reference',
        type: 'canvas',
        data: { clientId: 'e2', referenceType: 'uses' },
      },
    ] as never[];

    const template = buildTemplateFromSelection(
      ' 双节点模板 ',
      ['a', 'b'],
      nodes,
      edges,
    );
    expect(template).toBeDefined();
    expect(template?.name).toBe('双节点模板');
    expect(template?.nodeCount).toBe(2);
    expect(template?.nodes.map((item) => item.x)).toEqual([0, 320]);
    expect(template?.nodes.map((item) => item.y)).toEqual([0, 30]);
    expect(template?.nodes[0]?.details).toEqual({
      kind: 'text',
      nested: { value: 'a' },
    });
    expect(template?.edges).toHaveLength(1);
    expect(template?.edges[0]).toMatchObject({
      sourceIndex: 0,
      sourcePort: 'text',
      targetIndex: 1,
      targetPort: 'prompt',
    });

    expect(
      buildTemplateFromSelection('空', ['missing'], nodes, edges),
    ).toBeUndefined();
  });

  it('saves and loads templates through a storage adapter', () => {
    const data = new Map<string, string>();
    const storage = {
      getItem: (key: string) => data.get(key) ?? null,
      setItem: (key: string, value: string) => {
        data.set(key, value);
      },
    };
    const template: CanvasTemplate = {
      createdAt: '2026-12-29T00:00:00.000Z',
      edges: [],
      id: 'tpl_1',
      name: '单节点模板',
      nodeCount: 1,
      nodes: [
        {
          body: 'hello',
          details: {},
          height: 180,
          kind: 'text',
          label: '文本',
          width: 320,
          x: 0,
          y: 0,
        },
      ],
      updatedAt: '2026-12-29T00:00:00.000Z',
    };

    saveTemplates([template], storage);
    expect(data.has(TEMPLATE_STORAGE_KEY)).toBe(true);
    expect(loadTemplates(storage)).toEqual([template]);
    data.set(TEMPLATE_STORAGE_KEY, '{bad json');
    expect(loadTemplates(storage)).toEqual([]);
  });

  it('maps template payloads to and from the shared server records', () => {
    const template: CanvasTemplate = {
      createdAt: '2026-12-29T00:00:00.000Z',
      edges: [
        {
          label: '引用',
          referenceType: 'uses',
          sourceIndex: 0,
          sourcePort: 'shot',
          targetIndex: 1,
          targetPort: 'reference',
        },
      ],
      id: 'tpl_local',
      name: '共享模板',
      nodeCount: 2,
      nodes: [
        {
          body: '分镜描述',
          details: { shotId: '9' },
          height: 200,
          kind: 'shot',
          label: '分镜',
          width: 300,
          x: 0,
          y: 0,
        },
        {
          body: '',
          details: {},
          height: 200,
          kind: 'image',
          label: '图片',
          width: 300,
          x: 360,
          y: 0,
        },
      ],
      updatedAt: '2026-12-29T00:00:00.000Z',
    };

    const payload = toServerTemplatePayload(template);
    expect(payload).toEqual({ edges: template.edges, nodes: template.nodes });
    const converted = fromServerTemplate({
      createTime: '2026-12-29T10:00:00',
      id: 123456789,
      name: '共享模板',
      nodeCount: 2,
      payload,
      updateTime: '2026-12-29T11:00:00',
    });
    expect(converted).toMatchObject({
      createdAt: '2026-12-29T10:00:00',
      id: '123456789',
      name: '共享模板',
      nodeCount: 2,
      updatedAt: '2026-12-29T11:00:00',
    });
    expect(converted?.nodes).toHaveLength(2);
    expect(converted?.edges).toHaveLength(1);

    expect(
      fromServerTemplate({
        id: 1,
        name: '空',
        payload: { edges: [], nodes: [] },
      }),
    ).toBeUndefined();
    expect(
      fromServerTemplate({
        id: 2,
        name: '坏节点',
        payload: { edges: [], nodes: [{ kind: 'shot' }] as never },
      }),
    ).toBeUndefined();
    expect(
      fromServerTemplate({ id: 3, name: '  ', payload }),
    ).toBeUndefined();
  });
});
