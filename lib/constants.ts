// ============================================================
// 欧洲政策展台 v3.0 — 全局常量与多国注册表
// ============================================================

export const SITE_NAME = "欧洲政策展台";
export const SITE_DESCRIPTION = "欧洲各国政府官方政策中文指南，每日同步更新";
export const INDEX_PORTAL_URL = "https://deyuguantou-index.vercel.app";

export interface CountryMeta {
  code: string;
  name: string;
  nativeName: string;
  flag: string;
  tier: 0 | 1 | 2;
  lang: string;
  officialHint: string;
}

export const COUNTRIES: readonly CountryMeta[] = [
  {
    code: "EU",
    name: "欧盟通用",
    nativeName: "European Union",
    flag: "🇪🇺",
    tier: 0,
    lang: "en",
    officialHint: "EU Immigration Portal · Your Europe"
  },
  {
    code: "DE",
    name: "德国",
    nativeName: "Deutschland",
    flag: "🇩🇪",
    tier: 1,
    lang: "de",
    officialHint: "BAMF · 外交部 · DAAD · 柏林/汉堡外管局"
  },
  {
    code: "UK",
    name: "英国",
    nativeName: "United Kingdom",
    flag: "🇬🇧",
    tier: 1,
    lang: "en",
    officialHint: "GOV.UK Official Content API"
  },
  {
    code: "FR",
    name: "法国",
    nativeName: "France",
    flag: "🇫🇷",
    tier: 1,
    lang: "fr",
    officialHint: "Service-Public.fr · France-Visas"
  },
  {
    code: "NL",
    name: "荷兰",
    nativeName: "Nederland",
    flag: "🇳🇱",
    tier: 1,
    lang: "en",
    officialHint: "IND 移民局 · Government.nl"
  },
  {
    code: "ES",
    name: "西班牙",
    nativeName: "España",
    flag: "🇪🇸",
    tier: 2,
    lang: "es",
    officialHint: "西班牙移民部 · 外交部"
  },
  {
    code: "CH",
    name: "瑞士",
    nativeName: "Schweiz",
    flag: "🇨🇭",
    tier: 2,
    lang: "de",
    officialHint: "SEM 联邦移民秘书处 · ch.ch"
  },
  {
    code: "IT",
    name: "意大利",
    nativeName: "Italia",
    flag: "🇮🇹",
    tier: 2,
    lang: "it",
    officialHint: "外交部签证门户 · 内政部"
  },
  {
    code: "AT",
    name: "奥地利",
    nativeName: "Österreich",
    flag: "🇦🇹",
    tier: 2,
    lang: "de",
    officialHint: "migration.gv.at · oesterreich.gv.at"
  },
  {
    code: "IE",
    name: "爱尔兰",
    nativeName: "Ireland",
    flag: "🇮🇪",
    tier: 2,
    lang: "en",
    officialHint: "Irish Immigration · Citizens Information"
  },
  {
    code: "SE",
    name: "瑞典",
    nativeName: "Sverige",
    flag: "🇸🇪",
    tier: 2,
    lang: "en",
    officialHint: "Migrationsverket 瑞典移民局"
  }
] as const;

export const COUNTRY_MAP: Record<string, CountryMeta> = Object.fromEntries(
  COUNTRIES.map((c) => [c.code, c])
);

export function getCountryMeta(code?: string | null): CountryMeta {
  const key = (code || "DE").toUpperCase();
  return (
    COUNTRY_MAP[key] ?? {
      code: key,
      name: key,
      nativeName: key,
      flag: "🌍",
      tier: 2,
      lang: "en",
      officialHint: "官方来源"
    }
  );
}

// --- 地区层级（兼容欧盟 + 多国 + 存量德国层级） ---
export const REGION_LEVELS = ["欧盟", "国家级", "联邦", "州/省", "州", "市", "Landkreis"] as const;

// --- 德国各州（兼容 /jobs 与旧筛选） ---
export const GERMAN_STATES_DISPLAY: { label: string; value: string }[] = [
  { label: "巴登-符腾堡", value: "Baden-Württemberg" },
  { label: "巴伐利亚", value: "Bayern" },
  { label: "柏林", value: "Berlin" },
  { label: "勃兰登堡", value: "Brandenburg" },
  { label: "不来梅", value: "Bremen" },
  { label: "汉堡", value: "Hamburg" },
  { label: "黑森", value: "Hessen" },
  { label: "梅克伦堡-前波美拉尼亚", value: "Mecklenburg-Vorpommern" },
  { label: "下萨克森", value: "Niedersachsen" },
  { label: "北莱茵-威斯特法伦", value: "Nordrhein-Westfalen" },
  { label: "莱茵兰-普法尔茨", value: "Rheinland-Pfalz" },
  { label: "萨尔兰州", value: "Saarland" },
  { label: "萨克森", value: "Sachsen" },
  { label: "萨克森-安哈尔特", value: "Sachsen-Anhalt" },
  { label: "石勒苏益格-荷尔斯泰因", value: "Schleswig-Holstein" },
  { label: "图林根", value: "Thüringen" }
];

export const GERMAN_STATES: string[] = GERMAN_STATES_DISPLAY.map((s) => s.value);

export const STATE_CODE_MAP: Record<string, string> = {
  "Baden-Württemberg": "BW",
  Bayern: "BY",
  Berlin: "BE",
  Brandenburg: "BB",
  Bremen: "HB",
  Hamburg: "HH",
  Hessen: "HE",
  "Mecklenburg-Vorpommern": "MV",
  Niedersachsen: "NI",
  "Nordrhein-Westfalen": "NW",
  "Rheinland-Pfalz": "RP",
  Saarland: "SL",
  Sachsen: "SN",
  "Sachsen-Anhalt": "ST",
  "Schleswig-Holstein": "SH",
  Thüringen: "TH"
};

// --- 政策分类 ---
export const CATEGORIES = [
  { value: "居留与签证", label: "居留与签证", icon: "🛂", short: "签证居留" },
  { value: "工作与蓝卡", label: "工作与蓝卡", icon: "💼", short: "工作蓝卡" },
  { value: "留学与大学", label: "留学与大学", icon: "🎓", short: "留学大学" },
  { value: "入籍与长期居留", label: "入籍与长期居留", icon: "🏡", short: "永居入籍" },
  { value: "税务与社保", label: "税务与社保", icon: "🧾", short: "税务社保" },
  { value: "医保与保险", label: "医保与保险", icon: "🏥", short: "医保保险" },
  { value: "家庭与福利", label: "家庭与福利", icon: "👨‍👩‍👧", short: "家庭福利" },
  { value: "交通与驾照", label: "交通与驾照", icon: "🚗", short: "交通驾照" },
  { value: "生活行政", label: "生活行政", icon: "📬", short: "生活行政" },
  { value: "宠物与犬税", label: "宠物与犬税", icon: "🐾", short: "宠物犬税" },
  { value: "其他", label: "其他", icon: "📌", short: "其他" }
] as const;

// --- 适用人群标签 ---
export const TARGET_GROUPS = [
  "计划赴欧",
  "留学生",
  "求职者",
  "工作签人群",
  "蓝卡人群",
  "自雇人士",
  "华人家庭",
  "新移民",
  "永居与入籍",
  "车主",
  "宠物主人"
] as const;

// --- 场景向导：目的映射到分类 ---
export const WIZARD_INTENTS = [
  { id: "study", label: "留学读研", icon: "🎓", categories: ["留学与大学", "居留与签证"] },
  { id: "work", label: "工作 / 蓝卡 / 找工", icon: "💼", categories: ["工作与蓝卡", "居留与签证"] },
  { id: "pr", label: "永居 / 入籍", icon: "🏡", categories: ["入籍与长期居留", "居留与签证"] },
  { id: "family", label: "家属团聚 / 育儿", icon: "👨‍👩‍👧", categories: ["家庭与福利", "居留与签证"] },
  { id: "tax", label: "报税 / 医保 / 社保", icon: "🧾", categories: ["税务与社保", "医保与保险"] },
  { id: "life", label: "落户 / 驾照 / 养宠", icon: "📬", categories: ["生活行政", "交通与驾照", "宠物与犬税"] }
] as const;

// --- 华人特有招聘标签（保留 /jobs 兼容） ---
export const JOB_TAGS = [
  { value: "需要中文", label: "需要中文" },
  { value: "留学生适合", label: "留学生适合" },
  { value: "远程办公", label: "远程办公" },
  { value: "无语言要求", label: "无语言要求" }
] as const;

export const WORK_TYPES = [
  { value: "全职", label: "全职", arbeitszeit: "vz" },
  { value: "兼职", label: "兼职", arbeitszeit: "tz" },
  { value: "远程", label: "远程", arbeitszeit: "ho" },
  { value: "迷你岗", label: "迷你岗", arbeitszeit: "mj" },
  { value: "实习", label: "实习", arbeitszeit: "aa" }
] as const;

export const WORK_TYPE_FROM_API: Record<string, string> = {
  vz: "全职",
  tz: "兼职",
  ho: "远程",
  mj: "迷你岗",
  aa: "实习"
};

// --- 兼容旧后台枚举 ---
export type RiskLevel = "low" | "medium" | "high";

export const RISK_CONFIG: Record<RiskLevel, { label: string; tone: string; border: string }> = {
  low: {
    label: "低风险",
    tone: "bg-stone-100 text-sub border-line",
    border: "border-l-stone-400"
  },
  medium: {
    label: "中风险",
    tone: "bg-policy-gold-soft text-policy-gold border-amber-200",
    border: "border-l-policy-gold"
  },
  high: {
    label: "高风险",
    tone: "bg-policy-red-soft text-policy-red border-red-200",
    border: "border-l-policy-red"
  }
};

export const REGIONS = {
  federalLabel: "联邦",
  states: [...GERMAN_STATES],
  cities: ["Berlin", "München", "Hamburg", "Köln", "Stuttgart", "Frankfurt am Main"]
};

export type PolicyStatus = "draft" | "published" | "unpublished" | "expired";

export const STATUS_CONFIG: Record<PolicyStatus, { label: string; tone: string }> = {
  draft: { label: "草稿", tone: "bg-stone-100 text-sub" },
  published: { label: "已发布", tone: "bg-policy-green-soft text-policy-green" },
  unpublished: { label: "已下架", tone: "bg-stone-100 text-sub" },
  expired: { label: "已过期", tone: "bg-policy-red-soft text-policy-red" }
};

export const LEGAL_DISCLAIMER =
  "本站由官方公开文件经 AI 每日同步翻译整理，仅供参考，不构成法律、移民或税务个案建议。办理前请点击原链以各国政府官网最新说明为准。";

export const BA_API_BASE = "https://rest.arbeitsagentur.de/jobboerse/jobsuche-service/pc/v4";
export const BA_API_KEY = "jobboerse-jobsuche";
