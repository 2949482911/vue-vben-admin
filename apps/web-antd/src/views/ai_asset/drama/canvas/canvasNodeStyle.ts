import type { CanvasFlowNodeData } from './store';

import type { ProjectVisualStyleView } from '#/api/models/ai_asset_project';

export const INHERIT_NODE_STYLE = '__inherit__';
export const CUSTOM_NODE_STYLE = '__custom__';

export interface CanvasNodeStyleOverride {
  code?: string;
  label?: string;
  mode: 'custom' | 'inherit' | 'preset';
  negativePrompt?: string;
  prompt?: string;
}

export interface EffectiveNodeStyle {
  label: string;
  negativePrompt: string;
  prompt: string;
  source: 'node' | 'project';
}

export function nodeStyleOverride(
  data: Pick<CanvasFlowNodeData, 'details'>,
): CanvasNodeStyleOverride | undefined {
  const raw = data.details?.styleOverride;
  if (!raw || typeof raw !== 'object') {
    return undefined;
  }
  const record = raw as Record<string, unknown>;
  if (record.mode !== 'preset' && record.mode !== 'custom') {
    return undefined;
  }
  return record as unknown as CanvasNodeStyleOverride;
}

export function effectiveNodeStyleLabel(
  override: CanvasNodeStyleOverride | undefined,
  view?: null | ProjectVisualStyleView,
) {
  if (override?.label) {
    return override.label;
  }
  if (override?.code) {
    return override.code;
  }
  return (
    view?.effectiveStyle?.label ||
    view?.current?.label ||
    '项目全局风格'
  );
}

export function nodeStyleOptions(view?: null | ProjectVisualStyleView) {
  return [
    {
      label: `跟随全局（${effectiveNodeStyleLabel(undefined, view)}）`,
      value: INHERIT_NODE_STYLE,
    },
    ...(view?.presets ?? []).map((preset) => ({
      label: preset.label,
      value: preset.code,
    })),
    {
      label: '自定义节点风格…',
      value: CUSTOM_NODE_STYLE,
    },
  ];
}

export function nodeStyleOverrideForPreset(
  view: null | ProjectVisualStyleView | undefined,
  code: string,
): CanvasNodeStyleOverride | undefined {
  if (!code || code === INHERIT_NODE_STYLE) {
    return undefined;
  }
  const preset = view?.presets.find((item) => item.code === code);
  if (!preset) {
    return undefined;
  }
  return {
    code: preset.code,
    label: preset.label,
    mode: 'preset',
    negativePrompt: preset.negativePrompt ?? undefined,
    prompt: preset.prompt,
  };
}

export function nodeStyleOverrideForCustom(
  prompt: null | string | undefined,
  negativePrompt?: null | string,
): CanvasNodeStyleOverride | undefined {
  const text = prompt?.trim();
  if (!text) {
    return undefined;
  }
  const negative = negativePrompt?.trim();
  return {
    label: '自定义节点风格',
    mode: 'custom',
    negativePrompt: negative || undefined,
    prompt: text,
  };
}

/** 图片节点 AI 生成等通用入口使用：节点覆盖优先，否则继承项目当前生效画风。 */
export function effectiveNodeStyle(
  override: CanvasNodeStyleOverride | undefined,
  view?: null | ProjectVisualStyleView,
): EffectiveNodeStyle {
  if (override?.prompt?.trim()) {
    return {
      label: override.label || override.code || '节点风格',
      negativePrompt: override.negativePrompt?.trim() ?? '',
      prompt: override.prompt.trim(),
      source: 'node',
    };
  }
  const style = view?.effectiveStyle ?? view?.current;
  return {
    label: style?.label || '项目全局风格',
    negativePrompt: style?.negativePrompt?.trim() ?? '',
    prompt: (style?.prompt || view?.effectivePrompt || '').trim(),
    source: 'project',
  };
}
