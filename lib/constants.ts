// ============================================================
// 欧洲政策展台 v3.1 — 全局常量、17国分组注册表与人生路径定义
// ============================================================

export const SITE_NAME = "欧洲政策展台";
export const SITE_DESCRIPTION = "17国政府官方政策中文办事手册，每日自动同步";
export const INDEX_PORTAL_URL = "https://deyuguantou-index.vercel.app";

export type EuropeSubregion = "eu" | "dach" | "west" | "nordic" | "south_east";

export interface CountryMeta {
  code: string;
  name: string;
  nativeName: string;
  flag: string;
  tier: 0 | 1 | 2;
  regionGroup: EuropeSubregion;
  lang: string;
  officialHint: string;
}

export const EUROPE_SUBREGIONS: { id: EuropeSubregion; label: string }[] = [
  { id: "dach", label: "德语区" },
  { id: "west", label: "西欧与英爱" },
  { id: "nordic", label: "北欧四国" },
  { id: "south_east", label: "南欧与中东欧" },
  { id: "eu", label: "欧盟通用" }
];

export const COUNTRIES: readonly CountryMeta[] = [
  {
    code: "EU",
    name: "欧盟通用",
    nativeName: "European Union",
    flag: "🇪🇺",
    tier: 0,
    regionGroup: "eu",
    lang: "en",
    officialHint: "Your Europe · 欧盟委员会官方规则"
  },
  {
    code: "DE",
    name: "德国",
    nativeName: "Deutschland",
    flag: "🇩🇪",
    tier: 1,
    regionGroup: "dach",
    lang: "de",
    officialHint: "BAMF · 外交部 · DAAD · 家庭/卫生/财政/交通部 · 柏林/汉堡外管局"
  },
  {
    code: "CH",
    name: "瑞士",
    nativeName: "Schweiz",
    flag: "🇨🇭",
    tier: 1,
    regionGroup: "dach",
    lang: "de",
    officialHint: "瑞士联邦门户 ch.ch（居留/税务/医保/住房/驾照）"
  },
  {
    code: "AT",
    name: "奥地利",
    nativeName: "Österreich",
    flag: "🇦🇹",
    tier: 1,
    regionGroup: "dach",
    lang: "de",
    officialHint: "oesterreich.gv.at · migration.gv.at 红白红卡"
  },
  {
    code: "UK",
    name: "英国",
    nativeName: "United Kingdom",
    flag: "🇬🇧",
    tier: 1,
    regionGroup: "west",
    lang: "en",
    officialHint: "GOV.UK 官方 API（UKVI / HMRC / DVLA）· NHS"
  },
  {
    code: "FR",
    name: "法国",
    nativeName: "France",
    flag: "🇫🇷",
    tier: 1,
    regionGroup: "west",
    lang: "fr",
    officialHint: "法国政府公共服务总网 Service-Public.gouv.fr"
  },
  {
    code: "NL",
    name: "荷兰",
    nativeName: "Nederland",
    flag: "🇳🇱",
    tier: 1,
    regionGroup: "west",
    lang: "en",
    officialHint: "IND 移民局 · 荷兰中央政府 Government.nl · NVWA"
  },
  {
    code: "IE",
    name: "爱尔兰",
    nativeName: "Ireland",
    flag: "🇮🇪",
    tier: 1,
    regionGroup: "west",
    lang: "en",
    officialHint: "爱尔兰官方公民信息网 Citizens Information"
  },
  {
    code: "BE",
    name: "比利时",
    nativeName: "België / Belgique",
    flag: "🇧🇪",
    tier: 1,
    regionGroup: "west",
    lang: "en",
    officialHint: "布鲁塞尔外籍事务署 · 弗拉芒政府 · 联邦外交部"
  },
  {
    code: "SE",
    name: "瑞典",
    nativeName: "Sverige",
    flag: "🇸🇪",
    tier: 1,
    regionGroup: "nordic",
    lang: "en",
    officialHint: "Migrationsverket 移民局 · Skatteverket 税务局 · 社保/交通局"
  },
  {
    code: "FI",
    name: "芬兰",
    nativeName: "Suomi",
    flag: "🇫🇮",
    tier: 1,
    regionGroup: "nordic",
    lang: "en",
    officialHint: "InfoFinland 官方综合指南 · Migri 芬兰移民局"
  },
  {
    code: "DK",
    name: "丹麦",
    nativeName: "Danmark",
    flag: "🇩🇰",
    tier: 1,
    regionGroup: "nordic",
    lang: "en",
    officialHint: "丹麦国家门户 Life in Denmark (borger.dk)"
  },
  {
    code: "NO",
    name: "挪威",
    nativeName: "Norge",
    flag: "🇳🇴",
    tier: 1,
    regionGroup: "nordic",
    lang: "en",
    officialHint: "UDI 移民局 · Skatteetaten 税务局 · Helsenorge 医保"
  },
  {
    code: "ES",
    name: "西班牙",
    nativeName: "España",
    flag: "🇪🇸",
    tier: 1,
    regionGroup: "south_east",
    lang: "en",
    officialHint: "西班牙政府公共行政门户 Administración"
  },
  {
    code: "IT",
    name: "意大利",
    nativeName: "Italia",
    flag: "🇮🇹",
    tier: 1,
    regionGroup: "south_east",
    lang: "en",
    officialHint: "国家警察局移民司 · 税务局 · INPS 社保 · EURAXESS"
  },
  {
    code: "PT",
    name: "葡萄牙",
    nativeName: "Portugal",
    flag: "🇵🇹",
    tier: 1,
    regionGroup: "south_east",
    lang: "en",
    officialHint: "葡萄牙官方外籍落地门户 EURAXESS Portugal"
  },
  {
    code: "PL",
    name: "波兰",
    nativeName: "Polska",
    flag: "🇵🇱",
    tier: 1,
    regionGroup: "south_east",
    lang: "en",
    officialHint: "波兰官方落地门户 EURAXESS Poland · NAWA 教育部"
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
      regionGroup: "eu",
      lang: "en",
      officialHint: "官方来源"
    }
  );
}

// --- 地区层级 ---
export const REGION_LEVELS = ["欧盟", "国家级", "联邦", "州/省", "州", "市", "Landkreis"] as const;

// --- 德国各州（兼容 /jobs） ---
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

export const WIZARD_INTENTS = [
  { id: "study", label: "留学读研", icon: "🎓", categories: ["留学与大学", "居留与签证"] },
  { id: "work", label: "工作 / 蓝卡 / 找工", icon: "💼", categories: ["工作与蓝卡", "居留与签证"] },
  { id: "pr", label: "永居 / 入籍", icon: "🏡", categories: ["入籍与长期居留", "居留与签证"] },
  { id: "family", label: "家属团聚 / 育儿", icon: "👨‍👩‍👧", categories: ["家庭与福利", "居留与签证"] },
  { id: "tax", label: "报税 / 医保 / 社保", icon: "🧾", categories: ["税务与社保", "医保与保险"] },
  { id: "life", label: "落户 / 驾照 / 养宠", icon: "🚗", categories: ["交通与驾照", "生活行政", "宠物与犬税"] }
] as const;

// --- 4 大人生场景路径包（提升复访与留存） ---
export const LIFE_JOURNEYS = [
  {
    id: "study-abroad",
    icon: "🎓",
    title: "赴欧留学全流程",
    desc: "学签入境 → 注册落户与医保 → 学生打工 → 毕业找工签",
    tone: "bg-policy-blue-soft text-policy-blue",
    href: "/policies?category=%E7%95%99%E5%AD%A6%E4%B8%8E%E5%A4%A7%E5%AD%A6",
    categories: ["留学与大学", "居留与签证", "医保与保险"]
  },
  {
    id: "work-relocate",
    icon: "💼",
    title: "拿 Offer 赴欧工作",
    desc: "工签与欧盟蓝卡 → 税号与退税 → 租房 → 永居入籍",
    tone: "bg-policy-green-soft text-policy-green",
    href: "/policies?category=%E5%B7%A5%E4%BD%9C%E4%B8%8E%E8%93%9D%E5%8D%A1",
    categories: ["工作与蓝卡", "税务与社保", "入籍与长期居留"]
  },
  {
    id: "family-settle",
    icon: "👨‍👩‍👧",
    title: "安家育儿与福利",
    desc: "配偶家庭团聚 → 产假育儿津贴 → 公立医保 → 购房租房",
    tone: "bg-policy-gold-soft text-policy-gold",
    href: "/policies?category=%E5%AE%B6%E5%BA%AD%E4%B8%8E%E7%A6%8F%E5%88%A9",
    categories: ["家庭与福利", "医保与保险", "生活行政"]
  },
  {
    id: "drive-pet",
    icon: "🚗",
    title: "开车换驾照与带宠赴欧",
    desc: "非欧盟驾照换领 → 车辆上牌保险 → 宠物护照入境与犬税",
    tone: "bg-policy-red-soft text-policy-red",
    href: "/policies?category=%E4%BA%A4%E9%80%9A%E4%B8%8E%E9%A9%BE%E7%85%A7",
    categories: ["交通与驾照", "宠物与犬税"]
  }
] as const;

// --- 国家页 4 阶段落地时间轴 ---
export const LANDING_STAGES = [
  {
    step: "01",
    title: "出发前 · 签证与入境准备",
    desc: "签证类型、工作许可、学签与带宠入境检疫",
    categories: ["居留与签证", "工作与蓝卡", "留学与大学", "宠物与犬税"]
  },
  {
    step: "02",
    title: "落地首月 · 落户、医保与税号",
    desc: "市政登记、银行开户、租房押金与强制医疗保险",
    categories: ["生活行政", "医保与保险"]
  },
  {
    step: "03",
    title: "稳定生活 · 报税、驾照与家庭福利",
    desc: "年度退税、社保养老、外国驾照换领与育儿补贴",
    categories: ["税务与社保", "交通与驾照", "家庭与福利"]
  },
  {
    step: "04",
    title: "长期扎根 · 永居与入籍",
    desc: "长居/永居年限、语言融入与入籍归化条件",
    categories: ["入籍与长期居留"]
  }
] as const;

// --- 招聘兼容常量 ---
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
  "本站由各国政府官方公开文件经 AI 每日同步翻译整理，免费开放供查询参考，不构成法律、移民或税务个案建议。办理前请点击原链以官网最新说明为准。";

export const BA_API_BASE = "https://rest.arbeitsagentur.de/jobboerse/jobsuche-service/pc/v4";
export const BA_API_KEY = "jobboerse-jobsuche";
