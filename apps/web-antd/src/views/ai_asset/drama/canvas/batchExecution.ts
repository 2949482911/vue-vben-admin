import type { CanvasFlowNode } from './store';

export interface CanvasBatchShotTarget {
  label: string;
  shotId: string;
}

/** 批量执行只接受画布中已选中的分镜节点，且节点必须带真实 shotId。 */
export function selectedShotTargets(
  nodes: CanvasFlowNode[],
  selectedIds: string[],
): CanvasBatchShotTarget[] {
  const selected = new Set(selectedIds);
  return nodes
    .filter((node) => selected.has(node.id) && node.data.kind === 'shot')
    .map((node) => {
      const raw = node.data.details?.shotId;
      return {
        label: node.data.label || '分镜',
        shotId:
          raw === undefined || raw === null || raw === ''
            ? ''
            : String(raw),
      };
    })
    .filter((item) => item.shotId !== '');
}
