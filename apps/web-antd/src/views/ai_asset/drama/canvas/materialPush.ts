import type { CanvasFlowNodeData } from './store';

/** 画布节点登记过的素材 ID：优先 details.materialId，其次 assetId。 */
export function nodeMaterialId(
  data: Pick<CanvasFlowNodeData, 'assetId' | 'details'>,
): string | undefined {
  const raw = data.details?.materialId ?? data.assetId;
  if (raw === undefined || raw === null || String(raw).trim() === '') {
    return undefined;
  }
  return String(raw);
}

/** 入库前只有草稿(status=1 或未设置)需要先确认定稿。 */
export function shouldConfirmMaterial(material: { status?: number }) {
  return (material.status ?? 1) === 1;
}
