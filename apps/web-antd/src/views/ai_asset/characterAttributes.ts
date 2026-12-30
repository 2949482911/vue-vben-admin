/**
 * 角色人物属性 JSON 的展示/校验。
 * 属性由实体抽取写入 attributes，这里只负责在编辑抽屉里格式化与解析，不改字段结构。
 */
export interface ParsedCharacterAttributes {
  error?: string;
  value: Record<string, any>;
}

export function formatCharacterAttributes(
  attributes?: null | Record<string, any>,
): string {
  return JSON.stringify(attributes ?? {}, null, 2);
}

export function parseCharacterAttributes(
  text?: string,
): ParsedCharacterAttributes {
  const raw = (text ?? '').trim();
  if (!raw) {
    return { value: {} };
  }
  try {
    const parsed = JSON.parse(raw);
    if (
      !parsed ||
      Array.isArray(parsed) ||
      typeof parsed !== 'object'
    ) {
      return {
        error: '人物属性必须是 JSON 对象（{ ... }），不能是数组或其他类型',
        value: {},
      };
    }
    return { value: parsed as Record<string, any> };
  } catch {
    return {
      error: '人物属性 JSON 格式不正确，请检查引号、逗号与花括号',
      value: {},
    };
  }
}
