/**
 * 只清理字符串首尾空白，保留名称/描述中的内部空格。
 * 用于表单提交，避免 trimObject 删除展示名称中的空格。
 */
export function trimStringEdges<T>(value: T): T {
  function walk(target: unknown): unknown {
    if (typeof target === 'string') return target.trim();
    if (target === null || typeof target !== 'object') return target;
    if (Array.isArray(target)) return target.map(walk);
    if (target instanceof Date || target instanceof RegExp) return target;
    const result: Record<string, unknown> = {};
    for (const key of Object.keys(target)) {
      result[key] = walk((target as Record<string, unknown>)[key]);
    }
    return result;
  }
  return walk(value) as T;
}
