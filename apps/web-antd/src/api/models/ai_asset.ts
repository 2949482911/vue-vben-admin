import type { PageRequestParams } from '#/api/models/core';

// ==================== 生产域基础类型（生产域页面已下线，仅保留 shot/save 所需） ====================

/** 下游失效目标类型：shot/save 返回被作废的下游对象时使用 */
export type InvalidatedTargetType = 'asset_image' | 'segment' | 'shot';

export interface ShotScriptProp {
  elementId?: number | string;
  name: string;
}

/** 分镜十要素文本：动作与表情 / 道具 / 声音 / 转场 */
export interface ShotScript {
  action?: string;
  props?: ShotScriptProp[];
  sound?: string;
  transition?: string;
}

/** 镜头 direction 六字段（shotType/camera 在 shot 顶层，不重复存） */
export interface ShotDirection {
  blocking?: string;
  composition?: string;
  continuity?: string;
  lens?: string;
  lighting?: string;
  mood?: string;
}

// ==================== 枚举 ====================

/**
 * 素材类型
 */
export type MaterialType = 'audio' | 'image' | 'text' | 'video';

/**
 * 生成任务状态（后端 TaskStatus：1~6）
 */
export type TaskStatusCode = 1 | 2 | 3 | 4 | 5 | 6;

// ==================== 工作区 ====================

/** 工作区（= 租户下的二级数据隔离域 main_id > workspace_id） */
export interface WorkspaceItem {
  id: number | string;
  name?: string;
  status?: number;
  createTime?: string;
  /** 拥有者用户 ID */
  ownerUserId?: number | string;
  /** 默认投放账户 */
  defaultAdvertiserId?: number | string;
  /** 成员 / 素材 / 资产计数（后端返回才有） */
  memberCount?: number;
  materialCount?: number;
  assetCount?: number;
  /** 当前用户在该工作区的角色：owner / member / viewer */
  role?: string;
}

/** 工作区创建请求 */
export interface WorkspaceCreateRequest {
  name: string;
}

// ==================== 素材（草稿区） ====================

/** 素材列表项 */
export interface MaterialItem {
  id: number | string;
  materialType?: MaterialType;
  storageUrl?: string;
  thumbnailUrl?: string;
  /** 原始文件名 */
  name?: string;
  /** 备注 */
  remark?: string;
  mediaSpec?: null | Record<string, any>;
  /** 1=草稿 2=已确认入库 3=已入库（推进营销素材库） */
  status?: number;
  createTime?: string;
  /** 媒体字段（后端按上传时登记的元数据返回） */
  /** 1 横版 / 2 竖版 */
  format?: number;
  width?: number;
  height?: number;
  /** 文件大小（字节） */
  fileSize?: number;
  /** 可读大小，如 "12.3 MB" */
  fileSizeStr?: string;
  /** 视频时长（秒） */
  videoDurationSecond?: number;
  /** 可读时长，如 "00:15" */
  videoDuration?: string;

  // ---- 草稿区 UI 所需聚合字段（后端 material/list 待补充）----
  /** 生成提示词快照 */
  prompt?: string;
  /** 生成技能（text2img / img2video …） */
  skill?: string;
  /** 模型名 */
  model?: string;
  /** 模型库 ID */
  modelId?: number | string;
  /** 当前版本号（版本链 v1→v2→v3） */
  versionNo?: number;
  /** 生成态：由最近一次生成任务推导 */
  generationStatus?: 'draft' | 'failed' | 'ready' | 'running';
  /** 工作区（数据隔离域） */
  workspaceId?: number | string;
  workspaceName?: string;
  /** 更新时间（列表按此倒序，迭代生成会推进） */
  updateTime?: string;
}

/** 素材分页查询 */
export interface MaterialQuery extends PageRequestParams {
  materialType?: MaterialType;
  status?: number;
  /** 名称模糊搜索 */
  name?: string;
  /** 工作区筛选（不传 = 当前用户全部工作区） */
  workspaceId?: number | string;
  /** 生成态筛选（结果集与展示口径一致） */
  generationStatus?: 'draft' | 'failed' | 'ready' | 'running';
}

/**
 * 素材上传登记
 *
 * 前端先用 OSS STS 直传文件，再把完整 OSS 地址交给后端登记入库。
 */
export interface MaterialUploadRequest {
  materialType: MaterialType;
  /** OSS 完整地址（含域名） */
  storageUrl: string;
  /** 缩略图地址（缺省同 storageUrl） */
  thumbnailUrl?: string;
  /** 原始文件名 */
  name?: string;
  remark?: string;
  /** 媒体信息（尺寸/时长/大小等） */
  mediaSpec?: Record<string, any>;
  /** 文件 MD5（传 OSS 直传返回的 etag；缺省后端自行下载计算） */
  fileMd5?: string;
  /** 1 横版 / 2 竖版（不传后端按 width/height 推断） */
  format?: number;
  width?: number;
  height?: number;
  /** 文件大小（字节） */
  fileSize?: number;
  /** 可读大小，如 "12.3 MB" */
  fileSizeStr?: string;
  /** 视频时长（秒） */
  videoDurationSecond?: number;
  /** 可读时长，如 "00:15" */
  videoDuration?: string;
}

/** 素材入库请求（推送到营销素材库；仅「已确认」素材可入库） */
export interface MaterialPushRequest {
  materialIds: Array<number | string>;
  /** 目标文件夹；与 newAlbumName 二选一 */
  albumId?: number | string;
  /** 内联新建文件夹：名称 + 父级 */
  newAlbumName?: string;
  newAlbumParentId?: number | string;
}

/** 素材入库逐条结果 */
export interface MaterialPushResult {
  materialId: number | string;
  /** 营销素材库里的素材 ID */
  pushedMaterialId?: number | string;
  success: boolean;
  message?: string;
}

/** 素材版本 */
export interface VersionItem {
  id: number | string;
  materialId?: number | string;
  versionNo?: number;
  parentVersionId?: number | string;
  storageUrl?: string;
  paramsSnapshot?: null | Record<string, any>;
  createTime?: string;
}

// ==================== 生成任务 ====================

/** 生成任务列表项 */
export interface GenerationTaskItem {
  id: number | string;
  idempotentKey?: string;
  /** 产物素材 ID（兼容：= materialIds[0]） */
  materialId?: number | string;
  /** 产物素材 ID 列表（一个 task 出 N 张时 N 个） */
  materialIds?: Array<number | string>;
  skill?: string;
  model?: string;
  /** 1=submitted 2=queued 3=running 4=succeeded 5=failed 6=cancelled */
  status?: number;
  /** 执行模式：同步（Java 内联）/ 异步（如视频，Airflow 轮询回调） */
  execMode?: 'async' | 'sync';
  /** 开始执行时间 */
  startedAt?: string;
  paramsSnapshot?: null | Record<string, any>;
  cost?: number;
  errorMsg?: string;
  finishedAt?: string;
  createTime?: string;
}

/** 生成任务分页查询 */
export interface TaskQuery extends PageRequestParams {
  status?: number;
  materialId?: number | string;
  skill?: string;
}

// ==================== 资产（角色 / 场景 / 分集 / 场景模板） ====================

/** 角色 */
export interface CharacterItem {
  id: number | string;
  name?: string;
  avatarUrl?: string;
  /** 外貌/服装/年龄等文字摘要 */
  appearance?: string;
  /** 结构化外貌标签（字典 code） */
  appearanceTags?: null | Record<string, any>;
  /** 人物结构化属性；新版用 visual 保存视觉档案 */
  attributes?: null | Record<string, any>;
  description?: string;
  prompt?: string;
  visualPrompt?: string;
  /** 角色类型：0 主角 / 1 配角 / 2 反派 / 3 群演 / 4 功能性角色 */
  characterType?: number;
  consistencyAnchor?: null | Record<string, any>;
  createTime?: string;
}

/** 音色库选项（GET character/voice-library） */
export interface CharacterVoiceOption {
  id: string;
  label: string;
}

/** 绑定角色音色：写 character.voice_profile */
export interface CharacterVoiceBindRequest {
  id: string;
  label?: string;
}

export interface CharacterVoiceBindResult {
  characterId: number | string;
  id?: string;
  label?: string;
  voiceProfile?: null | Record<string, unknown>;
}

/** AI 角色原型（GET character/role-archetypes，字典 ai_role_archetype） */
export interface CharacterRoleArchetypeOption {
  label: string;
  value: string;
}

/** 广告场景 */
export interface SceneItem {
  id: number | string;
  name?: string;
  refUrl?: string;
  description?: string;
  createTime?: string;
}

/** 分集节拍（结构化细纲） */
export interface EpisodeBeat {
  type: string;
  title: string;
  content: string;
}

/** 剧本场次 */
export interface ScriptScene {
  assetSceneId?: number | string;
  seq: number;
  heading: string;
  sceneType?: string;
  location?: string;
  timeOfDay?: string;
  characters?: string[];
  action?: string;
  dialogue?: Array<{ emotion?: string; line: string; role: string }>;
  durationSeconds?: number;
}

/** Studio 分镜序列保存：segment=序列，shotIds 有序挂多镜 */
export interface StudioSequenceSaveRequest {
  action?: string;
  dialogue?: SegmentDialogueItem[];
  episodeId: number | string;
  firstFrameMaterialId?: number | string;
  generationMode?: 'segment' | 'shot';
  lastFrameMaterialId?: number | string;
  sceneSeq: number;
  segmentId?: number | string;
  shotIds?: Array<number | string>;
  totalDurationSeconds: number;
}

export interface StudioStoryboardEditResult {
  affected?: number;
  segmentId?: number | string;
  seq?: number;
  shotId?: number | string;
}

/** shots/add 的 shot 局部字段；后端只读取认识的字段 */
export interface StudioShotPatch {
  camera?: string;
  /** 只提交 config.script 增量；后端做 config 合并，不会覆盖其他 config 键 */
  config?: ShotConfig;
  characters?: string[];
  description?: string;
  dialogue?: string;
  durationSeconds?: number;
  imagePrompt?: string;
  shotType?: string;
  videoPrompt?: string;
}

/** 镜头 config：script 为十要素文本，其余键由后端维护；索引签名避免 any */
export interface ShotConfig {
  [key: string]: unknown;
  script?: ShotScript;
}

export interface StudioShotAddRequest {
  afterShotId?: number | string;
  episodeId: number | string;
  sceneSeq: number;
  segmentId?: number | string;
  shot?: StudioShotPatch;
}

/** Studio 视频模型能力注册表项 */
export interface StudioVideoModelCapability {
  configured?: boolean;
  maxDurationSeconds?: number;
  maxRefAudios?: number;
  maxRefImages?: number;
  maxRefVideos?: number;
  model?: string;
  modelId: number | string;
  provider?: string;
  rawCapabilities?: null | Record<string, unknown>;
  supportsAudio?: boolean;
  supportsFirstFrame?: boolean;
  supportsLastFrame?: boolean;
  supportsNegativePrompt?: boolean;
  supportsRefAudio?: boolean;
  supportsRefImage?: boolean;
  supportsRefVideo?: boolean;
}

/** Studio 统一视频参数（与后端 VideoGenerationParams 对齐） */
export interface StudioVideoGenerationParams {
  audio?: boolean;
  cameraPreset?: string;
  durationSeconds?: number;
  firstFrameMaterialId?: number | string;
  lastFrameMaterialId?: number | string;
  mediaRefs?: MediaRef[];
  params?: Record<string, unknown>;
  ratio?: string;
  referenceAudioMaterialIds?: Array<number | string>;
  referenceImageMaterialIds?: Array<number | string>;
  referenceVideoMaterialIds?: Array<number | string>;
  resolution?: string;
  takeCount?: number;
}

export interface StudioVideoGenerateRequest {
  modelId?: number | string;
  promptOverride?: string;
  qualityTier?: string;
  targetId: number | string;
  targetType: 'segment_video' | 'shot_video';
  videoParams?: StudioVideoGenerationParams;
}

export interface StudioVideoGenerateResult {
  takeIds: Array<number | string>;
  taskIds?: Array<number | string>;
}

/** Studio 分场局部保存：只覆盖传入字段，后端重建 scenes/script 并置 STALE */
export interface StudioScriptScenePatch {
  action?: string;
  characters?: string[];
  dialogue?: Array<{ emotion?: string; line: string; role: string }>;
  durationSeconds?: number;
  heading?: string;
  location?: string;
  sceneType?: string;
  timeOfDay?: string;
}

export interface StudioScriptSceneSaveRequest {
  episodeId: number | string;
  scene: StudioScriptScenePatch;
  sceneSeq: number;
}

/** 分集（归属小说） */
export interface EpisodeItem {
  id: number | string;
  /** 归属小说 ID */
  novelId?: number | string;
  /** 集号 */
  seq?: number;
  title?: string;
  /** 剧情摘要（LLM 生成） */
  summary?: string;
  /** 剧本 / 分镜文本 */
  script?: string;
  /** 本集正文（按集懒生成） */
  content?: string;
  /** 结构化节拍 */
  beats?: EpisodeBeat[];
  /** 结构化剧本场次 */
  scenes?: ScriptScene[];
  /** 本集字数 */
  words?: number;
  /** 卷号 */
  volumeNo?: number;
  /** 本章走向要求（轻控制） */
  plotDirection?: string;
  /** 乐观锁版本号 */
  version?: number;
  /** 正文内容版本（用于记忆幂等） */
  contentVersion?: number;
  /** 是否定稿：0 否 / 1 是；老版本列表可能只返回该字段 */
  finalized?: number;
  /** 剧本状态：0 未生成 / 1 已生成（未定稿）/ 2 已定稿 / 3 过期 */
  scriptStatus?: number;
  /** 素材更新后成片需重合成：0 否 / 1 是 */
  needsRecompose?: number;
  /** 记忆状态：0 未生成 / 1 生成中 / 2 成功 / 3 过期 / 4 失败 */
  memoryStatus?: number;
  /** 记忆来源：ai / manual */
  memorySource?: string;
  /** 记忆失败原因 */
  memoryError?: string;
  /** 分集扩展配置（后端存 episode.config.directorPlan 等） */
  config?: null | Record<string, any>;
  /** 成片素材 ID（后端可能回填，用于成片地址兼容回查） */
  finalMaterialId?: number | string;
  /** 成片直链（后端可能回填，优先使用） */
  finalUrl?: string;
  createTime?: string;
}

// ==================== 小说 / 分集 LLM 生成 ====================

/** 建书向导第 1~5 步的创作设定（后端白名单校验） */
export interface NovelConfig {
  theme?: string[];
  tropes?: string[];
  languageStyle?: string;
  narrativeStructure?: string[];
  literaryGenre?: string[];
  tone?: string[];
  era?: string;
  narrativeTime?: string;
  narrativePov?: string;
  protagonist?: string[];
  conflict?: string[];
  payoff?: string[];
  taboo?: string[];
  openingType?: string;
  heroEntrance?: string;
  hook?: string;
  outlineType?: string;
  corePhilosophy?: string;
  storySummary?: string;
  rhythm?: string;
  loveLine?: string;
}

/** 小说生成（同步 LLM，20~120s） */
export interface NovelGenerateRequest {
  modelId: number | string;
  name?: string;
  author?: string;
  personaId?: number | string;
  audience?: string;
  genres?: string[];
  styles?: string[];
  episodeCount?: number;
  wordsPerEpisode?: number;
  volumeEnabled?: boolean;
  episodeDuration?: number;
  synopsis?: string;
  refNovelId?: number | string;
  config?: NovelConfig;
  prompt?: string;
}

/** 小说生成结果：novel（含世界观/总纲）+ 章节分集 */
export interface NovelGenerateResult {
  novel: NovelDetailItem;
  characters?: CharacterItem[];
  episodes: EpisodeItem[];
}

/** 分集（章节）批量生成 */
export interface EpisodeGenerateRequest {
  modelId: number | string;
  novelId: number | string;
  count?: number;
  fromSeq?: number;
  requirements?: string;
}

/** 分集批量生成响应：老版本返回数组，新版本带 references/conflicts 供上下文面板展示 */
export interface EpisodeGenerateResult {
  conflicts?: AiContextConflict[];
  episodes?: EpisodeItem[];
  items?: EpisodeItem[];
  references?: AiReferenceSource;
}

/** 按集懒生成正文 */
export interface EpisodeContentGenerateRequest {
  autoExtractAssets?: boolean;
  episodeId: number | string;
  modelId: number | string;
  requirements?: string;
  targetWords?: number;
}

/** 单集剧本生成（回写 EpisodeItem.script/scenes） */
export interface EpisodeScriptGenerateRequest {
  autoExtractAssets?: boolean;
  durationSeconds?: number;
  episodeId: number | string;
  modelId: number | string;
  requirements?: string;
}

/** 剧本校验问题：场次号 + 原因，前端只展示不自行判定 */
export interface EpisodeScriptIssue {
  code?: string;
  /** 后端 issue 不带 level 时由校验结果顶层 level 补齐 */
  level?: 'error' | 'warning' | string;
  message: string;
  sceneSeq?: number;
  seq?: number;
  type?: string;
}

/** 剧本校验结果；后端可能返回 errors/warnings，也可能统一返回 issues */
export interface EpisodeScriptValidateResult {
  episodeId: number | string;
  errors?: EpisodeScriptIssue[];
  issues?: EpisodeScriptIssue[];
  /** 顶层结论：error / warning / ok */
  level?: 'error' | 'ok' | 'warning' | string;
  passed?: boolean;
  /** 与 episode.scriptStatus 同码表：0 未生成 / 1 已生成 / 2 已定稿 / 3 过期 */
  scriptStatus?: number;
  warnings?: EpisodeScriptIssue[];
}

export interface EpisodeScriptFinalizeRequest {
  episodeId: number | string;
  modelId?: number | string;
}

/** 剧本定稿结果：scriptStatus=2 才允许生成分镜 */
export interface EpisodeScriptFinalizeResult {
  episodeId?: number | string;
  sceneCount?: number;
  scriptStatus?: number;
}

export interface NovelFinishRequest {
  /** false 时后端会拦下仍有未定稿章节的小说，并在 message 中列出章号 */
  force?: boolean;
  novelId: number | string;
}

/** 创作素材（element，非人物/场景） */
export interface ElementItem {
  attributes?: Record<string, any>;
  createTime?: string;
  description?: string;
  elementType?: string;
  id: number | string;
  materialId?: number | string;
  name: string;
  novelId?: number | string;
  refUrl?: string;
  status?: number;
  tags?: string[];
  updateTime?: string;
}

export interface ElementQuery extends PageRequestParams {
  keyword?: string;
  novelId: number | string;
  type?: string;
}

export interface ElementSaveRequest {
  attributes?: Record<string, any>;
  description?: string;
  elementType: string;
  id?: number | string;
  materialId?: number | string;
  name: string;
  novelId: number | string;
  refUrl?: string;
  tags?: string[];
}

/** 统一设定视图（character/scene/element 合并） */
export interface SettingItem {
  attributes?: Record<string, any>;
  createTime?: string;
  description?: string;
  hasMaterial?: boolean;
  id: number | string;
  materialId?: number | string;
  materialThumbnailUrl?: string;
  materialUrl?: string;
  name: string;
  novelId?: number | string;
  refUrl?: string;
  source: 'character' | 'element' | 'scene';
  tags?: string[];
  type: string;
  updateTime?: string;
}

export interface SettingQuery {
  keyword?: string;
  novelId: number | string;
  type?: string;
}

/** 剧本实体抽取 */
export interface EntityExtractRequest {
  episodeId: number | string;
  /** 抽取模式：快速 / 详细（后端 P3 兼容字段） */
  mode?: 'detail' | 'fast';
  modelId?: number | string;
  overwrite?: boolean;
  source?: 'auto' | 'content' | 'scenes' | 'script';
}

export interface ExtractedEntity {
  created: boolean;
  description?: string;
  elementType?: string;
  id: number | string;
  name: string;
  role?: string;
}

export interface EntityExtractResult {
  characters: ExtractedEntity[];
  elements: ExtractedEntity[];
  episodeId: number | string;
  scenes: ExtractedEntity[];
}

/** P3 分镜 */
export interface ShotItem {
  assetsStale?: boolean;
  blankShot?: null | number;
  blankShotSource?: 'auto' | 'manual';
  camera?: string;
  characterIds?: Array<number | string>;
  characters?: string[];
  config?: ShotConfig;
  createTime?: string;
  description?: string;
  dialogue?: string;
  /** 镜头 direction（生产域 Planner 2.0 六字段），编辑走 shot/save */
  direction?: ShotDirection;
  durationSeconds?: number;
  episodeId?: number | string;
  /** 镜头生成状态：0 未生成 / 1 生成中 / 2 关键帧就绪 / 3 视频完成 / 5 失败（见 status.ts） */
  generationStatus?: number;
  hasImage?: boolean;
  hasVideo?: boolean;
  id: number | string;
  imageMaterialId?: number | string;
  imagePrompt?: string;
  imageTaskId?: number | string;
  imageThumbnailUrl?: string;
  imageUrl?: string;
  refImageMaterialIds?: Array<number | string>;
  novelId?: number | string;
  sceneId?: number | string;
  sceneSeq?: number;
  /** 所属段落（P1；旧数据可能为空，后端会生成兼容段落） */
  segmentId?: number | string;
  /** 后端建议时长（缺省时前端按台词字数计算） */
  suggestedDurationSeconds?: number;
  seq?: number;
  shotType?: string;
  updateTime?: string;
  videoMaterialId?: number | string;
  videoPrompt?: string;
  videoTaskId?: number | string;
  videoThumbnailUrl?: string;
  videoUrl?: string;
}

/**
 * shot/save 成功响应。
 * 后端失效链路就绪后会返回被作废的下游目标；未返回 invalidatedTargets 即表示失效未就绪，
 * 前端不得自行把旧关键帧标记为失效。
 */
export interface ShotSaveResult {
  invalidatedTargets?: Array<{
    targetId: number | string;
    targetType: InvalidatedTargetType;
  }>;
}

export interface StoryboardGenerateRequest {
  episodeId: number | string;
  modelId?: number | string;
  replace?: boolean;
  requirements?: string;
  style?: string;
}

export interface StoryboardBindingCharacterGroup {
  bound: number;
  total: number;
  unmatched: string[];
}

export interface StoryboardBindingCharacterStat
  extends StoryboardBindingCharacterGroup {
  /** 群演分组（后端按 characterType 返回；缺省时前端用资产图谱兜底拆分） */
  extra?: StoryboardBindingCharacterGroup;
  /** 主要角色分组（主角/配角/反派/功能性） */
  main?: StoryboardBindingCharacterGroup;
}

export interface StoryboardBindingSceneStat {
  bound: number;
  total: number;
  unmatched: Array<{ heading?: string; sceneSeq: number }>;
}

/** 分镜生成后的资产绑定报告（后端未就绪时可能为空） */
export interface StoryboardBindingReport {
  characters: StoryboardBindingCharacterStat;
  scenes: StoryboardBindingSceneStat;
  shotsMissingCharacter?: Array<{
    characters: string[];
    seq?: number;
    shotId: number | string;
  }>;
  shotsMissingScene?: Array<{
    sceneSeq: number;
    seq?: number;
    shotId: number | string;
  }>;
}

export interface StoryboardGenerateResult {
  binding?: StoryboardBindingReport;
  episodeId: number | string;
  shotCount: number;
  shots: ShotItem[];
}

/** 批量生成目标：关键帧 / 视频 */
export type StoryboardBatchTarget = 'keyframe' | 'video';
/** 批量生成范围：补新 / 重生成（资产已更新） */
export type StoryboardBatchMode = 'new' | 'stale';

export interface StoryboardBatchPlanQuery {
  episodeId: number | string;
  mode: StoryboardBatchMode;
  /** 仅生成某一段落的镜头（单镜模式「生成全部镜头」用，后端可按此过滤） */
  segmentId?: number | string;
  target: StoryboardBatchTarget;
}

export interface StoryboardBatchPlanItem {
  seq: number;
  shotId: number | string;
}

export interface StoryboardBatchSkippedItem extends StoryboardBatchPlanItem {
  /** blank_unconfirmed / character_unbound / no_keyframe / already_has_image / already_has_video / generating / not_person_shot / scene_unbound */
  reason: string;
}

/** 批量生成计划：eligible/skipped 由后端规则决定，前端不重算 eligibility */
export interface StoryboardBatchPlan {
  eligible: StoryboardBatchPlanItem[];
  mode: StoryboardBatchMode;
  skipped: StoryboardBatchSkippedItem[];
  target: StoryboardBatchTarget;
}

/** 提交后端批量任务（立即返回，生成在 Kafka 批次任务里异步执行） */
export interface StoryboardBatchSubmitRequest {
  duration?: null | number;
  episodeId: number | string;
  mode: StoryboardBatchMode;
  modelId?: null | number | string;
  /** 仅提交某一段落的镜头（预留；后端未支持时按整集处理） */
  segmentId?: number | string;
  /** 只提交选中的分镜；为空表示按 plan 全量 */
  shotIds?: Array<number | string>;
  target: StoryboardBatchTarget;
}

export interface StoryboardBatchSubmitResult {
  episodeId: number | string;
  /** 同分集同 target 已有活动任务时为 true，并返回旧 taskId */
  existing: boolean;
  mode: StoryboardBatchMode;
  optionType: string;
  /** 仅 submit 返回；不进任务总数 */
  skipped: StoryboardBatchSkippedItem[];
  target: StoryboardBatchTarget;
  taskId: number | string;
  totalCount: number;
}

/** 页面恢复：当前分集某 target 的活动批次（无任务时后端返回 null） */
export interface StoryboardBatchActiveResult {
  failedCount: number;
  optionType: string;
  pendingCount: number;
  progressPercent: number;
  successCount: number;
  taskId: number | string;
  taskStatus: number;
  totalCount: number;
}

export interface StoryboardBatchProgressItem {
  assetId?: null | number | string;
  assetName?: null | string;
  code?: null | number;
  createTime?: null | string;
  episodeId?: null | number | string;
  message?: null | string;
  requestId?: null | string;
  result?: null | string;
  seq?: null | number;
  shotId?: null | number | string;
}

/** 分镜批量任务进度：主表计数 + 明细（失败优先） */
export interface StoryboardBatchProgressResult {
  createTime?: null | string;
  createdBy?: null | number | string;
  createUsername?: null | string;
  endTime?: null | string;
  errorMsg?: null | string;
  failedCount: number;
  items: StoryboardBatchProgressItem[];
  page: number;
  pageSize: number;
  pendingCount: number;
  processedCount: number;
  progressPercent: number;
  skipCount: number;
  startTime?: null | string;
  successCount: number;
  target?: null | string;
  taskId: number | string;
  taskStatus: number;
  totalCount: number;
  totalItems: number;
}

export interface ShotImageGenerateRequest {
  modelId?: number | string;
  /** 透传给图片模型；ratio 覆盖镜头/小说比例 */
  params?: { ratio?: string; [key: string]: any };
  promptOverride?: string;
  referenceMaterialIds?: Array<number | string>;
  shotId: number | string;
}

export interface StoryboardIssue {
  characters?: string[];
  level: 'error' | 'warning' | string;
  message: string;
  sceneSeq?: number;
  seq?: number;
  shotId?: number | string;
  type: string;
}

/** 段落台词（以段落为生成单元，一句台词不跨段） */
export interface SegmentDialogueItem {
  emotion?: string;
  line: string;
  speaker: string;
}

/** 媒体引用 role（万相协议 code；后端也兼容大写枚举名） */
export type MediaRole =
  | 'FIRST_FRAME'
  | 'first_frame'
  | 'LAST_FRAME'
  | 'last_frame'
  | 'REFERENCE_AUDIO'
  | 'reference_audio'
  | 'REFERENCE_IMAGE'
  | 'reference_image'
  | 'REFERENCE_VIDEO'
  | 'reference_video';

export interface MediaRef {
  materialId?: number | string;
  /** 协议顺序即 prompt 里的 图1/视频1/音频1 顺序 */
  role: MediaRole;
  url: string;
}

/** 万相视频参数（后端 QwenVideoParamMapper 直接映射） */
export interface VideoGenerationParams {
  audio?: boolean;
  duration?: number;
  prompt_extend?: boolean;
  ratio?: '1:1' | '3:4' | '4:3' | '9:16' | '16:9' | '21:9' | 'adaptive';
  resolution?: '480P' | '720P' | '1080P';
  seed?: number;
  watermark?: boolean;
}

/** 段落接口响应：后端真实返回对象（segments 数组），历史上也曾直接返回数组 */
export interface EpisodeSegmentsResult {
  episodeId?: number | string;
  estimatedTotalSeconds?: number;
  modelId?: number | string;
  segments: SegmentItem[];
}

/** P1 段落：同场次连续 1–3 个镜头，8–12 秒，一次视频调用 */
export interface SegmentItem {
  action?: string;
  /** segment/save 返回的能力提示；黄色提示条展示，不当错误 */
  capabilityWarning?: null | string;
  dialogue?: SegmentDialogueItem[];
  durationSeconds?: number;
  errorMsg?: string;
  /** 首帧素材 ID（缺省时用关键帧） */
  firstFrameMaterialId?: number | string;
  /** 首帧展示地址（后端未返回时显示“未设置”） */
  firstFrameThumbnailUrl?: string;
  firstFrameUrl?: string;
  generationMode: 'segment' | 'shot';
  /** 段落生成状态：0 未生成 / 1 生成中 / 2 完成 / 5 失败（见 status.ts） */
  generationStatus?: number;
  id: number | string;
  /** 尾帧素材 ID */
  lastFrameMaterialId?: number | string;
  lastFrameThumbnailUrl?: string;
  lastFrameUrl?: string;
  sceneSeq: number;
  seq: number;
  /** 段落包含的镜头；旧数据可能为空 */
  shotIds?: Array<number | string>;
  /** 后端建议时长（缺省时前端按台词字数计算，clamp 5–12s） */
  suggestedDurationSeconds?: number;
  thumbnailUrl?: string;
  videoMaterialId?: number | string;
  videoUrl?: string;
}

/** 段落级视频生成请求（预留：后端能力校验不通过会返回 400） */
export interface SegmentVideoGenerateRequest {
  mediaRefs?: MediaRef[];
  modelId?: number | string;
  /** 透传给视频模型；ratio 覆盖段落/小说比例 */
  params?: VideoGenerationParams;
  /** 最多 20000 字符；不传用后端段落模板 */
  promptOverride?: string;
  segmentId: number | string;
}

/** 段落保存（切换 generationMode / 调整时长等） */
export interface SegmentSaveRequest {
  action?: string;
  dialogue?: SegmentDialogueItem[];
  durationSeconds?: number;
  firstFrameMaterialId?: number | string;
  generationMode?: 'segment' | 'shot';
  id: number | string;
  lastFrameMaterialId?: number | string;
  /** 传页面所选模型，返回的 capabilityWarning 才准确 */
  modelId?: number | string;
}

export interface DirectorPlanRequest {
  episodeId: number | string;
  modelId?: number | string;
  /** false=读取已有段落（无则生成兼容段落）；true=重新调 LLM 规划 */
  regenerate?: boolean;
}

export interface DirectorPlanSegment {
  action?: string;
  dialogue?: SegmentDialogueItem[];
  durationSeconds?: number;
  /** 保存阶段后端支持的首/尾帧素材 ID */
  firstFrameMaterialId?: number | string;
  generationMode: 'segment' | 'shot';
  id?: number | string;
  lastFrameMaterialId?: number | string;
  sceneSeq: number;
  seq: number;
  shotIds?: Array<number | string>;
  shotType?: string;
}

export interface DirectorPlanResult {
  episodeId: number | string;
  /** 本集建议时长合计（秒） */
  estimatedTotalSeconds?: number;
  modelId?: number | string;
  segments: DirectorPlanSegment[];
}

export interface DirectorPlanSaveRequest {
  episodeId: number | string;
  segments: DirectorPlanSegment[];
}

export interface StoryboardValidateResult {
  /** 成片就绪（全部镜头有视频）；后端未部署时前端按分镜数据兜底 */
  composeReady?: boolean;
  episodeId: number | string;
  issues: StoryboardIssue[];
  /** 缺视频的镜头 seq（后端未返回时前端按镜头兜底；有段落时以 missingSegmentSeqs 为准） */
  missingVideoSeqs?: number[];
  /** 缺视频的段落 seq（P1 段落模式） */
  missingSegmentSeqs?: number[];
  passed: boolean;
}

export interface ShotVideoGenerateRequest {
  duration?: number;
  /** 非空则接管自动首帧，并跳过“必须先生成关键帧”的前置校验 */
  mediaRefs?: MediaRef[];
  modelId?: number | string;
  /** 透传给视频模型；ratio 优先级高于镜头配置与小说比例 */
  params?: VideoGenerationParams;
  promptOverride?: string;
  shotId: number | string;
}

export interface ShotVideoGenerateResult {
  shotId: number | string;
  status?: number | string;
  videoMaterialId?: number | string;
}

/** 小说设定资产图谱 */
export interface AssetReadinessStat {
  missing: number;
  total: number;
  withImage: number;
}

export interface NovelAssetBase {
  appearanceTags?: Record<string, any>;
  attributes?: Record<string, any>;
  description?: string;
  hasImage?: boolean;
  id: number | string;
  /** 是否锁定（1 是 / 0 否）；主要角色/场景锁定后才允许生成关键帧 */
  locked?: boolean | number;
  materialId?: number | string;
  materialThumbnailUrl?: string;
  materialUrl?: string;
  name: string;
  sceneTags?: Record<string, any>;
  visualPrompt?: string;
}

export interface NovelCharacterAsset extends NovelAssetBase {
  appearance?: string;
  avatarUrl?: string;
  /** 角色类型：0 主角 / 1 配角 / 2 反派 / 3 群演 / 4 功能性角色 */
  characterType?: number;
  consistencyAnchor?: Record<string, any>;
  episodeIds?: Array<number | string>;
  prompt?: string;
  role?: string;
  shotCount?: number;
}

export interface NovelSceneAsset extends NovelAssetBase {
  episodeIds?: Array<number | string>;
  location?: string;
  sceneSeqs?: number[];
  shotCount?: number;
}

export interface NovelElementAsset extends NovelAssetBase {
  elementType?: string;
}

export interface NovelAssetGraph {
  characters: NovelCharacterAsset[];
  elements: NovelElementAsset[];
  novelId: number | string;
  readiness: {
    characters: AssetReadinessStat;
    elements: AssetReadinessStat;
    ready: boolean;
    scenes: AssetReadinessStat;
  };
  scenes: NovelSceneAsset[];
}

export interface NovelAssetExtractRequest {
  autoCreateElement?: boolean;
  autoCreateScene?: boolean;
  modelId?: number | string;
  novelId: number | string;
  overwrite?: boolean;
  sources?: Array<'episodes' | 'outline' | 'script'>;
}

/** 小说级资产补图批次（character/scene/element；群演与功能性角色由后端跳过） */
export interface AssetImageBatchItem {
  assetId: number | string;
  assetType: 'character' | 'element' | 'scene';
  name?: string;
}

export interface AssetImageBatchSkippedItem extends AssetImageBatchItem {
  reason: string;
}

export interface AssetImageBatchPlanResult {
  eligible: AssetImageBatchItem[];
  novelId: number | string;
  skipped: AssetImageBatchSkippedItem[];
}

export interface AssetImageBatchSubmitRequest {
  /** 不传 = 补全部缺图；失败重试可只传指定资产 */
  assets?: Array<{
    assetId: number | string;
    assetType: 'character' | 'element' | 'scene';
  }>;
  modelId?: number | string;
  novelId: number | string;
}

export interface AssetImageBatchSubmitResult {
  existing: boolean;
  novelId: number | string;
  optionType: string;
  skipped: AssetImageBatchSkippedItem[];
  taskId: number | string;
  totalCount: number;
}

/** 复用 AI 批次 active 结构；target 可能为 null，不作为分支依据 */
export type AssetImageBatchActiveResult = StoryboardBatchActiveResult;

export interface AssetImageGenerateRequest {
  assetId: number | string;
  assetType: 'character' | 'element' | 'scene';
  modelId?: number | string;
  promptOverride?: string;
  /** 可选画面比例（字典 ai_aspect_ratio）；未传时前端按资产类型给默认值 */
  ratio?: string;
  /** 重新生成时跳过旧资产图参考，只保留风格样图，确保按当前 skill 重画 */
  skipExistingReference?: boolean;
}

export interface AssetImageGenerateResult {
  assetId: number | string;
  assetType: string;
  hasImage?: boolean;
  materialId?: number | string;
  url?: string;
}

export interface EpisodeSceneBindRequest {
  applyToShots?: boolean;
  episodeId: number | string;
  mappings: Array<{ sceneId: number | string; sceneSeq: number }>;
}

export interface EpisodeCharacterBindRequest {
  applyToShots?: boolean;
  episodeId: number | string;
  mappings: Array<{ characterId: number | string; name: string }>;
}

export interface EpisodeBindResult {
  affectedShots?: number;
  /** 按场套用分镜时，跳过已单独绑定场景的镜头数（后端只填空，不覆盖） */
  skippedBoundShots?: number;
  /** 不在 episode.scenes 中的场次（仅写入镜头，重新生成分镜后失效） */
  episodeUnpersisted?: Array<number | string> | number | string;
  [key: string]: any;
}

/** 成片合成请求（纯拼接；字幕可选烧录，软字幕 srt 始终保留） */
export interface EpisodeComposeRequest {
  bgmMaterialId?: number | string;
  burnSubtitles?: boolean;
  episodeId: number | string;
  /** 输出分辨率；不传时后端按 novel.aspect_ratio 推导 */
  resolution?: string;
}

/** 成片合成状态：0 排队 / 1 合成中 / 2 成功 / 3 失败（与后端 AiAssetComposeStatus 一致） */
export interface EpisodeComposeStatus {
  /** 本次合成是否烧录字幕：0 否 / 1 是 */
  burnSubtitles?: number;
  durationSeconds?: number;
  episodeId?: number | string;
  errorMsg?: string;
  finalMaterialId?: number | string;
  finalUrl?: string;
  progress?: number;
  /** 分辨率（后端字段待确认，缺省时不展示） */
  resolution?: string;
  /** 本集镜头数（后端状态接口返回） */
  shotCount?: number;
  status: number;
  /** Airflow 回写的 SRT 字幕地址（软字幕始终保留） */
  subtitleUrl?: string;
  taskId?: number | string;
  /** 成片封面（后端字段待确认，缺省时用视频首帧） */
  thumbnailUrl?: string;
}

/** 成片素材包导出结果：zip 内 mp4 + srt + 封面 png */
export interface ComposeExportResult {
  episodeId?: number | string;
  fileName?: string;
  size?: number;
  taskId?: number | string;
  url: string;
}

/** 合成预检失败时后端返回的缺失镜头 */
export interface EpisodeComposeMissingShot {
  reason?: string;
  seq?: number;
  shotId: number | string;
}

/** 写作工具参数字段 */
export interface WritingToolParamField {
  default?: any;
  key: string;
  label: string;
  options?: Array<string | { label: string; value: any }>;
  placeholder?: string;
  required?: boolean;
  type: 'number' | 'select' | 'text' | 'textarea';
}

export interface WritingToolItem {
  code: string;
  createTime?: string;
  description?: string;
  groupCode?: string;
  icon?: string;
  id: number | string;
  name: string;
  paramsSchema?: { fields: WritingToolParamField[] };
  sort?: number;
  status?: number;
}

export interface WritingToolQuery extends PageRequestParams {
  groupCode?: string;
  keyword?: string;
}

export interface WritingToolRunRequest {
  inputs: Record<string, any>;
  modelId?: number | string;
  refId?: number | string;
  refType?: 'episode' | 'novel';
  toolCode: string;
}

export interface WritingToolRunResult {
  content: string;
  createTime?: string;
  durationMs?: number;
  runId: number | string;
  toolCode: string;
}

export interface WritingToolRunItem extends WritingToolRunResult {
  groupCode?: string;
  inputs?: Record<string, any>;
  status?: number;
  toolName?: string;
}

export interface WritingToolRunQuery extends PageRequestParams {
  toolCode?: string;
}

/** 作者人设 */
export interface PersonaItem {
  createTime?: string;
  description?: string;
  id: number | string;
  isDefault?: boolean;
  name: string;
  profile?: Record<string, any>;
  status?: number;
  updateTime?: string;
  workspaceId?: number | string;
}

export interface PersonaQuery extends PageRequestParams {
  name?: string;
  workspaceId?: number | string;
}

export interface PersonaSaveRequest {
  description?: string;
  id?: number | string;
  isDefault?: boolean;
  name: string;
  profile?: Record<string, any>;
}

export interface PersonaCopyRequest {
  isDefault?: boolean;
  name?: string;
  sourceId: number | string;
}

/** 小说 / 原著（列表项，不含正文） */
export interface NovelItem {
  id: number | string;
  name?: string;
  author?: string;
  audience?: string;
  genres?: string[];
  styles?: string[];
  episodeCount?: number;
  episodeDuration?: number;
  wordsPerEpisode?: number;
  targetWords?: number;
  wordCount?: number;
  synopsis?: string;
  coverUrl?: string;
  /** 是否完结：0 连载中 / 1 已完结 */
  finished?: number;
  /** 完结时间 */
  finishedAt?: string;
  /** 预设画面比例（缺省按 9:16） */
  aspectRatio?: string;
  createTime?: string;
}

/** 全书 TXT 导出结果：后端上传 OSS 后返回下载地址 */
export interface NovelExportResult {
  episodeCount?: number;
  fileName?: string;
  novelId?: number | string;
  size?: number;
  url: string;
}

/** 小说 / 原著（详情，含正文） */
export interface NovelDetailItem extends NovelItem {
  content?: string;
  worldSetting?: string;
  config?: NovelConfig;
}

/** 资产目录分页查询（角色 / 场景 / 小说：后端均支持 name 模糊） */
export interface CatalogNameQuery extends PageRequestParams {
  name?: string;
}

/** 分集分页查询 */
export interface EpisodeQuery extends PageRequestParams {
  novelId?: number | string;
  title?: string;
}

/** 场景模板分页查询（系统预置，只读） */
export interface ScenarioQuery extends PageRequestParams {
  code?: string;
  name?: string;
}

/** 工作区分页查询 */
export interface WorkspaceQuery extends PageRequestParams {
  name?: string;
}

// ==================== 小说 / 原著 ====================

/** 小说 保存请求 */
export interface NovelSaveRequest {
  id?: number | string;
  name?: string;
  synopsis?: string;
  content?: string;
  coverUrl?: string;
  /** 预设画面比例（如 9:16） */
  aspectRatio?: string;
}

// ==================== 资产（角色 / 场景 / 分集）保存 ====================

/** 角色 新增/更新 */
export interface CharacterSaveRequest {
  appearance?: string;
  attributes?: Record<string, any>;
  appearanceTags?: Record<string, any>;
  avatarUrl?: string;
  /** 角色类型：0 主角 / 1 配角 / 2 反派 / 3 群演 / 4 功能性角色 */
  characterType?: number;
  consistencyAnchor?: Record<string, any>;
  description?: string;
  id?: number | string;
  /** 是否锁定（1 是 / 0 否）；只改锁定时显式传值 */
  locked?: number;
  name: string;
  /** 归属小说；从小说工作台创建时必传，保证进入 asset/graph */
  novelId?: number | string;
  prompt?: string;
  visualPrompt?: string;
}

/** 场景 新增/更新 */
export interface SceneSaveRequest {
  attributes?: Record<string, any>;
  description?: string;
  id?: number | string;
  location?: string;
  /** 是否锁定（1 是 / 0 否）；只改锁定时显式传值 */
  locked?: number;
  name: string;
  /** 归属小说（新建小说场景资产时必传，保证进入 asset/graph） */
  novelId?: number | string;
  refUrl?: string;
  sceneTags?: Record<string, any>;
  visualPrompt?: string;
}

/** 分集 新增/更新（归属小说 novelId） */
export interface EpisodeSaveRequest {
  id?: number | string;
  novelId?: number | string;
  seq?: number;
  title?: string;
  summary?: string;
  script?: string;
  content?: string;
  words?: number;
  beats?: EpisodeBeat[];
  scenes?: ScriptScene[];
  plotDirection?: string;
  /** 乐观锁：库里不一致时返回 409 */
  version?: number;
  /** 保存前把当前正文存一版手动历史 */
  saveVersion?: boolean;
}

/** 从原文提取核心情节（同步 LLM） */
export interface EpisodeCorePlotExtractRequest {
  episodeId: number | string;
}

export interface EpisodeCorePlotExtractResult {
  corePlot: string;
}

/** 编辑器 AI 动作 */
export interface EpisodeAiActionRequest {
  action: 'continue' | 'detect' | 'idea' | 'polish' | 'proofread' | 'review' | 'title';
  episodeId: number | string;
  modelId: number | string;
  selection?: { end: number; start: number; text: string };
  instruction?: string;
  targetWords?: number;
  usePersona?: boolean;
}

export interface EpisodeAiIssue {
  end?: number;
  message: string;
  start?: number;
  suggestion?: string;
  type: string;
}

export interface EpisodeAiActionResponse {
  /** 后端上下文提示（如承接上章），黄色提示条展示，不当作错误 */
  hint?: string;
  /** 实际参与上下文的历史集号（后端返回才展示“已承接第 X 集结尾”） */
  historyEpisodes?: Array<number | string>;
  /** 本次生成引用的记忆来源（后端未返回不展示） */
  references?: AiReferenceSource;
  /** 上下文冲突：error=硬冲突 / warning=软冲突 */
  conflicts?: AiContextConflict[];
  issues?: EpisodeAiIssue[];
  text?: string;
  title?: string;
}

/** 生成结果参考来源（长篇小说分层记忆） */
export interface AiReferenceSource {
  episodes?: Array<number | string>;
  /** 未回收/参与构思的伏笔 */
  foreshadows?: Array<{
    id?: number | string;
    importance?: string;
    text: string;
  }>;
  storyBible?: boolean;
  volumeNo?: number;
  volumeSummary?: boolean;
}

export interface AiContextConflict {
  episodeSeq?: number;
  level: 'error' | 'warning' | string;
  message: string;
  type?: string;
}

// ==================== 长篇分层记忆 P1 ====================

export interface ChapterMemoryEvent {
  causedBy?: string[];
  id: string;
  text: string;
  type?: string;
}

export interface ChapterMemoryCharacterState {
  characterId?: number | string;
  name: string;
  relations?: any[];
  state?: string;
}

export interface ChapterMemoryForeshadow {
  action: 'advance' | 'plant' | 'resolve' | string;
  id: string;
  importance?: string;
  text: string;
}

export interface ChapterMemoryJson {
  characters?: ChapterMemoryCharacterState[];
  endingState?: string;
  events?: ChapterMemoryEvent[];
  foreshadows?: ChapterMemoryForeshadow[];
  schemaVersion?: number;
  summary?: string;
  timeline?: { from?: string; place?: string; to?: string };
}

export interface ChapterMemoryDetail {
  contentVersion?: number;
  episodeId: number | string;
  errorMsg?: string;
  memoryJson?: ChapterMemoryJson;
  memorySource?: string;
  memoryStatus?: number;
  novelId?: number | string;
  schemaVersion?: number;
  seq?: number;
  /** 兼容下一章续写的短记忆（只读展示，不参与结构化编辑） */
  shortMemory?: string;
  updateTime?: string;
}

export interface ChapterMemoryRebuildRequest {
  episodeId: number | string;
  force?: boolean;
  modelId?: number | string;
}

export interface EpisodeFinalizeRequest {
  episodeId: number | string;
  modelId?: number | string;
}

export interface NovelMemoryOverview {
  characterCount?: number;
  novelId: number | string;
  openForeshadowCount?: number;
  syncedEpisodeSeq?: number;
}

export interface NovelForeshadowItem {
  id: number | string;
  importance?: string;
  lastSeenSeq?: number;
  novelId?: number | string;
  plantEpisodeSeq?: number;
  resolveEpisodeSeq?: number;
  source?: string;
  status: 'abandoned' | 'closed' | 'open' | string;
  text: string;
}

export interface NovelVolumeSummaryItem {
  builtAt?: string;
  characterArcs?: any;
  episodeFrom?: number;
  episodeTo?: number;
  mainArcs?: any;
  openForeshadows?: any;
  status?: number;
  summary?: string;
  volumeNo: number;
}

export interface NovelStoryBible {
  bibleJson?: Record<string, any>;
  builtAt?: string;
  novelId?: number | string;
  status?: number;
  version?: number;
}

/** 章节规划 */
export interface EpisodePlanRequest {
  episodeId: number | string;
  modelId: number | string;
  requirements?: string;
  usePersona?: boolean;
  /** true=直接回写 summary+beats */
  persist?: boolean;
}

export interface EpisodePlanResponse {
  beats?: EpisodeBeat[];
  conflicts?: AiContextConflict[];
  episodeId?: number | string;
  persisted?: boolean;
  references?: AiReferenceSource;
  summary?: string;
}

/** 章节版本 */
export interface EpisodeVersionItem {
  content?: string;
  createTime?: string;
  episodeId?: number | string;
  id: number | string;
  remark?: string;
  source?: string;
  versionNo?: number;
  words?: number;
}

/** 资产类型（用于 save / batch_options 路径） */
export type AssetType = 'character' | 'episode' | 'novel' | 'scene';

/** 场景模板（电商/短剧/小游戏…） */
export interface ScenarioItem {
  id: number | string;
  name?: string;
  code?: string;
  description?: string;
  createTime?: string;
}

// ==================== 工作流（创作工作台画布） ====================

/**
 * 节点类型（MVP 仅 image/video，其余为占位）
 */
export type NodeType =
  | 'asset'
  | 'audio'
  | 'clip'
  | 'director'
  | 'image'
  | 'push'
  | 'script'
  | 'tag'
  | 'text'
  | 'video';

/** 工作流 */
export interface WorkflowItem {
  id: number | string;
  name?: string;
  scenario?: string;
  status?: number;
  createTime?: string;
}

/** 工作流节点 */
export interface NodeItem {
  id: number | string;
  workflowId?: number | string;
  nodeType?: NodeType;
  name?: string;
  posX?: number;
  posY?: number;
  config?: null | Record<string, any>;
}

/** 工作流连线 */
export interface EdgeItem {
  id?: number | string;
  workflowId?: number | string;
  fromNodeId?: number | string;
  toNodeId?: number | string;
  fromPort?: string;
  toPort?: string;
}

/** 保存请求（前端为节点分配临时 id，edges 引用该临时 id） */
export interface WorkflowSaveRequest {
  id?: null | number | string;
  name?: string;
  scenario?: string;
  nodes: Array<{
    id: number;
    nodeType: NodeType;
    name: string;
    posX: number;
    posY: number;
    config: Record<string, any>;
  }>;
  edges: Array<{
    fromNodeId: number;
    toNodeId: number;
    fromPort: string;
    toPort: string;
  }>;
}

/** 工作流分页查询 */
export interface WorkflowQuery extends PageRequestParams {
  name?: string;
  scenario?: string;
}

/** 工作流运行记录 */
export interface RunItem {
  id: number | string;
  workflowId?: number | string;
  /** 1待运行 2运行中 3成功 4失败 */
  status?: number;
  startedAt?: string;
  finishedAt?: string;
  createTime?: string;
}

/** 运行节点级进度 */
export interface RunNodeItem {
  id: number | string;
  runId?: number | string;
  nodeId?: number | string;
  /** 1待运行 2运行中 3成功 4失败 */
  status?: number;
  outputMaterialId?: number | string;
  errorMsg?: string;
  startedAt?: string;
  finishedAt?: string;
}

/** 运行记录分页查询 */
export interface RunQuery extends PageRequestParams {
  workflowId?: number | string;
  status?: number;
}

/**
 * 生成请求（首轮生成 / 多轮调整共用；modelId 为模型库 ID，baseUrl/apiKey 后端配置）
 */
export interface GenerateRequest {
  /** 每次点击都要新的 requestId（后端幂等键 = materialId + requestId + 参数） */
  requestId?: string;
  skill: string;
  modelId: number | string;
  prompt?: string;
  negativePrompt?: string;
  refImages?: string[];
  size?: string;
  seed?: number;
  params?: Record<string, any>;
  /** 多轮调整时传入，首轮为空 */
  materialId?: number | string;
}
