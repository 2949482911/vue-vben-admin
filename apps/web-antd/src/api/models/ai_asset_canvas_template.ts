/**
 * 画布模板服务端契约：payload 保留前端模板快照（节点/连线）。
 * 实体时间字段来自后端实体序列化（createTime/updateTime）。
 */
export interface CanvasTemplateEdgeSnapshot {
  label: string;
  referenceType: string;
  sourceIndex: number;
  sourcePort: string;
  style?: Record<string, unknown>;
  targetIndex: number;
  targetPort: string;
}

export interface CanvasTemplateNodeSnapshot {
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

export interface CanvasTemplateSaveRequest {
  description?: string;
  name: string;
  novelId: number | string;
  payload: {
    edges: CanvasTemplateEdgeSnapshot[];
    nodes: CanvasTemplateNodeSnapshot[];
  };
}

export interface CanvasTemplateRecord {
  createTime?: string;
  description?: null | string;
  edgeCount?: null | number;
  id: number | string;
  name: string;
  nodeCount?: null | number;
  novelId?: number | string;
  payload?: null | {
    edges?: CanvasTemplateEdgeSnapshot[];
    nodes?: CanvasTemplateNodeSnapshot[];
  };
  updateTime?: string;
}
