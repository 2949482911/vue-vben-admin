import type { AutoGroupRule } from '#/views/marketing/creation/components/form_layout/schema';

import { prepareGroupedSchema } from '#/views/marketing/creation/components/form_layout/schema';

/** 定向包媒体表单的业务分组规则 */
const AUDIENCE_GROUP_RULES: AutoGroupRule[] = [
  {
    title: '地理定向',
    pattern:
      /地理|地域|省市区|省市|城市|区县|商圈|地点|位置|常驻|停留|region|district|city|location|geo/,
  },
  {
    title: '用户属性',
    pattern: /性别|年龄|学历|婚恋|gender|education|marital|sex/,
  },
  {
    title: '抖音与微信',
    pattern: /抖音|达人|粉丝|微信|企业微信|aweme|wechat|corp|游戏|game/,
  },
  {
    title: '人群与兴趣',
    pattern:
      /人群|排除|已转化|行为|兴趣|retarget|interest|action|conversion|exclude/,
  },
  {
    title: '设备与网络',
    pattern:
      /设备|机型|操作系统|网络|运营商|品牌|价格|版本|终端|os|device|carrier|network|phone|launch_price|android|ios|harmony/,
  },
  {
    title: '过滤与高级',
    pattern: /过滤|智能|自动|扩展|rta|流量包|定向逻辑|package|flow|auto|smart/,
  },
  {
    title: '基础信息',
    pattern:
      /平台|广告主|名称|投放|应用|营销|类型|目标|landing|app|marketing|delivery|product|安装/,
  },
];

/**
 * 定向包表单：能做成按钮组的单选枚举，统一转 RadioGroup 按钮组。
 * - 仅处理静态 options 且 2-4 项；
 * - 多选 mode、自定义 onChange 的字段保持原样，避免影响联动。
 */
function toSegmentedField(field: Record<string, any>) {
  if (
    field?.component !== 'Select' ||
    typeof field.componentProps !== 'object'
  ) {
    return field;
  }
  const {
    allowClear: _allowClear,
    filterOption: _filterOption,
    mode,
    options,
    placeholder: _placeholder,
    showSearch: _showSearch,
    ...rest
  } = field.componentProps;
  if (
    mode ||
    typeof field.componentProps.onChange === 'function' ||
    !Array.isArray(options) ||
    options.length < 2 ||
    options.length > 4
  ) {
    return field;
  }
  return {
    ...field,
    component: 'RadioGroup',
    componentProps: {
      ...rest,
      buttonStyle: 'solid',
      optionType: 'button',
      options,
    },
  };
}

/** 定向包媒体表单统一入口：转按钮组 + 自动分组 */
export function prepareAudienceSchema(
  fields: any[],
  fallbackTitle = '基础信息',
) {
  return prepareGroupedSchema(
    fields.map((field) => toSegmentedField(field)),
    fallbackTitle,
    AUDIENCE_GROUP_RULES,
  );
}
