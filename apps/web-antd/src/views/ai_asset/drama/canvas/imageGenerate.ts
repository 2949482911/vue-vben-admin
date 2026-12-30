import type {
  GenerateRequest,
  GenerationTaskItem,
  MaterialItem,
} from '#/api/models/ai_asset';

export interface ImageGenerateInput {
  modelId: number | string;
  negativePrompt?: null | string;
  prompt: string;
  ratio: string;
  referenceUrl?: string;
  requestId: string;
  resolution: string;
}

export function composeImagePrompt(
  prompt: string,
  stylePrompt?: null | string,
) {
  const text = prompt.trim();
  const style = stylePrompt?.trim();
  return style ? `${style}\n${text}` : text;
}

export function buildImageGenerateRequest(
  input: ImageGenerateInput,
): GenerateRequest {
  const negativePrompt = input.negativePrompt?.trim();
  return {
    modelId: input.modelId,
    negativePrompt: negativePrompt || undefined,
    params: { count: 1, resolution: input.resolution },
    prompt: input.prompt,
    refImages: input.referenceUrl ? [input.referenceUrl] : undefined,
    requestId: input.requestId,
    size: input.ratio === 'smart' ? undefined : input.ratio,
    skill: input.referenceUrl ? 'img2img' : 'text2img',
  };
}

export function generatedMaterialIds(
  task: GenerationTaskItem,
): Array<number | string> {
  if (task.materialIds?.length) {
    return task.materialIds;
  }
  return task.materialId === undefined || task.materialId === null
    ? []
    : [task.materialId];
}

export function pickGeneratedMaterial(
  task: GenerationTaskItem,
  materials: MaterialItem[],
): MaterialItem | undefined {
  const ids = new Set(generatedMaterialIds(task).map((id) => String(id)));
  if (!ids.size) {
    return undefined;
  }
  return materials.find((material) => ids.has(String(material.id)));
}
