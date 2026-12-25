// ============================================================
// 欧洲政策展台 v3.0 — 核心数据类型定义
// ============================================================

export type RegionLevelV2 = "欧盟" | "国家级" | "联邦" | "州/省" | "州" | "市" | "Landkreis";
export type PolicyLifecycleStatus = "pending" | "published" | "archived" | "error";

export interface PolicyGlossaryItem {
  term: string;
  zh: string;
  note?: string;
}

export interface PolicyV2 {
  id: string;
  serviceKey: string;
  slug: string;

  // 国家与语种
  countryCode: string;
  sourceLang: string;

  // 标题与摘要
  titleZh: string;
  titleDe: string;
  titleOrig: string;
  summaryZh: string;

  // 结构化办事指南
  requirementsZh: string[];
  feesZh: string;
  durationZh: string;
  stepsZh: string[];
  glossaryZh: PolicyGlossaryItem[];

  // 分类与地域
  regionLevel: RegionLevelV2;
  regionName: string;
  category: string;
  tags: string[];
  targetGroups: string[];

  // 来源
  publisher: string;
  sourceUrl: string;
  sourceName: string;

  // 翻译与生命周期
  translated: boolean;
  translatedAt?: string;
  status: PolicyLifecycleStatus;
  isActive: boolean;
  missCount: number;
  officialUpdatedAt?: string;
  changeSummaryZh: string;

  // 变更检测与统计
  contentHash?: string;
  lastFetchedAt: string;
  lastCheckedAt?: string;
  viewCount: number;

  createdAt: string;
  updatedAt: string;
}

export interface PolicyRevision {
  id: string;
  policyId: string;
  countryCode: string;
  policySlug: string;
  policyTitleZh: string;
  changeType: "created" | "updated" | "archived" | "restored";
  changeSummaryZh: string;
  detectedAt: string;
}

export interface SyncRunSummary {
  id: string;
  startedAt: string;
  finishedAt?: string;
  status: "running" | "completed" | "partial" | "failed";
  countries: string[];
  checkedCount: number;
  createdCount: number;
  updatedCount: number;
  archivedCount: number;
  translatedCount: number;
  errorCount: number;
}

export interface PortalStats {
  totalPolicies: number;
  activeCountries: number;
  recentChanges7d: number;
  countryCounts: Record<string, number>;
  categoryCounts: Record<string, number>;
  latestSync?: SyncRunSummary;
}

export interface JobV2 {
  refnr: string;
  titleDe: string;
  titleZh?: string;
  briefZh?: string;
  descriptionDe?: string;
  descriptionZh?: string;
  employer: string;
  city: string;
  stateCode: string;
  workType: string[];
  isLimited: boolean;
  entryDate?: string;
  tags: string[];
  sourceUrl: string;
  publishedAt?: string;
  isActive: boolean;
  translated: boolean;
  translatedAt?: string;
  syncedAt: string;
  createdAt: string;
  updatedAt: string;
}

export interface PolicyFiltersV2 {
  countryCode?: string;
  regionLevel?: string;
  regionName?: string;
  category?: string;
  categories?: string[];
  tags?: string[];
  targetGroup?: string;
  hasGuide?: boolean;
  includeArchived?: boolean;
  sort?: "updated_at" | "last_fetched" | "published_at" | "view_count";
  page?: number;
  pageSize?: number;
  query?: string;
}

export interface JobFiltersV2 {
  city?: string;
  stateCode?: string;
  workType?: string[];
  tags?: string[];
  page?: number;
  pageSize?: number;
  query?: string;
}

export interface PolicyListResultV2 {
  data: PolicyV2[];
  total: number;
  page: number;
  pageSize: number;
}

export interface JobListResultV2 {
  data: JobV2[];
  total: number;
  page: number;
  pageSize: number;
}
