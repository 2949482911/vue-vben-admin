/**
 * AI 智能托管 — 决策单展示辅助
 *
 * 待审核队列、审核记录抽屉共用的格式化逻辑：指标快照、建议动作、时间、处理人。
 * 仅做展示层转换，不改变接口字段。
 */
import type { HostingDecision } from '#/api/models/ai_hosting';

import { ACTION_TYPE_MAP, EXECUTED_BY_MAP } from './constants';

/** 指标快照字段 → 中文名 */
const METRIC_LABEL: Record<string, string> = {
  cost: '消耗',
  spend: '消耗',
  roi: 'ROI',
  ctr: 'CTR',
  cpa: '成本',
  activate: '激活',
  frequency: '频次',
  show: '曝光',
  click: '点击',
  clickCost: '点击成本',
};

/** 金额类指标（分 → 元） */
const MONEY_KEYS = new Set(['clickCost', 'cost', 'cpa', 'spend']);

export interface MetricSnapshotItem {
  label: string;
  value: string;
}

/** 指标快照 → 最多展示 limit 项（默认 3 项，保持队列卡片紧凑） */
export function snapshotItems(
  snapshot?: Record<string, any>,
  limit = 3,
): MetricSnapshotItem[] {
  if (!snapshot) {
    return [];
  }
  return Object.entries(snapshot)
    .filter(([, value]) => value !== null && value !== undefined && value !== '')
    .slice(0, limit)
    .map(([key, value]) => {
      const num = Number(value);
      let display: string;
      if (MONEY_KEYS.has(key)) {
        display = `¥${(num / 100).toLocaleString('zh-CN', {
          maximumFractionDigits: 2,
        })}`;
      } else if (key === 'ctr' || key.endsWith('Rate')) {
        display = `${num}%`;
      } else if (Number.isFinite(num)) {
        display = num.toLocaleString('zh-CN', { maximumFractionDigits: 2 });
      } else {
        display = String(value);
      }
      return { label: METRIC_LABEL[key] ?? key, value: display };
    });
}

/** 建议动作 → 文案（带调整比例时拼上百分比） */
export function actionText(
  action?: string,
  params?: Record<string, any>,
): string {
  const label = ACTION_TYPE_MAP[action ?? ''] ?? action ?? '-';
  if (params?.ratio) {
    const sign = label.includes('增加') || label.includes('提高') ? '+' : '-';
    return `${label} ${sign}${params.ratio}%`;
  }
  return label;
}

/** 时间：统一到分钟，兼容接口返回的 T 分隔格式 */
export function formatDecisionTime(value?: string): string {
  if (!value) {
    return '-';
  }
  return String(value).replace('T', ' ').slice(0, 16);
}

/** 时间：仅时钟（队列卡片使用，完整时间放 title） */
export function formatDecisionClock(value?: string): string {
  const text = formatDecisionTime(value);
  const match = text.match(/\d{1,2}:\d{2}$/);
  return match ? match[0] : text;
}

/**
 * 处理人：接口列表没有审核人姓名，用执行来源 + 状态给出可读的「处理人」。
 * 待审核 → 待人工确认；已有 executedBy → AI / 人工执行；其余按状态回退。
 */
export function decisionOperatorText(decision: HostingDecision): string {
  if (decision.decisionStatus === 'pending') {
    return '待人工确认';
  }
  if (decision.executedBy) {
    return (
      EXECUTED_BY_MAP[decision.executedBy]?.label ?? decision.executedBy
    );
  }
  if (
    decision.decisionStatus === 'approved' ||
    decision.decisionStatus === 'rejected'
  ) {
    return '人工';
  }
  return '系统';
}
