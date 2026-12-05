/**
 * 创编分组表单的 schema 辅助
 *
 * 统一约定：
 * - 一组字段用 vben FormGroupSchema 包起来，组内 12 栅格；
 * - 标签宽度由表单 commonConfig 的 labelWidth:'auto' 统一测量；
 * - 枚举选项 <= 4 时直接用按钮组（RadioGroup + button）。
 */
export type FieldSpan = 3 | 4 | 6 | 8 | 12;

const SPAN_CLASS: Record<FieldSpan, string> = {
  // 抽屉宽度受视口影响，2xl 以下保持两列，避免 128px 标签列把 Select/按钮组挤爆
  3: 'col-span-12 md:col-span-6 2xl:col-span-3',
  4: 'col-span-12 md:col-span-6 2xl:col-span-4',
  6: 'col-span-12 md:col-span-6',
  8: 'col-span-12 2xl:col-span-8',
  12: 'col-span-12',
};

/** 去掉旧表单里的固定宽度和基线对齐，宽度交给栅格 */
function cleanFieldClass(classValue?: string) {
  if (!classValue) {
    return '';
  }
  return classValue
    .split(/\s+/)
    .filter(
      (item) =>
        item &&
        item !== 'items-baseline' &&
        !/^(?:min-|max-)?w-\[[^\]]+\]$/.test(item),
    )
    .join(' ');
}

export function withSpan<T extends Record<string, any>>(
  field: T,
  span: FieldSpan = 6,
  wide = false,
): T {
  const formItemClass = cleanFieldClass(field.formItemClass);
  const hasColSpan = /(?:^|\s)(?:[a-z]+:)?col-span-/.test(formItemClass);
  return {
    ...field,
    formItemClass: [
      formItemClass,
      hasColSpan ? '' : SPAN_CLASS[span],
      // 复杂组件（时段选择、创意组件等）不限宽，普通控件统一收窄
      wide ? 'form-item-wide' : '',
    ]
      .filter(Boolean)
      .join(' '),
  };
}

export function defineFormGroup(
  name: string,
  title: string,
  children: any[],
  options: {
    collapsible?: boolean;
    defaultCollapsed?: boolean;
  } = {},
) {
  return {
    type: 'group' as const,
    name,
    title,
    children,
    collapsible: options.collapsible ?? false,
    defaultCollapsed: options.defaultCollapsed ?? false,
    wrapperClass: 'grid-cols-12 p-4',
  };
}

/** 枚举按钮组：适合 2-4 个固定选项 */
export function segmentedField(
  field: Record<string, any> & {
    fieldName: string;
    options: Array<{ label: string; value: any }>;
    span?: FieldSpan;
  },
) {
  const { options, span = 4, ...rest } = field;
  return withSpan(
    {
      ...rest,
      component: 'RadioGroup',
      componentProps: {
        buttonStyle: 'solid',
        optionType: 'button',
        options,
      },
    },
    span,
  );
}

export interface AutoGroupRule {
  title: string;
  pattern: RegExp;
}

/** 已完成的媒体表单统一按这些业务域归类 */
const AUTO_GROUP_RULES: AutoGroupRule[] = [
  {
    title: '基础信息',
    pattern:
      /名称|启停|状态|投放模式|营销目的|营销场景|广告类型|项目类型|推广目标|投放类型|子目标|投放身份|应用名称|任务|子任务|操作/,
  },
  {
    title: '监测与高级',
    pattern: /监测|埋点|实验|星图|云图|cdp|高级|预算组|项目自定义|统一规格/,
  },
  {
    title: '投放设置',
    pattern:
      /时间|日期|时段|周期|开始|结束|预算|出价|竞价|计费|roi|转化|优化|ocpc|ocpm|cpa|bid|budget|price|charge|成本|夜间|直播|价值/,
  },
  {
    title: '定向与版位',
    pattern:
      /定向|地域|性别|年龄|人群|版位|媒体类型|流量|渠道|搜索|行业|扩量|扩展|设备|区域/,
  },
  {
    title: '商品与落地页',
    pattern:
      /商品|商品库|dpa|落地页|小程序|快应用|应用|下载|调起|直达|ulink|universal|subscribe|预约|链接|资质|渠道包|抖音号|视频号|资产|载体/,
  },
  {
    title: '创意与素材',
    pattern:
      /创意|素材|标题|图片|视频|品牌|按钮|锚点|评论|来源|行动号召|卖点|主图|产品名|原生|aigc|智能生成/,
  },
];

function fieldText(field: Record<string, any>) {
  const label = typeof field.label === 'string' ? field.label : '';
  return `${field.fieldName ?? ''} ${label}`.toLowerCase();
}

function dividerTitle(field: Record<string, any>) {
  try {
    const content = field.renderComponentContent?.();
    const node = content?.default?.();
    if (typeof node === 'string') {
      return node;
    }
    if (Array.isArray(node)) {
      return node.join('');
    }
  } catch {
    return '';
  }
  return '';
}

function normalizeChildField(field: Record<string, any>) {
  return withSpan(
    field,
    12,
    typeof field.component !== 'string' || field.component === 'Slot',
  );
}

function buildGroup(index: number, title: string, children: any[]) {
  return {
    type: 'group' as const,
    name: `form-section-${index}`,
    title,
    children,
    collapsible: false,
    defaultCollapsed: false,
    wrapperClass: 'grid-cols-12 p-4',
  };
}

/**
 * 把某个媒体的平铺表单字段转成腾讯同款分组 schema：
 * - 已有 FormGroup 的原样保留；
 * - 有 Divider 的按 Divider 标题分块（vivo2 等）；
 * - 没有 Divider 的按字段语义自动归类，避免一长列。
 */
export function prepareGroupedSchema(
  fields: any[],
  fallbackTitle = '基础信息',
  rules: AutoGroupRule[] = AUTO_GROUP_RULES,
): any[] {
  if (!Array.isArray(fields) || fields.length === 0) {
    return [];
  }
  if (fields.some((field) => field?.type === 'group')) {
    return fields;
  }

  const sections: Array<{ title: string; children: any[] }> = [];
  let currentTitle = fallbackTitle;
  let currentChildren: any[] = [];
  let hasDivider = false;

  fields.forEach((field) => {
    if (field?.component === 'Divider') {
      hasDivider = true;
      if (currentChildren.length > 0) {
        sections.push({ title: currentTitle, children: currentChildren });
      }
      currentTitle = dividerTitle(field) || fallbackTitle;
      currentChildren = [];
      return;
    }
    currentChildren.push(normalizeChildField(field));
  });

  if (currentChildren.length > 0) {
    sections.push({ title: currentTitle, children: currentChildren });
  }

  if (hasDivider) {
    return sections.map((section, index) =>
      buildGroup(index, section.title, section.children),
    );
  }

  const fieldList = sections.flatMap((section) => section.children);
  const groups = new Map<string, any[]>();
  fieldList.forEach((field) => {
    const text = fieldText(field);
    const matched =
      rules.find((rule) => rule.pattern.test(text))?.title ?? '其他设置';
    if (!groups.has(matched)) {
      groups.set(matched, []);
    }
    groups.get(matched)!.push(field);
  });

  const orderedTitles = [...rules.map((rule) => rule.title), '其他设置'];
  return orderedTitles
    .filter((title) => (groups.get(title)?.length ?? 0) > 0)
    .map((title, index) => buildGroup(index, title, groups.get(title)!));
}

export function extractGroupNav(schema: any[]) {
  return schema
    .filter(
      (field: any) =>
        field?.type === 'group' &&
        field.name &&
        typeof field.title === 'string',
    )
    .map((field: any) => ({ id: field.name, title: field.title }));
}
