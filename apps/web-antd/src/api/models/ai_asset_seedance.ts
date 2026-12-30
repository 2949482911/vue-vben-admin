/** Seedance 整集直出：Prompt/费用预览与生成状态。 */
export interface SeedanceEpisodePreviewRequest {
  episodeId: number | string;
  resolution?: '720p' | '1080p';
}

export interface SeedanceSegmentPreviewRequest {
  episodeId: number | string;
  resolution?: '720p' | '1080p';
  modelId?: number | string;
}

export interface SeedanceEpisodePreview {
  durationSeconds: number;
  episodeId: number | string;
  estimatedCostYuan: number;
  inputMode: 'text';
  modelId: number | string;
  modelName: string;
  note: string;
  optimized: boolean;
  optimizerSkill?: string;
  previewId: string;
  pricingNote: string;
  prompt: string;
  provider: string;
  ratio: string;
  resolution: string;
  videoSkill?: string;
  segmentId?: number | string;
  segmentSeq?: number;
  shotCount?: number;
}

export interface SeedanceEpisodeGenerateRequest {
  episodeId: number | string;
  previewId: string;
}

export interface SeedanceEpisodeStatus {
  composeStatus?: number;
  durationSeconds?: number;
  episodeId: number | string;
  errorMsg?: string;
  finalMaterialId?: number | string;
  finalUrl?: string;
  modelId?: number | string;
  modelName?: string;
  needsCompose?: boolean;
  prompt?: string;
  resolution?: string;
  segmentId?: number | string;
  stage: 'failed' | 'generating' | 'idle' | 'ready';
  takeId?: number | string;
  takeStatus?: number;
  taskId?: number | string;
  videoMaterialId?: number | string;
  videoUrl?: string;
}
