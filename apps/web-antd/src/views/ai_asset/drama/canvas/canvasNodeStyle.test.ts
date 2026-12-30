import type { CanvasNodeStyleOverride } from './canvasNodeStyle';

import type { ProjectVisualStyleView } from '#/api/models/ai_asset_project';

import { describe, expect, it } from 'vitest';

import {
  CUSTOM_NODE_STYLE,
  effectiveNodeStyle,
  effectiveNodeStyleLabel,
  INHERIT_NODE_STYLE,
  nodeStyleOptions,
  nodeStyleOverride,
  nodeStyleOverrideForCustom,
  nodeStyleOverrideForPreset,
} from './canvasNodeStyle';

const view = {
  current: null,
  effectivePrompt: '3D 国创',
  effectiveStyle: {
    code: 'cg-3d',
    label: '3D国创',
    negativePrompt: '避免真人',
    prompt: '3D国创动画风格',
  },
  presets: [
    {
      code: 'cg-3d',
      label: '3D国创',
      prompt: '3D国创动画风格',
    },
    {
      code: 'live-action',
      label: '真人风格',
      prompt: '真人实拍',
    },
  ],
} as ProjectVisualStyleView;

describe('node level style inheritance', () => {
  it('reads valid node override and falls back to project effective style', () => {
    const override: CanvasNodeStyleOverride = {
      code: 'live-action',
      label: '真人风格',
      mode: 'preset',
      prompt: '真人实拍',
    };
    expect(nodeStyleOverride({ details: { styleOverride: override } })).toEqual(
      override,
    );
    expect(nodeStyleOverride({ details: {} })).toBeUndefined();
    expect(effectiveNodeStyleLabel(override, view)).toBe('真人风格');
    expect(effectiveNodeStyleLabel(undefined, view)).toBe('3D国创');
  });

  it('builds preset options and maps selected preset to override payload', () => {
    const options = nodeStyleOptions(view);
    expect(options[0]?.value).toBe(INHERIT_NODE_STYLE);
    expect(options.map((item) => item.value)).toEqual([
      INHERIT_NODE_STYLE,
      'cg-3d',
      'live-action',
      CUSTOM_NODE_STYLE,
    ]);
    expect(nodeStyleOverrideForPreset(view, 'live-action')).toEqual({
      code: 'live-action',
      label: '真人风格',
      mode: 'preset',
      negativePrompt: undefined,
      prompt: '真人实拍',
    });
    expect(nodeStyleOverrideForPreset(view, INHERIT_NODE_STYLE)).toBeUndefined();
    expect(nodeStyleOverrideForPreset(view, 'missing')).toBeUndefined();
    expect(
      nodeStyleOverrideForCustom('  自定义画风  ', ' 避免写实 '),
    ).toEqual({
      label: '自定义节点风格',
      mode: 'custom',
      negativePrompt: '避免写实',
      prompt: '自定义画风',
    });
    expect(nodeStyleOverrideForCustom('   ', 'x')).toBeUndefined();
    const projectStyle = effectiveNodeStyle(undefined, view);
    expect(projectStyle).toMatchObject({
      label: '3D国创',
      prompt: '3D国创动画风格',
      source: 'project',
    });
    expect(
      effectiveNodeStyle(
        {
          label: '自定义节点风格',
          mode: 'custom',
          negativePrompt: '避免写实',
          prompt: '节点画风',
        },
        view,
      ),
    ).toMatchObject({
      negativePrompt: '避免写实',
      prompt: '节点画风',
      source: 'node',
    });
  });
});
