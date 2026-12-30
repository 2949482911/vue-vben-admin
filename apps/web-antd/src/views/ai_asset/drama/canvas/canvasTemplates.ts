import type { CanvasFlowEdge, CanvasFlowNode } from './store';

import type { CanvasTemplateRecord } from '#/api/models/ai_asset_canvas_template';

export interface CanvasTemplateEdge {
  label: string;
  referenceType: string;
  sourceIndex: number;
  sourcePort: string;
  style?: Record<string, unknown>;
  targetIndex: number;
  targetPort: string;
}

export interface CanvasTemplateNode {
  assetId?: null | string;
  body?: null | string;
  details?: null | Record<string, unknown>;
  height: number;
  kind: string;
  label: string;
  referenceIds?: Array<number | string>;
  width: number;
  x: number;
  y: number;
}

export interface CanvasTemplate {
  createdAt: string;
  edges: CanvasTemplateEdge[];
  id: string;
  name: string;
  nodeCount: number;
  nodes: CanvasTemplateNode[];
  updatedAt: string;
}

interface TemplateStorage {
  getItem: (key: string) => null | string;
  setItem: (key: string, value: string) => void;
}

export const TEMPLATE_STORAGE_KEY = 'ai_asset.canvas.templates.v1';

function cloneJson<T>(value: T): T {
  return value === undefined
    ? value
    : (JSON.parse(JSON.stringify(value)) as T);
}

function makeId() {
  return `tpl_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

/** 从当前选中节点与内部连线生成模板；坐标归一化到模板左上角。 */
export function buildTemplateFromSelection(
  name: string,
  selectedIds: string[],
  nodes: CanvasFlowNode[],
  edges: CanvasFlowEdge[],
): CanvasTemplate | undefined {
  const selected = new Set(selectedIds);
  const selectedNodes = nodes.filter((node) => selected.has(node.id));
  if (!selectedNodes.length) {
    return undefined;
  }
  const minX = Math.min(...selectedNodes.map((node) => node.position.x));
  const minY = Math.min(...selectedNodes.map((node) => node.position.y));
  const indexById = new Map(
    selectedNodes.map((node, index) => [node.id, index]),
  );
  const templateNodes: CanvasTemplateNode[] = selectedNodes.map((node) => ({
    assetId: node.data.assetId ?? null,
    body: node.data.body ?? '',
    details: cloneJson(node.data.details ?? {}),
    height: node.data.height,
    kind: node.data.kind,
    label: node.data.label,
    referenceIds: [...(node.data.referenceIds ?? [])],
    width: node.data.width,
    x: node.position.x - minX,
    y: node.position.y - minY,
  }));
  const templateEdges: CanvasTemplateEdge[] = [];
  for (const edge of edges) {
    const sourceIndex = indexById.get(edge.source);
    const targetIndex = indexById.get(edge.target);
    if (sourceIndex === undefined || targetIndex === undefined) {
      continue;
    }
    templateEdges.push({
      label: typeof edge.label === 'string' ? edge.label : '引用',
      referenceType:
        typeof edge.data?.referenceType === 'string'
          ? edge.data.referenceType
          : 'uses',
      sourceIndex,
      sourcePort: String(edge.sourceHandle ?? ''),
      style: edge.data?.style
        ? cloneJson(edge.data.style as Record<string, unknown>)
        : undefined,
      targetIndex,
      targetPort: String(edge.targetHandle ?? ''),
    });
  }
  const now = new Date().toISOString();
  return {
    createdAt: now,
    edges: templateEdges,
    id: makeId(),
    name: name.trim() || '未命名模板',
    nodeCount: templateNodes.length,
    nodes: templateNodes,
    updatedAt: now,
  };
}

function isTemplate(value: unknown): value is CanvasTemplate {
  if (!value || typeof value !== 'object') {
    return false;
  }
  const candidate = value as Partial<CanvasTemplate>;
  return (
    typeof candidate.id === 'string' &&
    typeof candidate.name === 'string' &&
    Array.isArray(candidate.nodes) &&
    Array.isArray(candidate.edges)
  );
}

export function loadTemplates(storage?: TemplateStorage): CanvasTemplate[] {
  const target =
    storage ??
    (typeof window === 'undefined' ? undefined : window.localStorage);
  if (!target) {
    return [];
  }
  try {
    const raw = target.getItem(TEMPLATE_STORAGE_KEY);
    if (!raw) {
      return [];
    }
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter(isTemplate) : [];
  } catch {
    return [];
  }
}

export function saveTemplates(
  templates: CanvasTemplate[],
  storage?: TemplateStorage,
) {
  const target =
    storage ??
    (typeof window === 'undefined' ? undefined : window.localStorage);
  if (!target) {
    return;
  }
  target.setItem(TEMPLATE_STORAGE_KEY, JSON.stringify(templates));
}

/** 生成发给服务端的模板快照：只保留 nodes/edges，模板身份由后端分配。 */
export function toServerTemplatePayload(template: CanvasTemplate) {
  return {
    edges: template.edges,
    nodes: template.nodes,
  };
}

function isTemplateNode(value: unknown): value is CanvasTemplateNode {
  if (!value || typeof value !== 'object') {
    return false;
  }
  const node = value as Partial<CanvasTemplateNode>;
  return (
    typeof node.kind === 'string' &&
    typeof node.x === 'number' &&
    typeof node.y === 'number'
  );
}

function isTemplateEdge(value: unknown): value is CanvasTemplateEdge {
  if (!value || typeof value !== 'object') {
    return false;
  }
  const edge = value as Partial<CanvasTemplateEdge>;
  return (
    typeof edge.sourceIndex === 'number' &&
    typeof edge.targetIndex === 'number'
  );
}

/** 把后端模板实体转换成画布可应用的模板；payload 非法或无节点时返回空。 */
export function fromServerTemplate(
  record: CanvasTemplateRecord,
): CanvasTemplate | undefined {
  if (!record || typeof record !== 'object' || record.id === undefined) {
    return undefined;
  }
  if (typeof record.name !== 'string' || record.name.trim() === '') {
    return undefined;
  }
  const nodes = Array.isArray(record.payload?.nodes)
    ? record.payload.nodes.filter(isTemplateNode)
    : [];
  const edges = Array.isArray(record.payload?.edges)
    ? record.payload.edges.filter(isTemplateEdge)
    : [];
  if (!nodes.length) {
    return undefined;
  }
  const created = record.createTime ?? '';
  const updated = record.updateTime ?? created;
  return {
    createdAt: created,
    edges,
    id: String(record.id),
    name: record.name,
    nodeCount: nodes.length,
    nodes,
    updatedAt: updated,
  };
}
