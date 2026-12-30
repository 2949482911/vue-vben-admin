import type { Connection } from '@vue-flow/core';

import type { CSSProperties } from 'vue';

import type { CanvasNodeStyleOverride } from './canvasNodeStyle';
import type { CanvasTemplate } from './canvasTemplates';

import type {
  CanvasBindTakeResult,
  CanvasBlueprint,
  CanvasGraph,
  CanvasGraphEdge,
  CanvasGraphNode,
  CanvasGroup,
  CanvasNodeKind,
  CanvasSaveRequest,
  CanvasSummary,
  CanvasTimelineItem,
  CanvasVideoAssetItem,
} from '#/api/models/ai_asset_canvas';

import { computed, ref } from 'vue';

import { message } from 'ant-design-vue';
import { defineStore } from 'pinia';

import { aiAssetCanvasApi } from '#/api/core/ai_asset_canvas';

import { formatApiError, parseApiError } from '../error';
import {
  duplicateTimelineClip,
  mergeTimelineClips,
  moveTimelineClip,
  removeTimelineClipsByOrders,
  renumberTimelineClips,
  sortTimelineClipsByNarrative,
  splitTimelineClip,
  timelineClipRange,
} from './timelineClips';

export interface CanvasFlowNodeData {
  assetId?: null | string;
  body?: null | string;
  clientId: string;
  details?: null | Record<string, unknown>;
  groupClientId?: null | string;
  height: number;
  kind: CanvasNodeKind;
  label: string;
  nodeStatus?: string;
  referenceIds?: Array<number | string>;
  width: number;
}

export interface CanvasFlowNode {
  data: CanvasFlowNodeData;
  id: string;
  position: { x: number; y: number };
  selected?: boolean;
  style?: CSSProperties;
  type: string;
  zIndex?: number;
}

/** 镜头卡场景回显：已绑定资产名优先，脚本场景名只作副信息 */
export interface CanvasShotSceneInfo {
  assetName: string;
  scriptName: string;
}

export interface CanvasFlowEdge {
  data?: Record<string, unknown>;
  id: string;
  label?: string;
  source: string;
  sourceHandle?: null | string;
  target: string;
  targetHandle?: null | string;
  type?: string;
}

interface CanvasHistoryNode {
  id: string;
  position: { x: number; y: number };
  zIndex?: number;
  data: CanvasFlowNodeData;
}

interface CanvasHistoryEdge {
  id: string;
  label?: string;
  source: string;
  sourceHandle?: null | string;
  target: string;
  targetHandle?: null | string;
  type?: string;
  data?: Record<string, unknown>;
}

interface CanvasHistorySnapshot {
  nodes: CanvasHistoryNode[];
  edges: CanvasHistoryEdge[];
  groups: CanvasGroup[];
}

export type CanvasShotActionType =
  | 'approve'
  | 'edit'
  | 'expand'
  | 'keyframe'
  | 'output-video'
  | 'segment-video'
  | 'video';

export type CanvasVideoActionType = 'preview' | 'replace' | 'upload';

export type CanvasTimelineActionType = 'compose' | 'open' | 'preview';

export interface CanvasShotActionRequest {
  nodeId: string;
  shotId: string;
  type: CanvasShotActionType;
}

const KIND_RANK: Record<string, number> = {
  text: 0,
  storyboard: 1,
  workflow: 2,
  prompt: 3,
  shot: 4,
  subcanvas: 5,
  entity: 6,
  scene3d: 6,
  director3d: 6,
  codeVideo: 6,
  timeline: 6,
  character: 6,
  image: 7,
  video: 8,
  audio: 9,
};

const NODE_GAP_X = 48;
const NODE_GAP_Y = 56;
const BLOCK_GAP_Y = 90;
const ORIGIN_X = 80;
const ORIGIN_Y = 80;
const HISTORY_LIMIT = 60;

function makeClientId(prefix: string): string {
  const random =
    typeof crypto !== 'undefined' && 'randomUUID' in crypto
      ? crypto.randomUUID().replaceAll('-', '').slice(0, 12)
      : Math.random().toString(36).slice(2, 14);
  return `${prefix}_${random}`;
}

export const useCanvasGraphStore = defineStore('aiAssetCanvasGraph', () => {
  const blueprints = ref<Record<string, CanvasBlueprint>>({});
  const canvas = ref<CanvasSummary>();
  const nodes = ref<CanvasFlowNode[]>([]);
  const edges = ref<CanvasFlowEdge[]>([]);
  const groups = ref<CanvasGroup[]>([]);
  const viewport = ref({ x: 0, y: 0, zoom: 1 });
  const selectedNodeIds = ref<string[]>([]);
  const loading = ref(false);
  const saving = ref(false);
  const dirty = ref(false);
  const conflict = ref(false);
  const error = ref('');
  const lastSavedAt = ref('');
  const snapToGrid = ref(true);
  const hideEdges = ref(false);
  const initialized = ref(false);
  const groupReferenceSource = ref<string>();
  const episodeId = ref<number | string>();
  const splitTargetNodeId = ref<string>();
  const boxSelectMode = ref(false);
  const workspaceFocusRequest = ref<'entity' | 'material'>();
  const outlineFocusGroupId = ref<string>();
  const shotActionRequest = ref<CanvasShotActionRequest>();
  const nodeInfoRequestId = ref<string>();
  const nodeInfoCloseToken = ref(0);
  const videoActionRequest = ref<{
    nodeId: string;
    type: CanvasVideoActionType;
  }>();
  const videoFrameRequestNodeId = ref<string>();
  const imageCropRequestNodeId = ref<string>();
  const imageAnnotateRequestNodeId = ref<string>();
  const imageGenerateRequestNodeId = ref<string>();
  const materialPushRequestNodeId = ref<string>();
  const timelineActionRequest = ref<{
    action: CanvasTimelineActionType;
    nodeId: string;
  }>();
  const shotSceneInfo = ref<Record<string, CanvasShotSceneInfo>>({});
  const historyPast = ref<string[]>([]);
  const historyFuture = ref<string[]>([]);
  const canUndo = computed(() => historyPast.value.length > 0);
  const canRedo = computed(() => historyFuture.value.length > 0);

  let saveTimer: ReturnType<typeof setTimeout> | undefined;
  let savingPromise: Promise<void> | undefined;
  let changeSeq = 0;
  let graphEpoch = 0;
  let historyTimer: ReturnType<typeof setTimeout> | undefined;
  let historyCurrent = '';
  let restoringHistory = false;

  interface CanvasNodeClipboard {
    edges: CanvasHistoryEdge[];
    nodes: CanvasHistoryNode[];
    originX: number;
    originY: number;
    pasteCount: number;
  }

  let nodeClipboard: CanvasNodeClipboard | undefined;
  const hasClipboard = ref(false);

  const hasCanvas = computed(() => Boolean(canvas.value));
  const nodeCount = computed(() => nodes.value.length);
  const edgeCount = computed(() => edges.value.length);
  const groupCount = computed(() => groups.value.length);
  const groupReferenceTitle = computed(() => {
    const group = groups.value.find(
      (item) => item.clientId === groupReferenceSource.value,
    );
    return group?.title ?? '';
  });

  function blueprintOf(kind: string): CanvasBlueprint | undefined {
    return blueprints.value[kind];
  }

  function setShotSceneInfo(next: Record<string, CanvasShotSceneInfo>) {
    shotSceneInfo.value = next;
  }

  function setBlueprints(list: CanvasBlueprint[]) {
    blueprints.value = Object.fromEntries(list.map((item) => [item.kind, item]));
  }

  function cancelScheduledSave() {
    if (saveTimer) {
      clearTimeout(saveTimer);
      saveTimer = undefined;
    }
  }

  function scheduleSave() {
    cancelScheduledSave();
    saveTimer = setTimeout(() => {
      saveTimer = undefined;
      void saveNow();
    }, 700);
  }

  /** 应用模板：在现有节点右侧追加新节点与内部连线，重置 clientId，不覆盖原节点。 */
  function applyTemplate(template: CanvasTemplate): string[] {
    if (!template.nodes.length) {
      return [];
    }
    const existing = nodes.value;
    const originX =
      existing.length > 0
        ? Math.max(
            ...existing.map(
              (node) => node.position.x + (node.data.width ?? 0),
            ),
          ) + 80
        : ORIGIN_X;
    const originY =
      existing.length > 0
        ? Math.min(...existing.map((node) => node.position.y))
        : ORIGIN_Y;
    let maxZ = existing.reduce((max, node) => Math.max(max, node.zIndex ?? 0), 0);
    const usedIds = new Set(existing.map((node) => node.id));
    const idMap = new Map<number, string>();
    const newNodes: CanvasFlowNode[] = template.nodes.map((source, index) => {
      let id = makeClientId('node');
      while (usedIds.has(id)) {
        id = makeClientId('node');
      }
      usedIds.add(id);
      idMap.set(index, id);
      const details = source.details ? cloneJson(source.details) : {};
      // 模板复制出来的分镜/视频不能被下一次分集同步当成受管节点覆盖
      if (source.kind === 'shot' || source.kind === 'video') {
        details.clientSource = 'template-copy';
      }
      maxZ += 1;
      return {
        id,
        type: 'canvas',
        position: { x: originX + source.x, y: originY + source.y },
        zIndex: maxZ,
        data: {
          assetId: source.assetId ?? undefined,
          body: source.body ?? '',
          clientId: id,
          details,
          height: source.height,
          kind: source.kind as CanvasNodeKind,
          label: source.label,
          nodeStatus: 'ready',
          referenceIds: [...(source.referenceIds ?? [])],
          width: source.width,
        },
        style: {
          height: `${source.height}px`,
          width: `${source.width}px`,
        },
      };
    });
    const newEdges: CanvasFlowEdge[] = [];
    for (const edge of template.edges) {
      const source = idMap.get(edge.sourceIndex);
      const target = idMap.get(edge.targetIndex);
      if (!source || !target) {
        continue;
      }
      const edgeId = makeClientId('edge');
      newEdges.push({
        id: edgeId,
        data: {
          clientId: edgeId,
          referenceType: edge.referenceType || 'uses',
          style: edge.style,
        },
        label: edge.label || '引用',
        source,
        sourceHandle: edge.sourcePort || null,
        target,
        targetHandle: edge.targetPort || null,
        type: 'canvas',
      });
    }
    nodes.value = [...existing, ...newNodes];
    edges.value = [...edges.value, ...newEdges];
    selectedNodeIds.value = newNodes.map((node) => node.id);
    markDirty();
    return selectedNodeIds.value;
  }

  function applyGraph(graph: CanvasGraph) {
    cancelScheduledSave();
    graphEpoch += 1;
    canvas.value = graph.canvas;
    viewport.value = {
      x: Number(graph.canvas.viewportX ?? 0),
      y: Number(graph.canvas.viewportY ?? 0),
      zoom: Number(graph.canvas.zoom ?? 1),
    };
    groups.value = graph.groups ?? [];
    nodes.value = (graph.nodes ?? []).map(toFlowNode);
    edges.value = (graph.edges ?? []).map(toFlowEdge);
    applyGroupCollapseVisibility();
    selectedNodeIds.value = [];
    dirty.value = false;
    conflict.value = false;
    error.value = '';
    groupReferenceSource.value = undefined;
    splitTargetNodeId.value = undefined;
    shotActionRequest.value = undefined;
    nodeInfoRequestId.value = undefined;
    videoActionRequest.value = undefined;
    timelineActionRequest.value = undefined;
    lastSavedAt.value = new Date().toISOString();
    initialized.value = true;
    resetHistory();
  }

  function resetGraph() {
    cancelScheduledSave();
    graphEpoch += 1;
    canvas.value = undefined;
    nodes.value = [];
    edges.value = [];
    groups.value = [];
    viewport.value = { x: 0, y: 0, zoom: 1 };
    selectedNodeIds.value = [];
    dirty.value = false;
    conflict.value = false;
    error.value = '';
    lastSavedAt.value = '';
    groupReferenceSource.value = undefined;
    splitTargetNodeId.value = undefined;
    shotActionRequest.value = undefined;
    nodeInfoRequestId.value = undefined;
    videoActionRequest.value = undefined;
    timelineActionRequest.value = undefined;
    shotSceneInfo.value = {};
    initialized.value = false;
    clearHistory();
  }

  async function loadBlueprints() {
    setBlueprints(await aiAssetCanvasApi.fetchBlueprints());
  }

  async function loadGraph(canvasId: number | string) {
    if (String(canvas.value?.id ?? '') !== String(canvasId)) {
      resetGraph();
    }
    loading.value = true;
    error.value = '';
    try {
      applyGraph(await aiAssetCanvasApi.fetchCanvas(canvasId));
    } catch (err) {
      error.value = formatApiError(parseApiError(err));
      throw err;
    } finally {
      loading.value = false;
    }
  }

  function toFlowNode(node: CanvasGraphNode): CanvasFlowNode {
    const blueprint = blueprintOf(node.kind);
    const width = node.width || blueprint?.width || 360;
    const height = node.height || blueprint?.height || 260;
    return {
      id: node.clientId,
      type: 'canvas',
      position: { x: Number(node.x ?? 0), y: Number(node.y ?? 0) },
      data: {
        clientId: node.clientId,
        kind: node.kind,
        label: node.label || blueprint?.label || node.kind,
        body: node.body,
        details: node.details,
        assetId: node.assetId,
        referenceIds: node.referenceIds ?? [],
        groupClientId: node.groupClientId,
        nodeStatus: node.nodeStatus || 'ready',
        width,
        height,
      },
      style: { width: `${width}px`, height: `${height}px` },
    };
  }

  function toFlowEdge(edge: CanvasGraphEdge): CanvasFlowEdge {
    return {
      id: edge.clientId,
      source: edge.sourceNodeClientId,
      target: edge.targetNodeClientId,
      sourceHandle: edge.sourcePort,
      targetHandle: edge.targetPort,
      label: edge.label || '引用',
      type: 'canvas',
      data: {
        clientId: edge.clientId,
        referenceType: edge.referenceType || 'uses',
        style: edge.style ?? undefined,
      },
    };
  }

  function cloneJson<T>(value: T): T {
    return value === undefined
      ? value
      : (JSON.parse(JSON.stringify(value)) as T);
  }

  function snapshotGraph(): string {
    const snapshot: CanvasHistorySnapshot = {
      nodes: nodes.value.map((node) => ({
        id: node.id,
        position: { x: node.position.x, y: node.position.y },
        zIndex: node.zIndex,
        data: cloneJson(node.data),
      })),
      edges: edges.value.map((edge) => ({
        id: edge.id,
        label: edge.label,
        source: edge.source,
        sourceHandle: edge.sourceHandle ?? null,
        target: edge.target,
        targetHandle: edge.targetHandle ?? null,
        type: edge.type ?? 'canvas',
        data: cloneJson(edge.data),
      })),
      groups: cloneJson(groups.value),
    };
    return JSON.stringify(snapshot);
  }

  function restoreHistorySnapshot(serialized: string) {
    let snapshot: CanvasHistorySnapshot;
    try {
      snapshot = JSON.parse(serialized) as CanvasHistorySnapshot;
    } catch {
      return false;
    }
    restoringHistory = true;
    try {
      nodes.value = snapshot.nodes.map((node) => ({
        id: node.id,
        type: 'canvas',
        position: { ...node.position },
        zIndex: node.zIndex,
        data: cloneJson(node.data),
        style: {
          width: `${node.data.width}px`,
          height: `${node.data.height}px`,
        },
      }));
      edges.value = snapshot.edges.map((edge) => ({
        ...cloneJson(edge),
        type: edge.type ?? 'canvas',
      }));
      groups.value = cloneJson(snapshot.groups);
      applyGroupCollapseVisibility();
      const currentIds = new Set(nodes.value.map((node) => node.id));
      selectedNodeIds.value = selectedNodeIds.value.filter((id) =>
        currentIds.has(id),
      );
      markDirty();
    } finally {
      restoringHistory = false;
    }
    return true;
  }

  function clearHistory() {
    if (historyTimer) {
      clearTimeout(historyTimer);
      historyTimer = undefined;
    }
    historyPast.value = [];
    historyFuture.value = [];
    historyCurrent = '';
  }

  function resetHistory() {
    clearHistory();
    historyCurrent = snapshotGraph();
  }

  function commitHistory() {
    if (!initialized.value || !canvas.value) {
      return;
    }
    const next = snapshotGraph();
    if (!historyCurrent) {
      historyCurrent = next;
      return;
    }
    if (next === historyCurrent) {
      return;
    }
    historyPast.value = [...historyPast.value, historyCurrent].slice(
      -HISTORY_LIMIT,
    );
    historyCurrent = next;
    historyFuture.value = [];
  }

  function scheduleHistoryCommit() {
    if (historyTimer) {
      clearTimeout(historyTimer);
    }
    historyTimer = setTimeout(() => {
      historyTimer = undefined;
      commitHistory();
    }, 350);
  }

  function flushHistoryCommit() {
    if (historyTimer) {
      clearTimeout(historyTimer);
      historyTimer = undefined;
    }
    commitHistory();
  }

  function undo() {
    if (!canvas.value) {
      return false;
    }
    flushHistoryCommit();
    const previous = historyPast.value.at(-1);
    if (!previous) {
      return false;
    }
    historyPast.value = historyPast.value.slice(0, -1);
    historyFuture.value = [...historyFuture.value, historyCurrent];
    historyCurrent = previous;
    return restoreHistorySnapshot(previous);
  }

  function redo() {
    if (!canvas.value) {
      return false;
    }
    flushHistoryCommit();
    const next = historyFuture.value.at(-1);
    if (!next) {
      return false;
    }
    historyFuture.value = historyFuture.value.slice(0, -1);
    historyPast.value = [...historyPast.value, historyCurrent].slice(
      -HISTORY_LIMIT,
    );
    historyCurrent = next;
    return restoreHistorySnapshot(next);
  }

  function markDirty() {
    dirty.value = true;
    changeSeq += 1;
    if (!restoringHistory) {
      scheduleHistoryCommit();
    }
    if (conflict.value) {
      return;
    }
    scheduleSave();
  }

  function touch() {
    markDirty();
  }

  function buildPayload(): CanvasSaveRequest {
    return {
      baseRevision: canvas.value?.revision ?? '0',
      viewport: { ...viewport.value },
      nodes: nodes.value.map((node) => ({
        clientId: node.data.clientId,
        kind: node.data.kind,
        label: node.data.label,
        body: node.data.body,
        details: node.data.details,
        assetId: node.data.assetId ?? undefined,
        referenceIds: node.data.referenceIds ?? [],
        x: node.position.x,
        y: node.position.y,
        width: node.data.width,
        height: node.data.height,
        groupClientId: node.data.groupClientId,
        zIndex: node.zIndex ?? 0,
        nodeStatus: node.data.nodeStatus,
      })),
      edges: edges.value.map((edge) => ({
        clientId: String(edge.data?.clientId ?? edge.id),
        sourceNodeClientId: String(edge.source),
        sourcePort: String(edge.sourceHandle ?? ''),
        targetNodeClientId: String(edge.target),
        targetPort: String(edge.targetHandle ?? ''),
        referenceType: String(edge.data?.referenceType ?? 'uses'),
        label: typeof edge.label === 'string' ? edge.label : '引用',
        style: edge.data?.style as Record<string, unknown> | undefined,
      })),
      groups: groups.value.map((group) => ({
        clientId: group.clientId,
        parentGroupClientId: group.parentGroupClientId ?? null,
        title: group.title,
        color: group.color ?? undefined,
        collapsed: group.collapsed ?? 0,
        sort: group.sort ?? 0,
      })),
    };
  }

  /**
   * 保存是图快照 + revision CAS：成功后只推进 revision，
   * 保存期间产生的新编辑保持 dirty 并补一次保存，避免旧响应覆盖新操作。
   */
  async function saveNow() {
    if (!canvas.value || saving.value) {
      return;
    }
    if (conflict.value) {
      message.warning('画布版本冲突，请刷新后重试');
      return;
    }
    if (!dirty.value) {
      return;
    }
    cancelScheduledSave();
    const targetCanvasId = canvas.value.id;
    const epoch = graphEpoch;
    const seq = changeSeq;
    const payload = buildPayload();
    saving.value = true;
    error.value = '';
    const task = (async () => {
      try {
        const saved = await aiAssetCanvasApi.saveCanvas(
          targetCanvasId,
          payload,
        );
        if (
          epoch !== graphEpoch ||
          String(canvas.value?.id) !== String(targetCanvasId)
        ) {
          return;
        }
        canvas.value = saved.canvas;
        lastSavedAt.value = new Date().toISOString();
        if (seq === changeSeq) {
          dirty.value = false;
        } else {
          scheduleSave();
        }
      } catch (err) {
        if (epoch !== graphEpoch) {
          return;
        }
        const info = parseApiError(err);
        conflict.value = info.status === 409;
        error.value = formatApiError(info);
        message.error(error.value);
      } finally {
        saving.value = false;
        if (dirty.value && !saveTimer && !conflict.value && !error.value) {
          scheduleSave();
        }
      }
    })();
    savingPromise = task;
    try {
      await task;
    } finally {
      if (savingPromise === task) {
        savingPromise = undefined;
      }
    }
  }

  /**
   * 等待保存真正落库。全图保存是逐节点 upsert，35 个节点单次可达十余秒，
   * 必须等待进行中的请求，不能按固定次数提前返回，否则刷新会中断保存。
   */
  async function flushSave(timeoutMs = 120_000) {
    const deadline = Date.now() + timeoutMs;
    while (Date.now() < deadline) {
      if (conflict.value || error.value) {
        return false;
      }
      if (!dirty.value && !saving.value) {
        return true;
      }
      if (saving.value) {
        await (savingPromise ?? Promise.resolve());
      } else {
        await saveNow();
      }
      if (!dirty.value && !saving.value) {
        return !conflict.value && !error.value;
      }
      await new Promise((resolve) => setTimeout(resolve, 50));
    }
    return !dirty.value && !saving.value && !conflict.value && !error.value;
  }

  function addNode(
    kind: CanvasNodeKind,
    position: { x: number; y: number },
  ): CanvasFlowNode | undefined {
    const blueprint = blueprintOf(kind);
    if (!blueprint) {
      message.warning(`节点蓝图未加载：${kind}`);
      return undefined;
    }
    const clientId = makeClientId('node');
    const node: CanvasFlowNode = {
      id: clientId,
      type: 'canvas',
      position: { ...position },
      data: {
        clientId,
        kind,
        label: blueprint.label,
        body: '',
        details: {},
        referenceIds: [],
        nodeStatus: 'ready',
        width: blueprint.width,
        height: blueprint.height,
      },
      style: { width: `${blueprint.width}px`, height: `${blueprint.height}px` },
    };
    nodes.value = [...nodes.value, node];
    markDirty();
    return node;
  }

  function updateNodeData(id: string, patch: Partial<CanvasFlowNodeData>) {
    const node = nodes.value.find((item) => item.id === id);
    if (!node) {
      return;
    }
    node.data = { ...node.data, ...patch } as CanvasFlowNodeData;
    if (patch.width || patch.height) {
      const width = patch.width ?? node.data.width;
      const height = patch.height ?? node.data.height;
      node.data.width = width;
      node.data.height = height;
      node.style = { ...node.style, width: `${width}px`, height: `${height}px` };
    }
    markDirty();
  }

  /** 将同一节点风格（或继承）批量应用到所选分镜节点；返回实际更新的节点数。 */
  function applyStyleOverrideToNodes(
    ids: string[],
    override?: CanvasNodeStyleOverride,
  ) {
    const selected = new Set(ids);
    let count = 0;
    nodes.value = nodes.value.map((node) => {
      if (
        !selected.has(node.id) ||
        (node.data.kind !== 'shot' && node.data.kind !== 'image')
      ) {
        return node;
      }
      const details = { ...(node.data.details ?? {}) };
      if (override) {
        details.styleOverride = { ...override };
      } else {
        delete details.styleOverride;
      }
      count += 1;
      return { ...node, data: { ...node.data, details } };
    });
    if (count > 0) {
      markDirty();
    }
    return count;
  }

  function removeNode(id: string) {
    removeNodes([id]);
  }

  function removeNodes(ids: string[]) {
    const idSet = new Set(ids);
    if (!idSet.size) {
      return 0;
    }
    const removed = nodes.value.filter((node) => idSet.has(node.id)).length;
    if (!removed) {
      return 0;
    }
    nodes.value = nodes.value.filter((node) => !idSet.has(node.id));
    edges.value = edges.value.filter(
      (edge) => !idSet.has(edge.source) && !idSet.has(edge.target),
    );
    selectedNodeIds.value = selectedNodeIds.value.filter(
      (id) => !idSet.has(id),
    );
    markDirty();
    return removed;
  }

  function isPinnedNode(node: CanvasFlowNode) {
    return node.data.details?.pinned === true;
  }

  function togglePin(id: string) {
    const node = nodes.value.find((item) => item.id === id);
    if (!node) {
      return false;
    }
    const pinned = isPinnedNode(node);
    node.data = {
      ...node.data,
      details: {
        ...(node.data.details ?? {}),
        pinned: !pinned,
      },
    };
    markDirty();
    return !pinned;
  }

  function copySelection(ids = selectedNodeIds.value): number {
    const selected = new Set(ids);
    const selectedNodes = nodes.value.filter((node) => selected.has(node.id));
    if (!selectedNodes.length) {
      return 0;
    }
    const originX = Math.min(...selectedNodes.map((node) => node.position.x));
    const originY = Math.min(...selectedNodes.map((node) => node.position.y));
    const selectedEdges = edges.value.filter(
      (edge) => selected.has(edge.source) && selected.has(edge.target),
    );
    nodeClipboard = {
      nodes: cloneJson(
        selectedNodes.map((node) => ({
          id: node.id,
          position: { ...node.position },
          zIndex: node.zIndex,
          data: node.data,
        })),
      ),
      edges: cloneJson(
        selectedEdges.map((edge) => ({
          id: edge.id,
          label: edge.label,
          source: edge.source,
          sourceHandle: edge.sourceHandle ?? null,
          target: edge.target,
          targetHandle: edge.targetHandle ?? null,
          type: edge.type ?? 'canvas',
          data: edge.data,
        })),
      ),
      originX,
      originY,
      pasteCount: 0,
    };
    hasClipboard.value = true;
    return selectedNodes.length;
  }

  function pasteClipboard(position?: { x: number; y: number }): string[] {
    const clipboard = nodeClipboard;
    if (!clipboard || !clipboard.nodes.length) {
      return [];
    }
    const offset = 48 * (clipboard.pasteCount + 1);
    clipboard.pasteCount += 1;
    const targetX = position ? position.x : clipboard.originX + offset;
    const targetY = position ? position.y : clipboard.originY + offset;
    const existingIds = new Set(nodes.value.map((node) => node.id));
    const groupIds = new Set(groups.value.map((group) => group.clientId));
    const idMap = new Map<string, string>();
    const newNodes: CanvasFlowNode[] = clipboard.nodes.map((source) => {
      let nextId = makeClientId('node');
      while (existingIds.has(nextId)) {
        nextId = makeClientId('node');
      }
      existingIds.add(nextId);
      idMap.set(source.id, nextId);
      const data = cloneJson(source.data);
      data.clientId = nextId;
      data.label = `${source.data.label} 副本`;
      if (
        data.details &&
        (data.kind === 'shot' || data.kind === 'video')
      ) {
        // 副本不能再被分集同步当成受管节点原地覆盖
        data.details.clientSource = 'canvas-copy';
      }
      if (data.groupClientId && !groupIds.has(data.groupClientId)) {
        delete data.groupClientId;
      }
      return {
        id: nextId,
        type: 'canvas',
        position: {
          x: targetX + (source.position.x - clipboard.originX),
          y: targetY + (source.position.y - clipboard.originY),
        },
        zIndex: source.zIndex,
        data,
        style: {
          width: `${data.width}px`,
          height: `${data.height}px`,
        },
        selected: true,
      };
    });
    const newEdges: CanvasFlowEdge[] = [];
    for (const edge of clipboard.edges) {
      const source = idMap.get(edge.source);
      const target = idMap.get(edge.target);
      if (!source || !target) {
        continue;
      }
      const edgeId = makeClientId('edge');
      newEdges.push({
        ...cloneJson(edge),
        id: edgeId,
        source,
        target,
        type: edge.type ?? 'canvas',
        data: {
          ...(edge.data ? cloneJson(edge.data) : {}),
          clientId: edgeId,
        },
      });
    }
    nodes.value = [
      ...nodes.value.map((node) =>
        node.selected ? { ...node, selected: false } : node,
      ),
      ...newNodes,
    ];
    edges.value = [...edges.value, ...newEdges];
    selectedNodeIds.value = newNodes.map((node) => node.id);
    markDirty();
    return selectedNodeIds.value;
  }

  function duplicateSelection(ids = selectedNodeIds.value): string[] {
    if (!copySelection(ids)) {
      return [];
    }
    return pasteClipboard();
  }

  function isValidConnection(connection: Connection): boolean {
    if (!connection.source || !connection.target) {
      return false;
    }
    if (connection.source === connection.target) {
      return false;
    }
    const source = nodes.value.find((node) => node.id === connection.source);
    const target = nodes.value.find((node) => node.id === connection.target);
    if (!source || !target) {
      return false;
    }
    const sourceBlueprint = blueprintOf(source.data.kind);
    const targetBlueprint = blueprintOf(target.data.kind);
    const sourcePort = sourceBlueprint?.outputs.find(
      (port) => port.id === connection.sourceHandle,
    );
    const targetPort = targetBlueprint?.inputs.find(
      (port) => port.id === connection.targetHandle,
    );
    if (!sourcePort || !targetPort) {
      return false;
    }
    return Boolean(targetPort.accepts?.includes(sourcePort.valueType));
  }

  function hasEdge(
    source: string,
    target: string,
    sourceHandle?: null | string,
    targetHandle?: null | string,
  ) {
    return edges.value.some(
      (edge) =>
        edge.source === source &&
        edge.target === target &&
        edge.sourceHandle === sourceHandle &&
        edge.targetHandle === targetHandle,
    );
  }

  function addConnection(
    source: string,
    target: string,
    sourceHandle?: null | string,
    targetHandle?: null | string,
  ): boolean {
    if (!isValidConnection({ source, target, sourceHandle, targetHandle })) {
      return false;
    }
    if (hasEdge(source, target, sourceHandle, targetHandle)) {
      return false;
    }
    const clientId = makeClientId('edge');
    edges.value = [
      ...edges.value,
      {
        id: clientId,
        source,
        target,
        sourceHandle,
        targetHandle,
        label: '引用',
        type: 'canvas',
        data: { clientId, referenceType: 'uses' },
      },
    ];
    markDirty();
    return true;
  }

  function connect(connection: Connection): boolean {
    if (!isValidConnection(connection)) {
      message.warning('这两个端口不能连接');
      return false;
    }
    return addConnection(
      connection.source,
      connection.target,
      connection.sourceHandle,
      connection.targetHandle,
    );
  }

  function removeEdge(id: string) {
    edges.value = edges.value.filter((edge) => edge.id !== id);
    markDirty();
  }

  function addGroupFromSelection(): CanvasGroup | undefined {
    if (!selectedNodeIds.value.length) {
      message.warning('先选择要分组的节点');
      return undefined;
    }
    const clientId = makeClientId('group');
    const group: CanvasGroup = {
      id: clientId,
      clientId,
      parentGroupClientId: null,
      title: '新建分组',
      color: 'blue',
      collapsed: 0,
      sort: groups.value.length,
    };
    groups.value = [...groups.value, group];
    nodes.value = nodes.value.map((node) =>
      selectedNodeIds.value.includes(node.id)
        ? ({
            ...node,
            data: { ...node.data, groupClientId: clientId },
          } as CanvasFlowNode)
        : node,
    );
    markDirty();
    return group;
  }

  function renameGroup(clientId: string, title: string) {
    groups.value = groups.value.map((group) =>
      group.clientId === clientId ? { ...group, title } : group,
    );
    markDirty();
  }

  function removeGroup(clientId: string) {
    const target = groups.value.find((group) => group.clientId === clientId);
    if (!target) {
      return;
    }
    const parent = target.parentGroupClientId ?? null;
    groups.value = groups.value
      .filter((group) => group.clientId !== clientId)
      .map((group) =>
        group.parentGroupClientId === clientId
          ? { ...group, parentGroupClientId: parent }
          : group,
      );
    nodes.value = nodes.value.map((node) =>
      node.data.groupClientId === clientId
        ? ({
            ...node,
            data: { ...node.data, groupClientId: parent },
          } as CanvasFlowNode)
        : node,
    );
    markDirty();
  }

  /** 分组包含自身与所有后代的 clientId（含循环保护） */
  function groupChainIds(rootClientId: string): string[] {
    const ids = new Set<string>([rootClientId]);
    let added = true;
    while (added) {
      added = false;
      for (const group of groups.value) {
        const parent = group.parentGroupClientId;
        if (parent && ids.has(parent) && !ids.has(group.clientId)) {
          ids.add(group.clientId);
          added = true;
        }
      }
    }
    return [...ids];
  }

  function memberNodes(groupClientId: string): CanvasFlowNode[] {
    const ids = new Set(groupChainIds(groupClientId));
    return nodes.value.filter(
      (node) => node.data.groupClientId && ids.has(node.data.groupClientId),
    );
  }

  function groupBounds(groupClientId: string) {
    const members = memberNodes(groupClientId);
    if (!members.length) {
      return undefined;
    }
    const minX = Math.min(...members.map((node) => node.position.x));
    const minY = Math.min(...members.map((node) => node.position.y));
    const maxX = Math.max(
      ...members.map((node) => node.position.x + node.data.width),
    );
    const maxY = Math.max(
      ...members.map((node) => node.position.y + node.data.height),
    );
    return {
      x: minX - 28,
      y: minY - 42,
      width: maxX - minX + 56,
      height: maxY - minY + 70,
    };
  }

  function beginGroupReference(clientId: string) {
    groupReferenceSource.value = clientId;
  }

  function cancelGroupReference() {
    groupReferenceSource.value = undefined;
  }

  function setEpisodeId(value?: number | string) {
    episodeId.value = value;
  }

  function toggleBoxSelectMode() {
    boxSelectMode.value = !boxSelectMode.value;
  }

  function requestWorkspaceFocus(mode: 'entity' | 'material') {
    workspaceFocusRequest.value = mode;
  }

  function clearWorkspaceFocusRequest() {
    workspaceFocusRequest.value = undefined;
  }

  function requestOutlineFocus(groupClientId: string) {
    outlineFocusGroupId.value = groupClientId;
  }

  function clearOutlineFocus() {
    outlineFocusGroupId.value = undefined;
  }

  function groupChainCollapsed(groupClientId?: null | string): boolean {
    let cursor = groupClientId;
    const seen = new Set<string>();
    while (cursor) {
      if (seen.has(cursor)) {
        return false;
      }
      seen.add(cursor);
      const group = groups.value.find((item) => item.clientId === cursor);
      if (!group) {
        return false;
      }
      if (Number(group.collapsed) === 1) {
        return true;
      }
      cursor = group.parentGroupClientId;
    }
    return false;
  }

  function applyGroupCollapseVisibility() {
    nodes.value = nodes.value.map((node) => {
      const hidden = groupChainCollapsed(node.data.groupClientId);
      return {
        ...node,
        style: {
          ...node.style,
          display: hidden ? 'none' : undefined,
        },
      };
    });
  }

  function toggleGroupCollapsed(clientId: string) {
    groups.value = groups.value.map((group) =>
      group.clientId === clientId
        ? { ...group, collapsed: Number(group.collapsed) === 1 ? 0 : 1 }
        : group,
    );
    applyGroupCollapseVisibility();
    markDirty();
  }

  function videoDetails(node: CanvasFlowNode) {
    return (node.data.details ?? {}) as Record<string, unknown>;
  }

  function timelineItemsOf(node: CanvasFlowNode): CanvasTimelineItem[] {
    const items = node.data.details?.items;
    return Array.isArray(items) ? (items as CanvasTimelineItem[]) : [];
  }

  function renumberTimeline(items: CanvasTimelineItem[]) {
    return items.map((item, index) => ({ ...item, order: index + 1 }));
  }

  function timelineTotal(items: CanvasTimelineItem[]) {
    return items.reduce(
      (total, item) => total + Number(item.durationSeconds ?? 0),
      0,
    );
  }

  function findTimelineNode(episodeId?: number | string) {
    const timelineNodes = nodes.value.filter(
      (node) => node.data.kind === 'timeline',
    );
    if (episodeId === undefined || episodeId === null) {
      return timelineNodes[0];
    }
    return timelineNodes.find((node) => {
      const value = node.data.details?.episodeId;
      return (
        value === undefined ||
        value === null ||
        String(value) === String(episodeId)
      );
    });
  }

  function findVideoNodeByTake(segmentId?: unknown, takeId?: unknown) {
    if (segmentId === undefined || takeId === undefined) {
      return undefined;
    }
    return nodes.value.find((node) => {
      if (node.data.kind !== 'video') {
        return false;
      }
      const details = videoDetails(node);
      return (
        String(details.segmentId ?? '') === String(segmentId) &&
        String(details.takeId ?? '') === String(takeId)
      );
    });
  }

  /** 幂等补齐 shot.shot → video.reference，快速连点/旧节点缺边时自愈 */
  function ensureVideoEdge(shotNodeId: string, videoNodeId: string) {
    const exists = edges.value.some(
      (edge) =>
        edge.source === shotNodeId &&
        edge.target === videoNodeId &&
        edge.sourceHandle === 'shot' &&
        edge.targetHandle === 'reference',
    );
    if (exists) {
      return true;
    }
    return connect({
      source: shotNodeId,
      sourceHandle: 'shot',
      target: videoNodeId,
      targetHandle: 'reference',
    });
  }

  /** 分镜段视频输出为视频节点；同 segment/take 幂等复用 */
  function createVideoFromSegment(input: {
    durationSeconds?: null | number;
    episodeId?: null | number | string;
    materialId?: null | number | string;
    segmentId?: null | number | string;
    segmentSeq?: null | number;
    shotId?: null | number | string;
    shotNodeId: string;
    subtitleText?: null | string;
    takeId?: null | number | string;
    thumbnailUrl?: null | string;
    url?: null | string;
  }): { created: boolean; edgeEnsured: boolean; node?: CanvasFlowNode } {
    const existing = findVideoNodeByTake(input.segmentId, input.takeId);
    if (existing) {
      return {
        created: false,
        edgeEnsured: ensureVideoEdge(input.shotNodeId, existing.id),
        node: existing,
      };
    }
    const shotNode = nodes.value.find((node) => node.id === input.shotNodeId);
    const blueprint = blueprintOf('video');
    if (!shotNode || !blueprint) {
      return { created: false, edgeEnsured: false };
    }
    const node = addNode('video', {
      x: shotNode.position.x + shotNode.data.width + 80,
      y: shotNode.position.y,
    });
    if (!node) {
      return { created: false, edgeEnsured: false };
    }
    const seq = input.segmentSeq ?? '';
    const details = {
      sourceType: 'segment_video',
      episodeId: input.episodeId ?? shotNode.data.details?.episodeId,
      segmentId: input.segmentId,
      segmentSeq: input.segmentSeq,
      shotId: input.shotId,
      shotSeq: shotNode.data.details?.seq,
      takeId: input.takeId,
      materialId: input.materialId,
      url: input.url,
      thumbnailUrl: input.thumbnailUrl,
      durationSeconds: input.durationSeconds,
      subtitleText: input.subtitleText ?? '',
      videoNodeTitle: `段${seq}`,
    };
    updateNodeData(node.id, {
      assetId:
        input.materialId === undefined || input.materialId === null
          ? null
          : String(input.materialId),
      body: `段${seq}`,
      details,
      label: `视频 · 段${seq}`,
      referenceIds:
        input.materialId === undefined || input.materialId === null
          ? []
          : [input.materialId],
    });
    const edgeEnsured = ensureVideoEdge(shotNode.id, node.id);
    markDirty();
    return { created: true, edgeEnsured, node };
  }

  /** 绑定真实 segment_video take 到视频节点 */
  function bindVideoTake(
    nodeId: string,
    asset: CanvasBindTakeResult | CanvasVideoAssetItem,
    episodeId?: null | number | string,
  ) {
    const node = nodes.value.find((item) => item.id === nodeId);
    if (!node) {
      return;
    }
    const seq = asset.segmentSeq ?? '';
    const details = {
      ...videoDetails(node),
      sourceType: 'segment_video',
      episodeId: episodeId ?? node.data.details?.episodeId,
      segmentId: asset.segmentId,
      segmentSeq: asset.segmentSeq,
      shotIds: (asset as CanvasBindTakeResult).shotIds ?? [],
      takeId: asset.takeId,
      materialId: asset.materialId,
      url: asset.url,
      thumbnailUrl: asset.thumbnailUrl,
      durationSeconds: asset.durationSeconds,
      subtitleText:
        (asset as CanvasBindTakeResult).subtitleText ??
        (asset as CanvasVideoAssetItem).subtitleText ??
        node.data.details?.subtitleText ??
        '',
      videoNodeTitle: `段${seq}`,
    };
    updateNodeData(node.id, {
      assetId:
        asset.materialId === undefined || asset.materialId === null
          ? null
          : String(asset.materialId),
      body: `段${seq}`,
      details,
      label: `视频 · 段${seq}`,
      referenceIds:
        asset.materialId === undefined || asset.materialId === null
          ? []
          : [asset.materialId],
    });
    markDirty();
  }

  /** 视频节点加入时间轴；同一 segment 可重复加入，由时间轴再裁剪/切开 */
  async function addVideoToTimeline(videoNodeId: string): Promise<
    | undefined
    | {
        duplicate?: boolean;
        reason?: string;
        subtitleMissing?: boolean;
        timelineNodeId?: string;
      }
  > {
    const videoNode = nodes.value.find((node) => node.id === videoNodeId);
    if (!videoNode || videoNode.data.kind !== 'video') {
      return { reason: '目标不是视频节点' };
    }
    const details = videoDetails(videoNode);
    if (
      details.sourceType !== 'segment_video' ||
      !details.segmentId ||
      !details.takeId ||
      !details.materialId ||
      !details.url
    ) {
      return { reason: '仅已绑定的段视频可加入剪辑条' };
    }
    let subtitleText =
      typeof details.subtitleText === 'string'
        ? details.subtitleText.trim()
        : '';
    if (!subtitleText && canvas.value?.id) {
      const rawEpisode = episodeId.value ?? details.episodeId;
      const targetEpisode =
        typeof rawEpisode === 'string' || typeof rawEpisode === 'number'
          ? rawEpisode
          : undefined;
      if (targetEpisode !== undefined) {
        try {
          const assets = await aiAssetCanvasApi.fetchCanvasVideoAssets(
            canvas.value.id,
            targetEpisode,
          );
          const matched = assets.items.find(
            (asset) =>
              String(asset.segmentId ?? '') ===
                String(details.segmentId ?? '') &&
              String(asset.takeId ?? '') === String(details.takeId ?? ''),
          );
          const assetSubtitle =
            typeof matched?.subtitleText === 'string'
              ? matched.subtitleText.trim()
              : '';
          if (assetSubtitle || matched?.shotIds?.length) {
            updateNodeData(videoNode.id, {
              details: {
                ...videoDetails(videoNode),
                shotIds: matched?.shotIds ?? details.shotIds ?? [],
                subtitleText: assetSubtitle || details.subtitleText,
              },
            });
          }
          subtitleText = assetSubtitle || subtitleText;
        } catch {
          // 字幕补齐失败不阻断加入；由后端 compose 使用 shots.dialogue
        }
      }
    }
    const rawEpisodeId = details.episodeId ?? episodeId.value;
    const targetEpisodeId =
      typeof rawEpisodeId === 'string' || typeof rawEpisodeId === 'number'
        ? rawEpisodeId
        : undefined;
    let timeline = findTimelineNode(targetEpisodeId);
    if (!timeline) {
      timeline = addNode('timeline', {
        x: videoNode.position.x,
        y: videoNode.position.y + videoNode.data.height + 80,
      });
      if (!timeline) {
        return { reason: '时间轴节点创建失败' };
      }
      updateNodeData(timeline.id, {
        details: {
          episodeId: targetEpisodeId,
          items: [],
          totalDurationSeconds: 0,
          compose: {},
        },
      });
    }
    connect({
      source: videoNode.id,
      sourceHandle: 'asset',
      target: timeline.id,
      targetHandle: 'media',
    });
    const items = timelineItemsOf(timeline);
    const item: CanvasTimelineItem = {
      durationSeconds: Number(details.durationSeconds ?? 0),
      materialId: details.materialId as number | string,
      order: items.length + 1,
      segmentId: details.segmentId as number | string,
      segmentSeq: details.segmentSeq as number | undefined,
      sourceStartSeconds: 0,
      subtitleText:
        subtitleText ||
        (typeof details.dialogue === 'string' ? details.dialogue : '') ||
        (typeof details.description === 'string'
          ? details.description
          : ''),
      takeId: details.takeId as number | string,
      videoNodeClientId: videoNode.id,
    };
    const next = [...items, item];
    updateNodeData(timeline.id, {
      details: {
        ...videoDetails(timeline),
        items: next,
        totalDurationSeconds: timelineTotal(next),
      },
    });
    markDirty();
    return {
      subtitleMissing: !item.subtitleText,
      timelineNodeId: timeline.id,
    };
  }

  interface AutoTimelineResult {
    added: number;
    reason?: string;
    skipped: number;
    timelineNodeId?: string;
  }

  /**
   * 自动剪辑：把视频节点加入各自分集的剪辑条；同一分集内按 segmentSeq
   * 还原分镜叙事顺序（无段序或同段多 take 时保持选择顺序）；已存在的跳过；
   * 同一 segmentId+takeId 的重复节点只保留一次（不同 take 仍可并存）。
   */
  async function autoBuildTimelineFromVideoNodes(
    videoNodeIds: string[],
  ): Promise<AutoTimelineResult> {
    const videos = videoNodeIds.filter((id) =>
      nodes.value.some(
        (node) => node.id === id && node.data.kind === 'video',
      ),
    );
    if (!videos.length) {
      return {
        added: 0,
        reason: '请先选中视频节点',
        skipped: 0,
      };
    }
    // 分集之间保持首次选择顺序；分集内部按分镜段序重排，保证自动成条符合叙事顺序。
    const groups = new Map<string, Array<{ index: number; id: string; seq: number }>>();
    videos.forEach((id, index) => {
      const node = nodes.value.find((item) => item.id === id);
      const details = node ? videoDetails(node) : {};
      const key = String(details.episodeId ?? episodeId.value ?? '');
      const seqValue = Number(details.segmentSeq);
      const seq = Number.isFinite(seqValue)
        ? seqValue
        : Number.POSITIVE_INFINITY;
      const group = groups.get(key) ?? [];
      group.push({ id, index, seq });
      groups.set(key, group);
    });
    const orderedVideos = [...groups.values()].flatMap((group) =>
      [...group]
        .sort((a, b) => (a.seq === b.seq ? a.index - b.index : a.seq - b.seq))
        .map((item) => item.id),
    );
    let added = 0;
    let skipped = 0;
    let timelineNodeId: string | undefined;
    const seenTakeKeys = new Set<string>();
    for (const videoNodeId of orderedVideos) {
      const videoNode = nodes.value.find((node) => node.id === videoNodeId);
      if (!videoNode || videoNode.data.kind !== 'video') {
        skipped += 1;
        continue;
      }
      const details = videoDetails(videoNode);
      const sourceKey =
        details.segmentId !== undefined &&
        details.segmentId !== null &&
        details.takeId !== undefined &&
        details.takeId !== null
          ? `${String(details.segmentId)}::${String(details.takeId)}`
          : undefined;
      if (sourceKey && seenTakeKeys.has(sourceKey)) {
        skipped += 1;
        continue;
      }
      const rawEpisode = details.episodeId ?? episodeId.value;
      const targetEpisode =
        typeof rawEpisode === 'string' || typeof rawEpisode === 'number'
          ? rawEpisode
          : undefined;
      const existingTimeline = findTimelineNode(targetEpisode);
      if (existingTimeline) {
        timelineNodeId = existingTimeline.id;
        const items = timelineItemsOf(existingTimeline);
        if (
          items.some((item) => {
            if (String(item.videoNodeClientId) === String(videoNodeId)) {
              return true;
            }
            return (
              sourceKey !== undefined &&
              String(item.segmentId ?? '') === String(details.segmentId) &&
              String(item.takeId ?? '') === String(details.takeId)
            );
          })
        ) {
          if (sourceKey) {
            seenTakeKeys.add(sourceKey);
          }
          skipped += 1;
          continue;
        }
      }
      const result = await addVideoToTimeline(videoNodeId);
      if (result?.timelineNodeId) {
        timelineNodeId = result.timelineNodeId;
        added += 1;
        if (sourceKey) {
          seenTakeKeys.add(sourceKey);
        }
      } else {
        skipped += 1;
      }
    }
    return { added, skipped, timelineNodeId };
  }

  function moveTimelineItem(nodeId: string, index: number, delta: number) {
    const node = nodes.value.find((item) => item.id === nodeId);
    if (!node) {
      return;
    }
    const items = [...timelineItemsOf(node)];
    const target = index + delta;
    if (target < 0 || target >= items.length) {
      return;
    }
    [items[index], items[target]] = [items[target]!, items[index]!];
    updateNodeData(node.id, {
      details: {
        ...videoDetails(node),
        items: renumberTimeline(items),
        totalDurationSeconds: timelineTotal(items),
      },
    });
  }

  function sortTimelineByNarrative(nodeId: string) {
    const node = nodes.value.find((item) => item.id === nodeId);
    if (!node) {
      return;
    }
    const items = sortTimelineClipsByNarrative(timelineItemsOf(node));
    updateNodeData(node.id, {
      details: {
        ...videoDetails(node),
        items,
        totalDurationSeconds: timelineTotal(items),
      },
    });
  }

  function moveTimelineItemTo(
    nodeId: string,
    fromIndex: number,
    toIndex: number,
  ) {
    const node = nodes.value.find((item) => item.id === nodeId);
    if (!node) {
      return false;
    }
    const items = moveTimelineClip(timelineItemsOf(node), fromIndex, toIndex);
    if (!items) {
      return false;
    }
    updateNodeData(node.id, {
      details: {
        ...videoDetails(node),
        items,
        totalDurationSeconds: timelineTotal(items),
      },
    });
    return true;
  }

  function removeTimelineItemsByOrders(nodeId: string, orders: number[]) {
    const node = nodes.value.find((item) => item.id === nodeId);
    if (!node) {
      return false;
    }
    const items = removeTimelineClipsByOrders(timelineItemsOf(node), orders);
    if (!items) {
      return false;
    }
    updateNodeData(node.id, {
      details: {
        ...videoDetails(node),
        items,
        totalDurationSeconds: timelineTotal(items),
      },
    });
    return true;
  }

  function removeTimelineItem(nodeId: string, index: number) {
    const node = nodes.value.find((item) => item.id === nodeId);
    if (!node) {
      return;
    }
    const items = timelineItemsOf(node).filter((_, i) => i !== index);
    updateNodeData(node.id, {
      details: {
        ...videoDetails(node),
        items: renumberTimeline(items),
        totalDurationSeconds: timelineTotal(items),
      },
    });
  }

  function timelineSourceDuration(item: CanvasTimelineItem) {
    const video = nodes.value.find(
      (node) => node.id === item.videoNodeClientId,
    );
    const raw = Number(video?.data.details?.durationSeconds ?? 0);
    if (Number.isFinite(raw) && raw > 0) {
      return raw;
    }
    return timelineClipRange(item)?.end ?? 0;
  }

  function updateTimelineItems(
    node: CanvasFlowNode,
    items: CanvasTimelineItem[],
  ) {
    const next = renumberTimelineClips(items);
    updateNodeData(node.id, {
      details: {
        ...videoDetails(node),
        items: next,
        totalDurationSeconds: timelineTotal(next),
      },
    });
    return next;
  }

  function setTimelineItemRange(
    nodeId: string,
    index: number,
    range: { durationSeconds: number; sourceStartSeconds: number },
  ) {
    const node = nodes.value.find((item) => item.id === nodeId);
    const items = node ? timelineItemsOf(node) : [];
    const item = items[index];
    if (!node || !item) {
      return false;
    }
    const start = Number(range.sourceStartSeconds);
    const duration = Number(range.durationSeconds);
    if (
      !Number.isInteger(start) ||
      start < 0 ||
      !Number.isInteger(duration) ||
      duration <= 0
    ) {
      return false;
    }
    const sourceDuration = timelineSourceDuration(item);
    if (sourceDuration > 0 && start + duration > sourceDuration) {
      return false;
    }
    const next = items.map((entry, current) =>
      current === index
        ? {
            ...entry,
            durationSeconds: duration,
            sourceStartSeconds: start,
          }
        : entry,
    );
    updateTimelineItems(node, next);
    return true;
  }

  function splitTimelineItemAt(
    nodeId: string,
    index: number,
    offsetSeconds: number,
  ) {
    const node = nodes.value.find((item) => item.id === nodeId);
    const items = node ? timelineItemsOf(node) : [];
    const item = items[index];
    if (!node || !item) {
      return false;
    }
    const parts = splitTimelineClip(item, Number(offsetSeconds));
    if (!parts) {
      return false;
    }
    const next = [
      ...items.slice(0, index),
      ...parts,
      ...items.slice(index + 1),
    ];
    updateTimelineItems(node, next);
    return true;
  }

  function duplicateTimelineItemAt(nodeId: string, index: number) {
    const node = nodes.value.find((item) => item.id === nodeId);
    const items = node ? timelineItemsOf(node) : [];
    const item = items[index];
    if (!node || !item) {
      return false;
    }
    const next = [...items];
    next.splice(index + 1, 0, duplicateTimelineClip(item));
    updateTimelineItems(node, next);
    return true;
  }

  function mergeTimelineItemWithNext(nodeId: string, index: number) {
    const node = nodes.value.find((item) => item.id === nodeId);
    const items = node ? timelineItemsOf(node) : [];
    const first = items[index];
    const second = items[index + 1];
    if (!node || !first || !second) {
      return false;
    }
    const merged = mergeTimelineClips(first, second);
    if (!merged) {
      return false;
    }
    const next = [...items];
    next.splice(index, 2, merged);
    updateTimelineItems(node, next);
    return true;
  }

  function setTimelineCompose(
    nodeId: string,
    compose: Record<string, unknown>,
  ) {
    const node = nodes.value.find((item) => item.id === nodeId);
    if (!node) {
      return;
    }
    updateNodeData(node.id, {
      details: { ...videoDetails(node), compose },
    });
  }

  function requestSplit(clientId: string) {
    splitTargetNodeId.value = clientId;
  }

  function clearSplitRequest() {
    splitTargetNodeId.value = undefined;
  }

  function requestShotAction(
    type: CanvasShotActionType,
    nodeId: string,
    shotId: number | string,
  ) {
    shotActionRequest.value = { nodeId, shotId: String(shotId), type };
  }

  function clearShotAction() {
    shotActionRequest.value = undefined;
  }

  function requestNodeInfo(nodeId: string) {
    nodeInfoRequestId.value = nodeId;
  }

  function clearNodeInfoRequest() {
    nodeInfoRequestId.value = undefined;
  }

  function requestNodeInfoClose() {
    nodeInfoCloseToken.value += 1;
  }

  function requestVideoAction(nodeId: string, type: CanvasVideoActionType) {
    videoActionRequest.value = { nodeId, type };
  }

  function clearVideoAction() {
    videoActionRequest.value = undefined;
  }

  function requestVideoFrameAction(nodeId: string) {
    videoFrameRequestNodeId.value = nodeId;
  }

  function clearVideoFrameAction() {
    videoFrameRequestNodeId.value = undefined;
  }

  function requestImageCropAction(nodeId: string) {
    imageCropRequestNodeId.value = nodeId;
  }

  function clearImageCropAction() {
    imageCropRequestNodeId.value = undefined;
  }

  function requestImageAnnotateAction(nodeId: string) {
    imageAnnotateRequestNodeId.value = nodeId;
  }

  function clearImageAnnotateAction() {
    imageAnnotateRequestNodeId.value = undefined;
  }

  function requestImageGenerateAction(nodeId: string) {
    imageGenerateRequestNodeId.value = nodeId;
  }

  function clearImageGenerateAction() {
    imageGenerateRequestNodeId.value = undefined;
  }

  function requestMaterialPushAction(nodeId: string) {
    materialPushRequestNodeId.value = nodeId;
  }

  function clearMaterialPushAction() {
    materialPushRequestNodeId.value = undefined;
  }

  function requestTimelineAction(
    nodeId: string,
    action: CanvasTimelineActionType,
  ) {
    timelineActionRequest.value = { action, nodeId };
  }

  function clearTimelineAction() {
    timelineActionRequest.value = undefined;
  }

  /**
   * 分组引用：按成员输出端口与目标输入端口的兼容规则批量建边；
   * 每个成员最多建一条，返回新建与已存在的数量，由调用方提示。
   */
  function referenceGroupToNode(groupClientId: string, targetNodeId: string) {
    const target = nodes.value.find((node) => node.id === targetNodeId);
    const targetBlueprint = target ? blueprintOf(target.data.kind) : undefined;
    if (!target || !targetBlueprint) {
      return { created: 0, existing: 0 };
    }
    let created = 0;
    let existing = 0;
    for (const member of memberNodes(groupClientId)) {
      if (member.id === targetNodeId) {
        continue;
      }
      const memberBlueprint = blueprintOf(member.data.kind);
      if (!memberBlueprint) {
        continue;
      }
      for (const input of targetBlueprint.inputs) {
        const output = memberBlueprint.outputs.find((port) =>
          input.accepts?.includes(port.valueType),
        );
        if (!output) {
          continue;
        }
        if (hasEdge(member.id, targetNodeId, output.id, input.id)) {
          existing += 1;
          break;
        }
        if (addConnection(member.id, targetNodeId, output.id, input.id)) {
          created += 1;
          break;
        }
      }
    }
    return { created, existing };
  }

  function layoutBlock(block: CanvasFlowNode[], startY: number) {
    const columns = Math.max(1, Math.ceil(Math.sqrt(block.length)));
    let y = startY;
    for (let index = 0; index < block.length; index += columns) {
      const row = block.slice(index, index + columns);
      let x = ORIGIN_X;
      let rowHeight = 0;
      for (const node of row) {
        node.position = { x, y };
        x += node.data.width + NODE_GAP_X;
        rowHeight = Math.max(rowHeight, node.data.height);
      }
      y += rowHeight + NODE_GAP_Y;
    }
    return y;
  }

  /** 自动整理按分组整块排版：组内节点连续放置，分组框保持包住成员 */
  function autoArrange() {
    const groupIds = new Set(groups.value.map((group) => group.clientId));
    const pinnedIds = new Set(
      nodes.value.filter((node) => isPinnedNode(node)).map((node) => node.id),
    );
    const rootGroups = groups.value
      .filter(
        (group) =>
          !group.parentGroupClientId || !groupIds.has(group.parentGroupClientId),
      )
      .sort((a, b) => (a.sort ?? 0) - (b.sort ?? 0));
    const placed = new Set<string>();
    const blocks: CanvasFlowNode[][] = [];
    for (const group of rootGroups) {
      const members = memberNodes(group.clientId).filter(
        (node) => !placed.has(node.id) && !pinnedIds.has(node.id),
      );
      if (!members.length) {
        continue;
      }
      members.forEach((node) => placed.add(node.id));
      blocks.push(members);
    }
    const rest = nodes.value.filter(
      (node) => !placed.has(node.id) && !pinnedIds.has(node.id),
    );
    if (rest.length) {
      blocks.push(rest);
    }
    let cursorY = ORIGIN_Y;
    for (const block of blocks) {
      block.sort((a, b) => {
        const rank =
          (KIND_RANK[a.data.kind] ?? 50) - (KIND_RANK[b.data.kind] ?? 50);
        if (rank !== 0) {
          return rank;
        }
        return a.position.y - b.position.y || a.position.x - b.position.x;
      });
      cursorY = layoutBlock(block, cursorY) + BLOCK_GAP_Y;
    }
    markDirty();
  }

  function setViewport(next: { x: number; y: number; zoom: number }) {
    const current = viewport.value;
    if (
      current.x === next.x &&
      current.y === next.y &&
      current.zoom === next.zoom
    ) {
      return;
    }
    viewport.value = next;
    markDirty();
  }

  function setSelection(selection: string[]) {
    selectedNodeIds.value = selection;
  }

  return {
    addGroupFromSelection,
    addNode,
    addVideoToTimeline,
    applyGraph,
    applyStyleOverrideToNodes,
    applyTemplate,
    autoBuildTimelineFromVideoNodes,
    autoArrange,
    beginGroupReference,
    blueprintOf,
    blueprints,
    buildPayload,
    cancelGroupReference,
    bindVideoTake,
    boxSelectMode,
    canRedo,
    canUndo,
    canvas,
    clearSplitRequest,
    conflict,
    connect,
    copySelection,
    createVideoFromSegment,
    dirty,
    duplicateSelection,
    ensureVideoEdge,
    edgeCount,
    edges,
    episodeId,
    error,
    flushSave,
    groupBounds,
    groupChainIds,
    groupCount,
    groupReferenceSource,
    groupReferenceTitle,
    groups,
    hasCanvas,
    hasClipboard,
    hideEdges,
    initialized,
    isValidConnection,
    lastSavedAt,
    loadBlueprints,
    loadGraph,
    loading,
    memberNodes,
    nodeCount,
    nodes,
    pasteClipboard,
    referenceGroupToNode,
    redo,
    removeEdge,
    moveTimelineItem,
    sortTimelineByNarrative,
    moveTimelineItemTo,
    removeTimelineItemsByOrders,
    removeGroup,
    removeNode,
    removeNodes,
    removeTimelineItem,
    duplicateTimelineItemAt,
    mergeTimelineItemWithNext,
    renameGroup,
    requestSplit,
    resetGraph,
    saveNow,
    saving,
    selectedNodeIds,
    setEpisodeId,
    setShotSceneInfo,
    setTimelineCompose,
    setTimelineItemRange,
    splitTimelineItemAt,
    shotActionRequest,
    shotSceneInfo,
    requestShotAction,
    clearShotAction,
    nodeInfoRequestId,
    nodeInfoCloseToken,
    requestNodeInfo,
    clearNodeInfoRequest,
    requestNodeInfoClose,
    videoActionRequest,
    requestVideoAction,
    clearVideoAction,
    videoFrameRequestNodeId,
    requestVideoFrameAction,
    clearVideoFrameAction,
    imageCropRequestNodeId,
    requestImageCropAction,
    clearImageCropAction,
    imageAnnotateRequestNodeId,
    requestImageAnnotateAction,
    clearImageAnnotateAction,
    imageGenerateRequestNodeId,
    requestImageGenerateAction,
    clearImageGenerateAction,
    materialPushRequestNodeId,
    requestMaterialPushAction,
    clearMaterialPushAction,
    workspaceFocusRequest,
    outlineFocusGroupId,
    requestWorkspaceFocus,
    clearWorkspaceFocusRequest,
    requestOutlineFocus,
    clearOutlineFocus,
    toggleGroupCollapsed,
    togglePin,
    timelineActionRequest,
    requestTimelineAction,
    clearTimelineAction,
    toggleBoxSelectMode,
    setSelection,
    setViewport,
    splitTargetNodeId,
    snapToGrid,
    touch,
    updateNodeData,
    undo,
    viewport,
  };
});
