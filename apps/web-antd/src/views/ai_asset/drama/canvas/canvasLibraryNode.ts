import type { CanvasFlowNodeData } from './store';

import type { MaterialItem, MaterialType } from '#/api/models/ai_asset';

export type CanvasEntityType = 'character' | 'element' | 'scene';

export interface CanvasLibraryEntity {
  hasImage: boolean;
  id: number | string;
  name: string;
  refUrl: string;
  type: CanvasEntityType;
  typeLabel: string;
}

export interface CanvasLibraryMaterialNode {
  body?: string;
  kind: Extract<MaterialType, 'audio' | 'image' | 'text' | 'video'>;
  label: string;
  patch: Partial<CanvasFlowNodeData>;
}

export interface CanvasLibraryEntityNode {
  kind: 'character' | 'entity';
  label: string;
  patch: Partial<CanvasFlowNodeData>;
}

export function mediaKindOfFile(file: { name: string; type?: string }):
  | 'audio'
  | 'image'
  | 'video'
  | undefined {
  const type = file.type ?? '';
  if (type.startsWith('image/')) {
    return 'image';
  }
  if (type.startsWith('video/')) {
    return 'video';
  }
  if (type.startsWith('audio/')) {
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

export function formatFileSize(bytes: number) {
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

/**
 * 素材从画布素材库直接落到画布时的节点数据。
 * 绑定到已有媒体节点的逻辑在 CanvasWorkspace 内，不在这里覆盖。
 */
export function materialToCanvasNode(
  material: MaterialItem,
): CanvasLibraryMaterialNode | undefined {
  const kind = material.materialType;
  if (!kind || !['audio', 'image', 'text', 'video'].includes(kind)) {
    return undefined;
  }
  const label = material.name || `素材 #${material.id}`;
  if (kind === 'text') {
    const body = material.prompt || material.remark || material.name || '';
    return {
      body,
      kind,
      label,
      patch: {
        assetId: String(material.id),
        body,
        details: {
          materialId: material.id,
          materialName: material.name ?? '',
          materialType: 'text',
          sourceType: 'library',
        },
        referenceIds: [material.id],
      },
    };
  }
  const url = material.storageUrl || '';
  if (!url) {
    return undefined;
  }
  return {
    kind,
    label,
    patch: {
      assetId: String(material.id),
      details: {
        materialId: material.id,
        materialName: material.name ?? '',
        materialType: kind,
        materialUrl: url,
        sourceType: 'library',
        thumbnailUrl:
          material.thumbnailUrl || (kind === 'image' ? url : ''),
        url,
      },
      referenceIds: [material.id],
    },
  };
}

/** 主体库实体直接落到画布时的节点类型与 details。 */
export function entityToCanvasNode(
  entity: CanvasLibraryEntity,
): CanvasLibraryEntityNode {
  return {
    kind: entity.type === 'character' ? 'character' : 'entity',
    label: entity.name || '实体',
    patch: {
      details: {
        entityId: entity.id,
        entityName: entity.name,
        entityType: entity.type,
        hasImage: entity.hasImage,
        refUrl: entity.refUrl,
      },
    },
  };
}
