import type { CanvasFlowNodeData } from './store';

export interface NodeInspectorRow {
  label: string;
  value: string;
}

export interface NodeInspectorSection {
  rows: NodeInspectorRow[];
  title: string;
}

type Details = null | Record<string, unknown> | undefined;

const KIND_LABELS: Record<string, string> = {
  audio: '音频',
  character: '角色',
  codeVideo: 'AI 动画台',
  director3d: 'AI 导演台',
  entity: '实体',
  image: '图片',
  prompt: '提示词',
  scene3d: '3D 场景',
  shot: '分镜',
  storyboard: '剧本/故事板',
  subcanvas: '子画布',
  text: '文本',
  timeline: '剪辑条',
  video: '视频',
  workflow: '工作流',
};

function text(value: unknown) {
  if (typeof value === 'string') {
    return value.trim();
  }
  if (typeof value === 'number' && Number.isFinite(value)) {
    return String(value);
  }
  return '';
}

function display(value: string) {
  return value || '—';
}

function direction(details: Details) {
  const value = details?.direction;
  return value && typeof value === 'object'
    ? (value as Record<string, unknown>)
    : {};
}

function characters(details: Details) {
  const value = details?.characters;
  if (!Array.isArray(value)) {
    return '';
  }
  return value
    .filter((item): item is string => typeof item === 'string')
    .join('、');
}

function duration(details: Details) {
  const value = details?.durationSeconds;
  return typeof value === 'number' && Number.isFinite(value)
    ? `${value}s`
    : '';
}

/** 分镜检查器：概览 / 剧本 / 画面描述 / 镜头动态 / 资产 / 原文。 */
export function buildShotInspectorSections(
  details: Details,
  body?: null | string,
): NodeInspectorSection[] {
  const d = details ?? {};
  const dir = direction(d);
  const cast = characters(d);
  const sceneName = text(d.sceneName);
  return [
    {
      rows: [
        { label: '分镜 ID', value: display(text(d.shotId)) },
        { label: '时长', value: display(duration(d)) },
        { label: '场景', value: display(sceneName) },
      ],
      title: '概览',
    },
    {
      rows: [
        { label: '台词', value: display(text(d.dialogue)) },
        { label: '角色', value: display(cast) },
      ],
      title: '剧本',
    },
    {
      rows: [
        { label: '画面描述', value: display(text(d.description)) },
        { label: '图像提示词', value: display(text(d.imagePrompt)) },
      ],
      title: '画面描述',
    },
    {
      rows: [
        { label: '机位', value: display(text(d.camera)) },
        { label: '景别', value: display(text(d.shotType)) },
        { label: '运镜', value: display(text(dir.lens)) },
        { label: '构图', value: display(text(dir.composition)) },
        { label: '光线', value: display(text(dir.lighting)) },
        { label: '氛围', value: display(text(dir.mood)) },
        { label: '动作/站位', value: display(text(dir.blocking)) },
        { label: '连续性', value: display(text(dir.continuity)) },
      ],
      title: '镜头动态',
    },
    {
      rows: [
        { label: '场景', value: display(sceneName) },
        { label: '角色', value: display(cast) },
        { label: '素材', value: display(text(d.materialName)) },
      ],
      title: '资产',
    },
    {
      rows: [
        {
          label: '节点文本',
          value: display(text(body) || text(d.description)),
        },
        { label: '视频提示词', value: display(text(d.videoPrompt)) },
      ],
      title: '原文',
    },
  ];
}

/** 其他节点检查器：概览 / 内容 / 关联。 */
export function buildGenericInspectorSections(
  data: Partial<CanvasFlowNodeData> & { kind: string },
): NodeInspectorSection[] {
  const d = data.details ?? {};
  const kind = data.kind;
  return [
    {
      rows: [
        {
          label: '类型',
          value: display(KIND_LABELS[kind] ?? kind),
        },
        { label: '状态', value: display(text(data.nodeStatus)) },
        { label: '分组', value: display(text(data.groupClientId)) },
      ],
      title: '概览',
    },
    {
      rows: [
        { label: '文本', value: display(text(data.body)) },
        { label: '素材名称', value: display(text(d.materialName)) },
        { label: '实体名称', value: display(text(d.entityName)) },
      ],
      title: '内容',
    },
    {
      rows: [
        { label: '素材 ID', value: display(text(d.materialId)) },
        { label: '素材类型', value: display(text(d.materialType)) },
        { label: '素材地址', value: display(text(d.materialUrl) || text(d.url)) },
        { label: '实体类型', value: display(text(d.entityType)) },
        {
          label: '参考图',
          value: d.hasImage === true ? '有' : d.hasImage === false ? '无' : '—',
        },
      ],
      title: '关联',
    },
  ];
}
