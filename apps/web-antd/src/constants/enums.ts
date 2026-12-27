/**
 * 媒体平台枚举
 */
export enum Platform {
  ALIPAY = "alipay",
  BYTEDANCE = "bytedance",
  BYTEDANCE_STD = "bytedance_std",
  BYTEDANCE_UNIT = "bytedance_unit",
  HUAWEI = "huawei",
  JD = "jd",
  JDKJ = "jdkj", // 京东科技
  KUAKE = "kuake",
  OPPO = "oppo",
  VIVO = "vivo",
  VIVO_NEW = "vivo2.0",
  XMLY = "xmly",
  HONOR = "honor",
  KUAISHOU = "kuaishou",
  BAIDU = "baidu",
  NETEASE = "netease",
  JD_GYX = "jdgyx",
  TB = "tb",
  REDNOTE = "rednote",
  TB_UNION = "tb_union",
  QWEN = "qwen",
  CSJP = "csjp",
  NBY = "nubia",
  KARANG = "karang",
  JUNBO = "junbo",
  FOUR711 = "4711",
  UU = "uu_union",
  INTEYUN = "inteyun",
  GYXHW = "gyx_huawei",
  TBSG = "tb_shangou",
  GYXOPPO = "gyx_oppo",
  QUTOUTIAO = "qutoutiao",
  BAIDU_PACK = "baidu_pack",
  HUAWEI_STORE = "huawei_store",
  TENCENT = "tencent",
  DOUYIN = "douyin",
  MEITUAN = "meituan",
  OPPO_PUSH = "oppo_push",
  XIANYU = "xianyu",
  DY_DULIDUAN = "dy_duliduan",
  YOUKU = "youku",
  IZJIE = "izjie",
  RUIZHANG = "ruizhang",
  THREE_WATER = "three_water",
  KUAIZUANKE = "kuaizuanke",
  XIANYU_DHH = "xianyu_dhh",
  HUICHUAN = "huichuan",
  XIAOMI = "xiaomi",
  LONGYU = "long_yu",
  UBI = "ubi",
  TB_SHANGOU_ET = "tb_shangou_et",
  SOUL = "soul",
  VPH = "vph",
  TENCENT_MINI_APP = "tencent_mini_app",
  SOUL_DSP = "soul_dsp",
  CAINIAO = "cainiao",
  NJ_BYTEDANCE = "nj_bytedance",
  BAIDU_BOX = "baidu_box",
  TANGMING = "tangming",
  MLEQUN = "mlequn",
  // 自媒体点击处理
  APS = "aps",
  XYANW = "xyanw",
  DOTSDANCE= "dotsdance",
  IHYHS = "ihyhs",
  TAQU = "taqu"
}

/**
 * 创编媒体子类型：同一平台下的不同版本/产品线
 * 策略组按此区分存、查、筛选，避免同平台不同版本混在一起
 */
export enum SubType {
  /** VIVO 旧版 */
  VIVO = "vivo",
  /** VIVO 新版 */
  VIVO_NEW = "vivo2.0",
  /** 巨量引擎（标准/竞价） */
  BYTEDANCE = "bytedance",
  /** 巨量引擎-智擎 */
  BYTEDANCE_STD = "bytedance_std",
  /** 巨量引擎-全域 */
  BYTEDANCE_UNIT = "bytedance_unit",
  OPPO = "oppo",
  TENCENT = "tencent",
  HUAWEI_STORE = "huawei_store",
}

export enum RuleType {
  IMMEDIATELY = "immediately",
}

// 计划生成规则
export enum CampaignRuleKey {
  targeting = "targeting", // 定向包
  creative = "creative", // 创意
  title = "title", // 标题包
  custom = "custom", // 自定义
}

// 广告组生成规则
export enum AdGroupRuleKey {
  targeting = "targeting", // 定向包
  creative = "creative", // 创意
  title = "title", // 标题包
  custom = "custom", // 自定义
}

// 广告生成规则
export enum AdRuleKey {
  creative = "creative", // 创意
  title = "title", // 标题包
  custom = "custom", // 自定义
}

export enum DistributionMode {
  all = "all", // 全部
  avg = "avg", // 平均分配
  account = "account", // 账户分配
}
