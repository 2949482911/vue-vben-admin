<script lang="ts" setup name="CanvasFlow">
import type { Connection } from '@vue-flow/core';

import type { CanvasFlowEdge } from './store';

import type { CanvasNodeKind } from '#/api/models/ai_asset_canvas';

import {
  computed,
  markRaw,
  nextTick,
  onBeforeUnmount,
  onMounted,
  ref,
  watch,
} from 'vue';

import { Background } from '@vue-flow/background';
import { useVueFlow, VueFlow } from '@vue-flow/core';
import { MiniMap } from '@vue-flow/minimap';
import { message } from 'ant-design-vue';
import { storeToRefs } from 'pinia';

import { aiAssetApi } from '#/api';

import { useAssetUpload } from '../../useAssetUpload';
import { formatApiError, parseApiError } from '../error';
import CanvasEdge from './CanvasEdge.vue';
import CanvasGroupLayer from './CanvasGroupLayer.vue';
import CanvasNodeFrame from './CanvasNodeFrame.vue';
import { useCanvasGraphStore } from './store';

import '@vue-flow/core/dist/style.css';
import '@vue-flow/core/dist/theme-default.css';
import '@vue-flow/minimap/dist/style.css';

const store = useCanvasGraphStore();
const { edges, nodes } = storeToRefs(store);
const nodeTypes: Record<string, any> = { canvas: markRaw(CanvasNodeFrame) };
const edgeTypes: Record<string, any> = { canvas: markRaw(CanvasEdge) };
const flowEdges = ref<CanvasFlowEdge[]>([]);
let nodesReady = false;
const wrapper = ref<HTMLElement>();
const showMiniMap = ref(false);
const dragActive = ref(false);
const uploading = ref(false);
const { upload } = useAssetUpload('ai-asset/canvas-upload');

interface CanvasContextMenu {
  clientX: number;
  clientY: number;
  kind: 'node' | 'pane';
  nodeId?: string;
  pinned?: boolean;
  x: number;
  y: number;
}

const contextMenu = ref<CanvasContextMenu>();

const {
  addSelectedNodes,
  findNode,
  fitBounds,
  fitView,
  getNodes,
  getSelectedNodes,
  removeSelectedNodes,
  screenToFlowCoordinate,
  setCenter,
  setViewport,
  viewport: flowViewport,
  zoomIn,
  zoomOut,
} = useVueFlow();

const edgeOptions = {
  type: 'canvas',
  labelShowBg: true,
  labelStyle: {
    fill: 'hsl(var(--muted-foreground))',
    fontSize: '11px',
  },
  labelBgStyle: {
    fill: 'hsl(var(--background))',
  },
  labelBgPadding: [4, 2] as [number, number],
  labelBgBorderRadius: 4,
};

const isEmpty = computed(() => nodes.value.length === 0);
const viewportTransform = computed(() => ({ ...flowViewport.value }));

function isDefaultViewport(viewportValue: {
  x: number;
  y: number;
  zoom: number;
}) {
  return (
    Math.abs(Number(viewportValue.x)) < 0.0001 &&
    Math.abs(Number(viewportValue.y)) < 0.0001 &&
    Math.abs(Number(viewportValue.zoom) - 1) < 0.0001
  );
}

function viewportContainsAllNodes(viewportValue: {
  x: number;
  y: number;
  zoom: number;
}) {
  if (!store.nodes.length) {
    return true;
  }
  const rect = wrapper.value?.getBoundingClientRect();
  if (!rect || rect.width <= 0 || rect.height <= 0) {
    return false;
  }
  const zoom = Number(viewportValue.zoom) || 1;
  const visible = {
    x: -viewportValue.x / zoom,
    y: -viewportValue.y / zoom,
    width: rect.width / zoom,
    height: rect.height / zoom,
  };
  const minX = Math.min(...store.nodes.map((node) => node.position.x));
  const minY = Math.min(...store.nodes.map((node) => node.position.y));
  const maxX = Math.max(
    ...store.nodes.map((node) => node.position.x + node.data.width),
  );
  const maxY = Math.max(
    ...store.nodes.map((node) => node.position.y + node.data.height),
  );
  return (
    minX >= visible.x &&
    minY >= visible.y &&
    maxX <= visible.x + visible.width &&
    maxY <= visible.y + visible.height
  );
}

let pendingSavedViewport = { x: 0, y: 0, zoom: 1 };
let viewportRestored = false;
let viewportCheckDone = false;

const MIN_FIT_ZOOM = 0.09;
const MAX_FIT_ZOOM = 3.07;

/** 基于 store 坐标确定性 fit，避免 onlyRenderVisibleElements 隐藏节点导致 fitView 失效 */
async function fitToNodes() {
  const rect = wrapper.value?.getBoundingClientRect();
  if (!rect || rect.width <= 0 || rect.height <= 0) {
    return false;
  }
  const candidates = store.nodes.filter(
    (node) =>
      String(node.data.kind) !== 'group' &&
      Number(node.data.width) > 0 &&
      Number(node.data.height) > 0,
  );
  if (!candidates.length) {
    return false;
  }
  const minX = Math.min(...candidates.map((node) => node.position.x));
  const minY = Math.min(...candidates.map((node) => node.position.y));
  const maxX = Math.max(
    ...candidates.map((node) => node.position.x + node.data.width),
  );
  const maxY = Math.max(
    ...candidates.map((node) => node.position.y + node.data.height),
  );
  const boundsWidth = Math.max(1, maxX - minX);
  const boundsHeight = Math.max(1, maxY - minY);
  const padding = 0.2 * Math.min(rect.width, rect.height);
  const rawZoom = Math.min(
    (rect.width - padding * 2) / boundsWidth,
    (rect.height - padding * 2) / boundsHeight,
  );
  const zoom = Math.min(
    MAX_FIT_ZOOM,
    Math.max(MIN_FIT_ZOOM, Number.isFinite(rawZoom) ? rawZoom : 1),
  );
  const x = (rect.width - boundsWidth * zoom) / 2 - minX * zoom;
  const y = (rect.height - boundsHeight * zoom) / 2 - minY * zoom;
  await setViewport({ x, y, zoom });
  store.setViewport({ x, y, zoom });
  return true;
}

async function autoFitAndSave() {
  const fitted = await fitToNodes();
  if (!fitted) {
    await fitView({ padding: 0.2 });
    store.setViewport({ ...flowViewport.value });
  }
}

/** 默认视口或非全包含就 fit；节点未测量造成 fit 空转时重试 */
async function runViewportCheck(
  saved: { x: number; y: number; zoom: number },
  attempt = 0,
) {
  if (viewportCheckDone || !viewportRestored || !nodesReady) {
    return;
  }
  if (!store.nodes.length) {
    viewportCheckDone = true;
    return;
  }
  const needsFit =
    isDefaultViewport(saved) || !viewportContainsAllNodes(saved);
  if (!needsFit) {
    viewportCheckDone = true;
    return;
  }
  // fitToNodes 只用 store 中的 data.width/height，不依赖 VueFlow dimensions
  await autoFitAndSave();
  const applied = flowViewport.value;
  const appliedDefault = isDefaultViewport(applied);
  const allContained = viewportContainsAllNodes(applied);
  if ((appliedDefault || !allContained) && attempt < 20) {
    setTimeout(() => {
      void runViewportCheck(saved, attempt + 1);
    }, 200);
    return;
  }
  viewportCheckDone = true;
}

function scheduleViewportCheck(delay = 150) {
  setTimeout(() => {
    void runViewportCheck(pendingSavedViewport);
  }, delay);
}

/** 先恢复保存视口；nodesReady 后统一执行 fit 判定 */
async function restoreViewport() {
  await nextTick();
  if (!store.initialized) {
    return;
  }
  pendingSavedViewport = { ...store.viewport };
  await setViewport(pendingSavedViewport);
  viewportRestored = true;
  viewportCheckDone = false;
  if (nodesReady) {
    scheduleViewportCheck();
  } else {
    // 兜底：就绪事件/轮询可能延迟，稍后仍会由 handleNodesReady 触发
    scheduleViewportCheck(300);
    scheduleViewportCheck(800);
  }
}

let fitWhenNodesReady = false;

function syncFlowEdges() {
  flowEdges.value = edges.value.map((edge) => ({ ...edge }));
}

watch(edges, () => {
  if (nodesReady) {
    syncFlowEdges();
  }
});

watch(
  () => nodes.value.length,
  (length) => {
    if (!length) {
      nodesReady = false;
      flowEdges.value = [];
    } else {
      startReadyPolling();
    }
  },
);

let readyTimer: ReturnType<typeof setInterval> | undefined;

function stopReadyPolling() {
  if (readyTimer) {
    clearInterval(readyTimer);
    readyTimer = undefined;
  }
}

function domNodeCount() {
  return wrapper.value?.querySelectorAll('.vue-flow__node').length ?? 0;
}

function nodesLookReady() {
  if (!store.nodes.length) {
    return false;
  }
  const domCount = domNodeCount();
  if (domCount === store.nodes.length) {
    return true;
  }
  const graphCount = getNodes.value.length;
  return graphCount === store.nodes.length && domCount > 0;
}

function maybeFitDefaultViewport() {
  if (!store.nodes.length) {
    return;
  }
  if (
    isDefaultViewport(store.viewport) ||
    isDefaultViewport(flowViewport.value)
  ) {
    void fitToNodes();
  }
}

function handleNodesReady() {
  const firstReady = !nodesReady;
  if (firstReady) {
    nodesReady = true;
    stopReadyPolling();
    syncFlowEdges();
  }
  // 无条件兜底：默认视口/identity 直接 self-fit，不依赖恢复标记
  maybeFitDefaultViewport();
  if (viewportRestored) {
    // 默认视口且 fit 未生效时，允许 nodes-ready 再次触发 fit
    if (
      isDefaultViewport(store.viewport) &&
      isDefaultViewport(flowViewport.value)
    ) {
      viewportCheckDone = false;
    }
    scheduleViewportCheck(firstReady ? 150 : 60);
  } else {
    setTimeout(() => {
      if (viewportRestored) {
        scheduleViewportCheck();
      }
    }, 200);
  }
  if (fitWhenNodesReady) {
    fitWhenNodesReady = false;
    requestAnimationFrame(() => {
      void autoFitAndSave();
    });
  }
}

/** nodes-initialized 可能早于监听/不触发：50ms 轮询最多 2s 兜底 */
function startReadyPolling() {
  if (nodesReady) {
    return;
  }
  stopReadyPolling();
  let attempts = 0;
  readyTimer = setInterval(() => {
    attempts += 1;
    if (nodesLookReady()) {
      handleNodesReady();
      return;
    }
    if (attempts >= 40) {
      stopReadyPolling();
    }
  }, 50);
}

function onNodesInitialized() {
  handleNodesReady();
}

/** sync 新增节点后：等节点测量完成再 fitView；300ms 兜底 */
function fitOnNodesReady() {
  fitWhenNodesReady = true;
  setTimeout(() => {
    if (!fitWhenNodesReady) {
      return;
    }
    fitWhenNodesReady = false;
    if (store.nodes.length) {
      syncFlowEdges();
      void autoFitAndSave();
    }
  }, 300);
}

watch(
  () => store.canvas?.id,
  () => {
    startReadyPolling();
    void restoreViewport();
  },
  { immediate: true },
);

onMounted(() => {
  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('pointerdown', onWindowPointerDown);
  startReadyPolling();
});

function onConnect(connection: Connection) {
  store.connect(connection);
}

function syncSelection() {
  const ids = getSelectedNodes.value.map((node) => node.id);
  store.setSelection(ids);
}

function onSelectionEnd() {
  syncSelection();
}

function onEdgeClick() {
  closeContextMenu();
  store.setSelection([]);
}

function onMoveEnd() {
  store.setViewport({ ...flowViewport.value });
}

function onNodeDragStop() {
  closeContextMenu();
  store.touch();
}

function onPaneClick() {
  closeContextMenu();
  store.setSelection([]);
  store.clearNodeInfoRequest();
  store.requestNodeInfoClose();
  store.cancelGroupReference();
}

function onNodeClick(payload: { node: { id: string } }) {
  closeContextMenu();
  syncSelection();
  if (!store.selectedNodeIds.includes(payload.node.id)) {
    store.setSelection([payload.node.id]);
  }
  const source = store.groupReferenceSource;
  if (!source) {
    store.requestNodeInfo(payload.node.id);
    return;
  }
  const created = store.referenceGroupToNode(source, payload.node.id);
  store.cancelGroupReference();
  if (created.created > 0) {
    message.success(`已引用组内 ${created.created} 个素材`);
  } else if (created.existing > 0) {
    message.info('组内素材已引用到该节点');
  } else {
    message.warning('组内没有与该节点端口兼容的素材');
  }
}

function onGroupReference(groupId: string) {
  store.beginGroupReference(groupId);
}

function closeContextMenu() {
  contextMenu.value = undefined;
}

function isTypingTarget(target: EventTarget | null) {
  const element = target as HTMLElement | null;
  if (!element) {
    return false;
  }
  const tag = element.tagName;
  return (
    tag === 'INPUT' ||
    tag === 'TEXTAREA' ||
    tag === 'SELECT' ||
    element.isContentEditable ||
    Boolean(element.closest('[contenteditable="true"]'))
  );
}

function inCanvasScope() {
  const active = document.activeElement as HTMLElement | null;
  if (!active || active === document.body) {
    return true;
  }
  // 弹层内的快捷键交给弹层处理，避免在裁剪/截帧/历史弹窗里误撤销画布
  if (
    active.closest(
      '.ant-modal, .ant-drawer, .ant-popover, .ant-dropdown, .ant-select-dropdown',
    )
  ) {
    return false;
  }
  // 素材库、主体库、生成历史、Agent 都是画布工作台的一部分；
  // 从侧栏按钮操作后焦点留在侧栏，仍应允许 ⌘/Ctrl+Z 等画布快捷键。
  return Boolean(
    wrapper.value?.contains(active) || active.closest('.canvas-surface'),
  );
}

function setExclusiveSelection(ids: string[]) {
  removeSelectedNodes(getSelectedNodes.value);
  const targets = ids
    .map((id) => findNode(id))
    .filter((node): node is NonNullable<ReturnType<typeof findNode>> =>
      Boolean(node),
    );
  if (targets.length) {
    addSelectedNodes(targets);
  }
  store.setSelection(ids);
}

function deleteNodesFromCanvas(ids: string[]) {
  const idSet = new Set(ids);
  const managedShots = store.nodes.filter(
    (node) =>
      idSet.has(node.id) &&
      node.data.kind === 'shot' &&
      node.data.details?.clientSource === 'episode-sync',
  ).length;
  const removed = store.removeNodes(ids);
  if (!removed) {
    return;
  }
  if (managedShots > 0) {
    message.info(`已从画布移除 ${removed} 个节点；分镜源头未删除`);
  } else {
    message.success(`已移除 ${removed} 个节点`);
  }
  closeContextMenu();
}

function selectAllNodes() {
  const ids = nodes.value.map((node) => node.id);
  if (!ids.length) {
    return;
  }
  setExclusiveSelection(ids);
  closeContextMenu();
  message.success(`已选中 ${ids.length} 个节点`);
}

function onWindowPointerDown(event: PointerEvent) {
  if (!contextMenu.value) {
    return;
  }
  const target = event.target as HTMLElement | null;
  if (target?.closest('.canvas-flow__context')) {
    return;
  }
  closeContextMenu();
}

function onContextMenu(event: MouseEvent) {
  const target = event.target as HTMLElement | null;
  if (
    !target ||
    target.closest('input, textarea, select, [contenteditable="true"]')
  ) {
    return;
  }
  const rect = wrapper.value?.getBoundingClientRect();
  if (!rect) {
    return;
  }
  event.preventDefault();
  const nodeElement = target.closest('.vue-flow__node') as HTMLElement | null;
  const nodeId = nodeElement?.dataset.id;
  const menuWidth = 196;
  const menuHeight = nodeId ? 270 : 120;
  const x = Math.max(
    8,
    Math.min(event.clientX - rect.left, rect.width - menuWidth - 8),
  );
  const y = Math.max(
    8,
    Math.min(event.clientY - rect.top, rect.height - menuHeight - 8),
  );
  if (nodeId) {
    if (!store.selectedNodeIds.includes(nodeId)) {
      setExclusiveSelection([nodeId]);
    }
    const node = store.nodes.find((item) => item.id === nodeId);
    contextMenu.value = {
      clientX: event.clientX,
      clientY: event.clientY,
      kind: 'node',
      nodeId,
      pinned: node?.data.details?.pinned === true,
      x,
      y,
    };
    return;
  }
  contextMenu.value = {
    clientX: event.clientX,
    clientY: event.clientY,
    kind: 'pane',
    x,
    y,
  };
}

function menuCopySelection() {
  const copied = store.copySelection();
  if (copied) {
    message.success(`已复制 ${copied} 个节点`);
  } else {
    message.info('请先选中节点');
  }
  closeContextMenu();
}

function menuPaste() {
  const menu = contextMenu.value;
  const position =
    menu?.kind === 'pane'
      ? screenToFlowCoordinate({ x: menu.clientX, y: menu.clientY })
      : undefined;
  const ids = store.pasteClipboard(position);
  if (ids.length) {
    message.success(`已粘贴 ${ids.length} 个节点`);
  }
  closeContextMenu();
}

function menuDuplicateNode() {
  const nodeId = contextMenu.value?.nodeId;
  if (!nodeId) {
    return;
  }
  const ids = store.duplicateSelection([nodeId]);
  if (ids.length) {
    message.success('已创建副本');
  }
  closeContextMenu();
}

function menuTogglePin() {
  const nodeId = contextMenu.value?.nodeId;
  if (!nodeId) {
    return;
  }
  const pinned = store.togglePin(nodeId);
  message.success(pinned ? '已固定位置，自动整理不会移动它' : '已取消固定');
  closeContextMenu();
}

function menuDeleteNode() {
  const nodeId = contextMenu.value?.nodeId;
  if (nodeId) {
    deleteNodesFromCanvas([nodeId]);
  }
}

function mediaKindOf(file: File): 'audio' | 'image' | 'video' | undefined {
  if (file.type.startsWith('image/')) {
    return 'image';
  }
  if (file.type.startsWith('video/')) {
    return 'video';
  }
  if (file.type.startsWith('audio/')) {
    return 'audio';
  }
  const name = file.name.toLowerCase();
  if (/\.(avif|bmp|gif|jpe?g|png|webp)$/.test(name)) {
    return 'image';
  }
  if (/\.(avi|m4v|mkv|mov|mp4|webm)$/.test(name)) {
    return 'video';
  }
  if (/\.(aac|flac|m4a|mp3|ogg|wav)$/.test(name)) {
    return 'audio';
  }
  return undefined;
}

function formatFileSize(bytes: number) {
  if (!bytes) {
    return '';
  }
  if (bytes < 1024) {
    return `${bytes} B`;
  }
  if (bytes < 1024 * 1024) {
    return `${(bytes / 1024).toFixed(1)} KB`;
  }
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

function dragHasFiles(event: DragEvent) {
  return Array.from(event.dataTransfer?.types ?? []).includes('Files');
}

function onDragOver(event: DragEvent) {
  if (!dragHasFiles(event)) {
    return;
  }
  event.preventDefault();
  if (event.dataTransfer) {
    event.dataTransfer.dropEffect = 'copy';
  }
  dragActive.value = true;
}

function onDragLeave(event: DragEvent) {
  const related = event.relatedTarget as Node | null;
  if (related && wrapper.value?.contains(related)) {
    return;
  }
  dragActive.value = false;
}

async function onDrop(event: DragEvent) {
  if (!dragHasFiles(event)) {
    return;
  }
  event.preventDefault();
  dragActive.value = false;
  const files = Array.from(event.dataTransfer?.files ?? []);
  if (!files.length) {
    return;
  }
  if (uploading.value) {
    message.warning('正在上传，请稍候');
    return;
  }
  uploading.value = true;
  const dropPoint = screenToFlowCoordinate({
    x: event.clientX,
    y: event.clientY,
  });
  let placed = 0;
  let failed = 0;
  try {
    for (const file of files) {
      const kind = mediaKindOf(file);
      if (!kind) {
        failed += 1;
        message.warning(`不支持的文件类型：${file.name}`);
        continue;
      }
      try {
        const url = await upload(file);
        const material = await aiAssetApi.uploadMaterial({
          fileSize: file.size,
          fileSizeStr: formatFileSize(file.size),
          materialType: kind,
          name: file.name,
          storageUrl: url,
          thumbnailUrl: kind === 'image' ? url : undefined,
        });
        const blueprint = store.blueprintOf(kind);
        const column = placed % 3;
        const position = {
          x: dropPoint.x + column * ((blueprint?.width ?? 320) + 24),
          y: dropPoint.y + Math.floor(placed / 3) * ((blueprint?.height ?? 240) + 24),
        };
        const node = store.addNode(kind, position);
        if (!node) {
          failed += 1;
          continue;
        }
        store.updateNodeData(node.id, {
          assetId: String(material.id),
          referenceIds: [material.id],
          details: {
            ...(node.data.details ?? {}),
            fileSize: file.size,
            fileSizeStr: formatFileSize(file.size),
            materialId: material.id,
            materialName: material.name ?? file.name,
            materialType: material.materialType ?? kind,
            materialUrl: material.storageUrl ?? url,
            sourceType: 'upload',
            thumbnailUrl:
              material.thumbnailUrl || (kind === 'image' ? url : ''),
            url,
          },
        });
        placed += 1;
      } catch (error) {
        failed += 1;
        message.error(
          `${file.name} 上传失败：${formatApiError(parseApiError(error))}`,
        );
      }
    }
    if (placed > 0) {
      const saved = await store.flushSave();
      message.success(
        `已上传并加入画布 ${placed} 个素材${failed ? `，${failed} 个失败` : ''}`,
      );
      if (!saved) {
        message.warning('素材已上传，但画布保存未确认，请检查保存状态');
      }
    }
  } finally {
    uploading.value = false;
  }
}

function onKeyDown(event: KeyboardEvent) {
  if (event.key === 'Escape') {
    if (contextMenu.value) {
      closeContextMenu();
      return;
    }
    if (store.groupReferenceSource) {
      store.cancelGroupReference();
    }
    return;
  }
  if (!inCanvasScope() || isTypingTarget(event.target)) {
    return;
  }
  const mod = event.metaKey || event.ctrlKey;
  const key = event.key.toLowerCase();
  if (mod && key === 'z') {
    event.preventDefault();
    const changed = event.shiftKey ? store.redo() : store.undo();
    if (changed) {
      message.success(event.shiftKey ? '已重做' : '已撤销');
    }
    return;
  }
  if (mod && key === 'y') {
    event.preventDefault();
    if (store.redo()) {
      message.success('已重做');
    }
    return;
  }
  if (mod && key === 'c') {
    event.preventDefault();
    const copied = store.copySelection();
    if (copied) {
      message.success(`已复制 ${copied} 个节点`);
    }
    return;
  }
  if (mod && key === 'v') {
    event.preventDefault();
    const ids = store.pasteClipboard();
    if (ids.length) {
      message.success(`已粘贴 ${ids.length} 个节点`);
    }
    return;
  }
  if (mod && key === 'd') {
    event.preventDefault();
    const ids = store.duplicateSelection();
    if (ids.length) {
      message.success(`已创建 ${ids.length} 个副本`);
    }
    return;
  }
  if (mod && key === 'a') {
    event.preventDefault();
    selectAllNodes();
    return;
  }
  if (
    (event.key === 'Delete' || event.key === 'Backspace') &&
    store.selectedNodeIds.length
  ) {
    event.preventDefault();
    deleteNodesFromCanvas(store.selectedNodeIds);
  }
}

async function addNodeAtCenter(kind: CanvasNodeKind) {
  const rect = wrapper.value?.getBoundingClientRect();
  const position = rect
    ? screenToFlowCoordinate({
        x: rect.left + rect.width / 2,
        y: rect.top + rect.height / 2,
      })
    : { x: 120, y: 120 };
  return store.addNode(kind, position);
}

async function fitCanvas() {
  const fitted = await fitToNodes();
  if (!fitted) {
    await fitView({ padding: 0.2 });
  }
}

function focusNode(clientId: string) {
  const node = nodes.value.find((item) => item.id === clientId);
  if (!node) {
    return;
  }
  void setCenter(
    node.position.x + node.data.width / 2,
    node.position.y + node.data.height / 2,
    { duration: 300, zoom: Math.max(flowViewport.value.zoom, 0.65) },
  );
}

function focusGroup(groupClientId: string) {
  const bounds = store.groupBounds(groupClientId);
  if (!bounds) {
    return;
  }
  void fitBounds(bounds, { duration: 300, padding: 0.2 });
}

/** Agent/索引等外部入口选中节点：同步 Vue Flow 选中态并定位 */
function selectNode(clientId: string) {
  const target = findNode(clientId);
  if (!target) {
    return;
  }
  removeSelectedNodes(getSelectedNodes.value);
  addSelectedNodes([target]);
  store.setSelection([clientId]);
  focusNode(clientId);
}

function toggleMiniMap() {
  showMiniMap.value = !showMiniMap.value;
}

onBeforeUnmount(() => {
  stopReadyPolling();
  window.removeEventListener('keydown', onKeyDown);
  window.removeEventListener('pointerdown', onWindowPointerDown);
});

defineExpose({
  addNodeAtCenter,
  fitCanvas,
  fitOnNodesReady,
  focusGroup,
  focusNode,
  selectNode,
  toggleMiniMap,
  zoomIn,
  zoomOut,
});
</script>

<template>
  <div
    ref="wrapper"
    class="canvas-flow"
    :class="{
      'is-dragging': dragActive,
      'is-hide-edges': store.hideEdges,
    }"
    @contextmenu="onContextMenu"
    @dragleave="onDragLeave"
    @dragover="onDragOver"
    @drop="onDrop"
  >
    <VueFlow
      :edges="flowEdges"
      v-model:nodes="nodes"
      :default-edge-options="edgeOptions"
      :delete-key-code="null"
      :edge-types="edgeTypes"
      :is-valid-connection="store.isValidConnection"
      :max-zoom="3.07"
      :min-zoom="0.09"
      :node-types="nodeTypes"
      :only-render-visible-elements="true"
      pan-activation-key-code="Space"
      :pan-on-drag="!store.boxSelectMode"
      :selection-on-drag="store.boxSelectMode"
      :snap-grid="[16, 16]"
      :snap-to-grid="store.snapToGrid"
      @connect="onConnect"
      @edge-click="onEdgeClick"
      @move-end="onMoveEnd"
      @node-click="onNodeClick"
      @node-drag-stop="onNodeDragStop"
      @nodes-initialized="onNodesInitialized"
      @pane-click="onPaneClick"
      @selection-end="onSelectionEnd"
    >
      <Background :gap="20" :size="1.2" pattern-color="hsl(var(--border))" />
      <MiniMap
        v-if="showMiniMap"
        :node-color="() => 'hsl(var(--primary))'"
        :pannable="true"
        :zoomable="true"
      />
    </VueFlow>

    <CanvasGroupLayer
      :viewport="viewportTransform"
      @reference="onGroupReference"
    />

    <div v-if="store.groupReferenceSource" class="canvas-flow__hint">
      <span>
        点击目标节点：把「{{ store.groupReferenceTitle }}」组内兼容素材引用过去
      </span>
      <button type="button" @click="store.cancelGroupReference()">取消</button>
    </div>

    <div v-if="isEmpty" class="canvas-flow__empty">
      <div class="canvas-flow__empty-title">画布是空的</div>
      <div class="canvas-flow__empty-hint">
        从左侧「添加节点」开始，或把图片 / 视频 / 音频拖进画布
      </div>
    </div>

    <div v-if="dragActive" class="canvas-flow__drop">
      <div class="canvas-flow__drop-title">
        {{ uploading ? '正在上传素材…' : '松开鼠标，加入画布' }}
      </div>
      <div class="canvas-flow__drop-hint">
        支持图片、视频、音频；上传后自动创建素材节点并保存
      </div>
    </div>

    <div
      v-if="contextMenu"
      class="canvas-flow__context"
      role="menu"
      :style="{ left: `${contextMenu.x}px`, top: `${contextMenu.y}px` }"
      @contextmenu.prevent
    >
      <template v-if="contextMenu.nodeId">
        <button
          type="button"
          :disabled="!store.selectedNodeIds.length"
          role="menuitem"
          @click="menuCopySelection"
        >
          复制
        </button>
        <button type="button" role="menuitem" @click="menuDuplicateNode">
          创建副本
        </button>
        <button
          type="button"
          :disabled="!store.hasClipboard"
          role="menuitem"
          @click="menuPaste"
        >
          粘贴
        </button>
        <button type="button" role="menuitem" @click="menuTogglePin">
          {{ contextMenu.pinned ? '取消固定' : '固定位置' }}
        </button>
        <div class="canvas-flow__context-divider"></div>
        <button
          class="is-danger"
          type="button"
          role="menuitem"
          @click="menuDeleteNode"
        >
          删除节点
        </button>
      </template>
      <template v-else>
        <button
          type="button"
          :disabled="!store.hasClipboard"
          role="menuitem"
          @click="menuPaste"
        >
          粘贴节点
        </button>
        <button type="button" role="menuitem" @click="selectAllNodes">
          全选节点
        </button>
      </template>
    </div>
  </div>
</template>

<style scoped lang="scss">
.canvas-flow {
  position: relative;
  width: 100%;
  height: 100%;

  :deep(.vue-flow) {
    width: 100%;
    height: 100%;
    background: hsl(var(--background));
  }

  :deep(.vue-flow__edge-path) {
    stroke: hsl(var(--muted-foreground));
    stroke-width: 2;
  }

  :deep(.vue-flow__edge.selected .vue-flow__edge-path) {
    stroke: hsl(var(--primary));
    stroke-width: 3;
  }

  &.is-hide-edges :deep(.vue-flow__edges) {
    opacity: 0;
  }

  &__hint {
    position: absolute;
    top: 12px;
    left: 50%;
    z-index: 7;
    display: flex;
    gap: 10px;
    align-items: center;
    max-width: 80%;
    padding: 6px 10px;
    font-size: 12px;
    color: hsl(var(--foreground));
    background: hsl(var(--card));
    border: 1px solid hsl(var(--primary) / 45%);
    border-radius: 8px;
    box-shadow: 0 8px 24px hsl(var(--foreground) / 10%);
    transform: translateX(-50%);

    button {
      flex: none;
      padding: 0;
      font-size: 12px;
      color: hsl(var(--primary));
      cursor: pointer;
      background: transparent;
      border: 0;
    }
  }

  &__empty {
    position: absolute;
    top: 50%;
    left: 50%;
    z-index: 2;
    text-align: center;
    pointer-events: none;
    transform: translate(-50%, -50%);
  }

  &__empty-title {
    font-size: 15px;
    font-weight: 600;
    color: hsl(var(--foreground));
  }

  &__empty-hint {
    margin-top: 6px;
    font-size: 12px;
    color: hsl(var(--muted-foreground));
  }

  &.is-dragging :deep(.vue-flow) {
    outline: 2px dashed hsl(var(--primary) / 55%);
    outline-offset: -8px;
  }

  &__drop {
    position: absolute;
    inset: 16px;
    z-index: 8;
    display: flex;
    flex-direction: column;
    gap: 8px;
    align-items: center;
    justify-content: center;
    color: hsl(var(--foreground));
    pointer-events: none;
    background: hsl(var(--background) / 85%);
    border: 2px dashed hsl(var(--primary) / 65%);
    border-radius: 14px;
  }

  &__drop-title {
    font-size: 16px;
    font-weight: 600;
  }

  &__drop-hint {
    font-size: 12px;
    color: hsl(var(--muted-foreground));
  }

  &__context {
    position: absolute;
    z-index: 9;
    display: flex;
    flex-direction: column;
    gap: 2px;
    min-width: 180px;
    padding: 6px;
    background: hsl(var(--card));
    border: 1px solid hsl(var(--border));
    border-radius: 10px;
    box-shadow: 0 12px 32px hsl(0 0% 0% / 30%);

    button {
      display: flex;
      align-items: center;
      justify-content: flex-start;
      width: 100%;
      padding: 7px 10px;
      font-size: 12px;
      color: hsl(var(--foreground));
      text-align: left;
      cursor: pointer;
      background: transparent;
      border: 0;
      border-radius: 6px;
    }

    button:hover:not(:disabled) {
      background: hsl(var(--primary) / 12%);
    }

    button:disabled {
      cursor: not-allowed;
      opacity: 0.45;
    }

    button.is-danger {
      color: #ff7875;
    }
  }

  &__context-divider {
    height: 1px;
    margin: 4px 2px;
    background: hsl(var(--border));
  }
}
</style>
