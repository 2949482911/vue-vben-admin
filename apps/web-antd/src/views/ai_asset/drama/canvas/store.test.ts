// @vitest-environment happy-dom
import { createPinia, setActivePinia } from 'pinia';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { useCanvasGraphStore } from './store';

vi.mock('#/api/core/ai_asset_canvas', () => ({
  aiAssetCanvasApi: {
    fetchBlueprints: vi.fn(),
    fetchCanvas: vi.fn(),
    saveCanvas: vi
      .fn()
      .mockResolvedValue({
        canvas: { id: 'c1', revision: 2, title: '测试画布' },
      }),
  },
}));

type CanvasGraph = Parameters<
  ReturnType<typeof useCanvasGraphStore>['applyGraph']
>[0];

function graphFixture(): CanvasGraph {
  return {
    canvas: {
      id: 'c1',
      revision: 1,
      title: '测试画布',
      viewportX: 0,
      viewportY: 0,
      zoom: 1,
    },
    edges: [
      {
        clientId: 'e1',
        label: '引用',
        referenceType: 'uses',
        sourceNodeClientId: 'a',
        sourcePort: 'text',
        targetNodeClientId: 'b',
        targetPort: 'prompt',
      },
    ],
    groups: [],
    nodes: [
      {
        body: 'hello',
        clientId: 'a',
        details: {},
        height: 200,
        kind: 'text',
        label: '文本A',
        nodeStatus: 'ready',
        width: 300,
        x: 0,
        y: 0,
      },
      {
        clientId: 'b',
        details: { materialUrl: 'https://example.com/a.png' },
        height: 200,
        kind: 'image',
        label: '图片B',
        nodeStatus: 'ready',
        width: 300,
        x: 500,
        y: 0,
      },
    ],
  } as unknown as CanvasGraph;
}

describe('canvas graph editing history', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    setActivePinia(createPinia());
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  function setupStore() {
    const store = useCanvasGraphStore();
    store.applyGraph(graphFixture());
    return store;
  }

  it('undoes and redoes node deletion with attached edges', () => {
    const store = setupStore();

    expect(store.removeNodes(['a'])).toBe(1);
    expect(store.nodes.map((node) => node.id)).toEqual(['b']);
    expect(store.edges).toHaveLength(0);

    expect(store.undo()).toBe(true);
    expect(store.nodes.map((node) => node.id)).toEqual(['a', 'b']);
    expect(store.edges).toHaveLength(1);

    expect(store.redo()).toBe(true);
    expect(store.nodes.map((node) => node.id)).toEqual(['b']);
    expect(store.edges).toHaveLength(0);
  });

  it('copies, pastes and duplicates selected nodes with internal edges', () => {
    const store = setupStore();
    store.setSelection(['a', 'b']);

    expect(store.copySelection()).toBe(2);
    const pasted = store.pasteClipboard();
    expect(pasted).toHaveLength(2);
    expect(store.nodes).toHaveLength(4);
    expect(store.edges).toHaveLength(2);
    const pastedEdge = store.edges.find((edge) => edge.id !== 'e1');
    expect(pasted).toContain(pastedEdge?.source);
    expect(pasted).toContain(pastedEdge?.target);
    const duplicate = store.nodes.find((node) => node.id === pasted[0]);
    expect(duplicate?.data.label).toContain('副本');
    expect(duplicate?.data.details?.pinned).toBeUndefined();

    expect(store.undo()).toBe(true);
    expect(store.nodes).toHaveLength(2);
    expect(store.edges).toHaveLength(1);

    expect(store.redo()).toBe(true);
    expect(store.nodes).toHaveLength(4);
    expect(store.edges).toHaveLength(2);

    const duplicated = store.duplicateSelection(['a']);
    expect(duplicated).toHaveLength(1);
    expect(store.nodes).toHaveLength(5);
    expect(store.nodes.find((node) => node.id === duplicated[0])?.data.label).toBe(
      '文本A 副本',
    );
  });

  it('keeps pinned nodes in place during auto arrange', () => {
    const store = setupStore();
    store.togglePin('a');
    const pinned = store.nodes.find((node) => node.id === 'a');
    expect(pinned?.data.details?.pinned).toBe(true);

    store.autoArrange();

    expect(store.nodes.find((node) => node.id === 'a')?.position).toEqual({
      x: 0,
      y: 0,
    });
    expect(store.nodes.find((node) => node.id === 'b')?.position).toEqual({
      x: 80,
      y: 80,
    });
  });

  it('marks copied sync-managed shot nodes as canvas copies', () => {
    const store = useCanvasGraphStore();
    store.applyGraph({
      canvas: {
        id: 'c1',
        revision: 1,
        title: '测试画布',
        viewportX: 0,
        viewportY: 0,
        zoom: 1,
      },
      edges: [],
      groups: [],
      nodes: [
        {
          clientId: 'shot_1',
          details: { clientSource: 'episode-sync', shotId: '1' },
          height: 200,
          kind: 'shot',
          label: '分镜1',
          nodeStatus: 'ready',
          width: 300,
          x: 0,
          y: 0,
        },
      ],
    } as unknown as CanvasGraph);
    store.setSelection(['shot_1']);

    const duplicated = store.duplicateSelection();
    expect(duplicated).toHaveLength(1);
    const copy = store.nodes.find((node) => node.id === duplicated[0]);
    expect(copy?.data.details?.clientSource).toBe('canvas-copy');
    expect(copy?.data.details?.shotId).toBe('1');
    expect(
      store.nodes.find((node) => node.id === 'shot_1')?.data.details
        ?.clientSource,
    ).toBe('episode-sync');
  });

  it('applies a template as new nodes and edges and supports undo', () => {
    const store = setupStore();
    const ids = store.applyTemplate({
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
      id: 'tpl_test',
      name: '测试模板',
      nodeCount: 2,
      nodes: [
        {
          body: '分镜描述',
          details: { clientSource: 'episode-sync', shotId: '99' },
          height: 200,
          kind: 'shot',
          label: '模板分镜',
          referenceIds: [],
          width: 300,
          x: 0,
          y: 0,
        },
        {
          body: '',
          details: {},
          height: 200,
          kind: 'image',
          label: '模板图片',
          referenceIds: [],
          width: 300,
          x: 360,
          y: 0,
        },
      ],
      updatedAt: '2026-12-29T00:00:00.000Z',
    });

    expect(ids).toHaveLength(2);
    expect(store.nodes).toHaveLength(4);
    expect(store.edges).toHaveLength(2);
    const shot = store.nodes.find((node) => node.id === ids[0]);
    expect(shot?.data.label).toBe('模板分镜');
    expect(shot?.data.details?.clientSource).toBe('template-copy');
    expect(shot?.data.details?.shotId).toBe('99');
    expect(store.edges.at(-1)?.source).toBe(ids[0]);
    expect(store.edges.at(-1)?.target).toBe(ids[1]);
    expect(store.selectedNodeIds).toEqual(ids);

    expect(store.undo()).toBe(true);
    expect(store.nodes).toHaveLength(2);
    expect(store.edges).toHaveLength(1);
  });

  it('allows repeated timeline clips, splits at source offsets and merges back', async () => {
    const graph = graphFixture() as any;
    graph.nodes.push(
      {
        body: '',
        clientId: 'v1',
        details: {
          durationSeconds: 10,
          episodeId: 'e1',
          materialId: 'm1',
          segmentId: 's1',
          segmentSeq: 1,
          sourceType: 'segment_video',
          subtitleText: '台词',
          takeId: 't1',
          url: 'https://example.com/v.mp4',
        },
        height: 200,
        kind: 'video',
        label: '视频',
        nodeStatus: 'ready',
        width: 300,
        x: 0,
        y: 300,
      },
      {
        body: '',
        clientId: 'tl1',
        details: { episodeId: 'e1', items: [], totalDurationSeconds: 0 },
        height: 200,
        kind: 'timeline',
        label: '剪辑条',
        nodeStatus: 'ready',
        width: 300,
        x: 500,
        y: 300,
      },
    );
    const store = useCanvasGraphStore();
    store.applyGraph(graph);
    const timeline = store.nodes.find((node) => node.data.kind === 'timeline')!;
    const video = store.nodes.find((node) => node.data.kind === 'video')!;

    expect((await store.addVideoToTimeline(video.id))?.duplicate).toBeUndefined();
    expect((await store.addVideoToTimeline(video.id))?.duplicate).toBeUndefined();
    let items = timeline.data.details?.items as any[];
    expect(items).toHaveLength(2);
    expect(items[0].sourceStartSeconds).toBe(0);

    expect(
      store.setTimelineItemRange(timeline.id, 0, {
        durationSeconds: 5,
        sourceStartSeconds: 2,
      }),
    ).toBe(true);
    expect(
      store.setTimelineItemRange(timeline.id, 0, {
        durationSeconds: 5,
        sourceStartSeconds: 8,
      }),
    ).toBe(false);
    expect(store.splitTimelineItemAt(timeline.id, 0, 2)).toBe(true);
    items = timeline.data.details?.items as any[];
    expect(items).toHaveLength(3);
    expect(
      items
        .slice(0, 2)
        .map((item) => [item.sourceStartSeconds, item.durationSeconds]),
    ).toEqual([
      [2, 2],
      [4, 3],
    ]);

    expect(store.mergeTimelineItemWithNext(timeline.id, 0)).toBe(true);
    items = timeline.data.details?.items as any[];
    expect(items).toHaveLength(2);
    expect([items[0].sourceStartSeconds, items[0].durationSeconds]).toEqual([
      2, 5,
    ]);
  });

  it('applies one node style override to selected shot/image nodes and resets to inherit', () => {
    const graph = graphFixture() as any;
    graph.nodes.push(
      {
        body: '',
        clientId: 's1',
        details: {},
        height: 200,
        kind: 'shot',
        label: '分镜1',
        nodeStatus: 'ready',
        width: 300,
        x: 0,
        y: 400,
      },
      {
        body: '',
        clientId: 's2',
        details: {},
        height: 200,
        kind: 'shot',
        label: '分镜2',
        nodeStatus: 'ready',
        width: 300,
        x: 320,
        y: 400,
      },
    );
    const store = useCanvasGraphStore();
    store.applyGraph(graph);
    const override = {
      code: 'live-action',
      label: '真人风格',
      mode: 'preset' as const,
      prompt: '真人实拍',
    };

    expect(
      store.applyStyleOverrideToNodes(['s1', 's2', 'a', 'b'], override),
    ).toBe(3);
    expect(
      store.nodes.find((node) => node.id === 's1')?.data.details
        ?.styleOverride,
    ).toEqual(override);
    expect(
      store.nodes.find((node) => node.id === 's2')?.data.details
        ?.styleOverride,
    ).toEqual(override);
    expect(
      store.nodes.find((node) => node.id === 'a')?.data.details
        ?.styleOverride,
    ).toBeUndefined();
    expect(
      store.nodes.find((node) => node.id === 'b')?.data.details
        ?.styleOverride,
    ).toEqual(override);

    expect(
      store.applyStyleOverrideToNodes(['s1', 's2', 'b'], undefined),
    ).toBe(3);
    expect(
      store.nodes.find((node) => node.id === 's1')?.data.details
        ?.styleOverride,
    ).toBeUndefined();
    expect(
      store.nodes.find((node) => node.id === 's2')?.data.details
        ?.styleOverride,
    ).toBeUndefined();
    expect(
      store.nodes.find((node) => node.id === 'b')?.data.details
        ?.styleOverride,
    ).toBeUndefined();
  });

  it('auto builds a timeline from selected video nodes and skips already-present clips', async () => {
    const graph = graphFixture() as any;
    const video = (
      clientId: string,
      segmentId: string,
      takeId: string,
      segmentSeq: number,
    ) => ({
      body: '',
      clientId,
      details: {
        durationSeconds: 5,
        episodeId: 'e1',
        materialId: `m-${segmentId}`,
        segmentId,
        segmentSeq,
        sourceType: 'segment_video',
        subtitleText: '台词',
        takeId,
        url: `https://example.com/${segmentId}.mp4`,
      },
      height: 200,
      kind: 'video',
      label: `视频${segmentId}`,
      nodeStatus: 'ready',
      width: 300,
      x: 0,
      y: 400,
    });
    graph.nodes.push(
      video('v1', 's1', 't1', 1),
      video('v2', 's2', 't2', 2),
      {
        body: '',
        clientId: 'tl1',
        details: { episodeId: 'e1', items: [], totalDurationSeconds: 0 },
        height: 200,
        kind: 'timeline',
        label: '剪辑条',
        nodeStatus: 'ready',
        width: 300,
        x: 500,
        y: 400,
      },
    );
    const store = useCanvasGraphStore();
    store.applyGraph(graph);
    const timeline = store.nodes.find((node) => node.data.kind === 'timeline')!;

    // 故意按倒序选择：自动成条仍应按分镜段序排列。
    const result = await store.autoBuildTimelineFromVideoNodes(['v2', 'v1']);
    expect(result).toMatchObject({ added: 2, skipped: 0 });
    const items = timeline.data.details?.items as any[];
    expect(items.map((item) => item.videoNodeClientId)).toEqual(['v1', 'v2']);
    expect(items.map((item) => item.order)).toEqual([1, 2]);

    const again = await store.autoBuildTimelineFromVideoNodes(['v2', 'v1']);
    expect(again).toMatchObject({ added: 0, skipped: 2 });
    expect(timeline.data.details?.items).toHaveLength(2);
  });

  it('sorts an existing timeline by segment order and renumbers without changing duration', () => {
    const graph = graphFixture() as any;
    graph.nodes.push({
      body: '',
      clientId: 'tl1',
      details: {
        episodeId: 'e1',
        items: [
          {
            durationSeconds: 5,
            order: 1,
            segmentSeq: 2,
            videoNodeClientId: 'v2',
          },
          {
            durationSeconds: 7,
            order: 2,
            segmentSeq: 1,
            videoNodeClientId: 'v1',
          },
        ],
        totalDurationSeconds: 12,
      },
      height: 200,
      kind: 'timeline',
      label: '剪辑条',
      nodeStatus: 'ready',
      width: 300,
      x: 500,
      y: 400,
    });
    const store = useCanvasGraphStore();
    store.applyGraph(graph);
    const timeline = store.nodes.find((node) => node.id === 'tl1')!;

    store.sortTimelineByNarrative('tl1');

    const items = timeline.data.details?.items as any[];
    expect(items.map((item) => item.videoNodeClientId)).toEqual(['v1', 'v2']);
    expect(items.map((item) => item.order)).toEqual([1, 2]);
    expect(timeline.data.details?.totalDurationSeconds).toBe(12);
  });

  it('undoes and redoes a timeline narrative sort through graph history', () => {
    const graph = graphFixture() as any;
    graph.nodes.push({
      body: '',
      clientId: 'tl1',
      details: {
        episodeId: 'e1',
        items: [
          {
            durationSeconds: 5,
            order: 1,
            segmentSeq: 2,
            videoNodeClientId: 'v2',
          },
          {
            durationSeconds: 7,
            order: 2,
            segmentSeq: 1,
            videoNodeClientId: 'v1',
          },
        ],
        totalDurationSeconds: 12,
      },
      height: 200,
      kind: 'timeline',
      label: '剪辑条',
      nodeStatus: 'ready',
      width: 300,
      x: 500,
      y: 400,
    });
    const store = useCanvasGraphStore();
    store.applyGraph(graph);
    const timeline = () => store.nodes.find((node) => node.id === 'tl1')!;

    store.sortTimelineByNarrative('tl1');
    expect(
      (timeline().data.details?.items as any[]).map(
        (item) => item.videoNodeClientId,
      ),
    ).toEqual(['v1', 'v2']);

    expect(store.undo()).toBe(true);
    expect(
      (timeline().data.details?.items as any[]).map(
        (item) => item.videoNodeClientId,
      ),
    ).toEqual(['v2', 'v1']);

    expect(store.redo()).toBe(true);
    expect(
      (timeline().data.details?.items as any[]).map(
        (item) => item.videoNodeClientId,
      ),
    ).toEqual(['v1', 'v2']);
  });

  it('auto build deduplicates the same segment and take across different video nodes', async () => {
    const graph = graphFixture() as any;
    const video = (clientId: string) => ({
      body: '',
      clientId,
      details: {
        durationSeconds: 5,
        episodeId: 'e1',
        materialId: 'm-s1',
        segmentId: 's1',
        segmentSeq: 1,
        sourceType: 'segment_video',
        subtitleText: '台词',
        takeId: 't1',
        url: 'https://example.com/s1.mp4',
      },
      height: 200,
      kind: 'video',
      label: `视频${clientId}`,
      nodeStatus: 'ready',
      width: 300,
      x: 0,
      y: 400,
    });
    graph.nodes.push(
      video('v1'),
      video('v1copy'),
      {
        body: '',
        clientId: 'tl1',
        details: { episodeId: 'e1', items: [], totalDurationSeconds: 0 },
        height: 200,
        kind: 'timeline',
        label: '剪辑条',
        nodeStatus: 'ready',
        width: 300,
        x: 500,
        y: 400,
      },
    );
    const store = useCanvasGraphStore();
    store.applyGraph(graph);
    const timeline = store.nodes.find((node) => node.id === 'tl1')!;

    const result = await store.autoBuildTimelineFromVideoNodes([
      'v1copy',
      'v1',
    ]);

    expect(result).toMatchObject({ added: 1, skipped: 1 });
    const items = timeline.data.details?.items as any[];
    expect(items).toHaveLength(1);
    expect(items[0]).toMatchObject({ segmentId: 's1', takeId: 't1' });
  });
});
