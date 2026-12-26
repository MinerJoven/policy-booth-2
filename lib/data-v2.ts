// ============================================================
// 欧洲政策展台 v3.0 — 统一数据访问层
// 仅读已翻译且通过校验的 policy_pages + policy_revisions + policy_sync_runs
// ============================================================

import type {
  JobFiltersV2,
  JobListResultV2,
  JobV2,
  PolicyFiltersV2,
  PolicyGlossaryItem,
  PolicyListResultV2,
  PolicyRevision,
  PolicyV2,
  PortalStats,
  SyncRunSummary
} from "@/lib/types-v2";
import {
  getSupabasePublishableKey,
  getSupabaseSecretKey,
  getSupabaseUrl,
  getV2JobsTableName,
  getV2PolicyTableName
} from "@/lib/supabase-config";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { toPositiveInt } from "@/lib/utils";

let publicClient: SupabaseClient | null = null;
let adminClient: SupabaseClient | null = null;

function getPublicClient(): SupabaseClient | null {
  const url = getSupabaseUrl();
  const key = getSupabasePublishableKey();
  if (!url || !key) return null;
  if (!publicClient) {
    publicClient = createClient(url, key, {
      auth: { persistSession: false, autoRefreshToken: false }
    });
  }
  return publicClient;
}

export function getServiceClient(): SupabaseClient | null {
  const url = getSupabaseUrl();
  const key = getSupabaseSecretKey();
  if (!url || !key) return null;
  if (!adminClient) {
    adminClient = createClient(url, key, {
      auth: { persistSession: false, autoRefreshToken: false }
    });
  }
  return adminClient;
}

// 转义 PostgREST .or() 过滤语句里的危险符号，避免用户输入逗号/括号报错
function sanitizeFilterQuery(raw: string): string {
  return raw
    .trim()
    .replace(/[,()\\"'%*_]/g, " ")
    .replace(/\s+/g, " ")
    .slice(0, 80);
}

type PolicyPageRow = {
  id: string;
  service_key: string;
  slug: string;
  country_code?: string | null;
  source_lang?: string | null;
  title_zh: string;
  title_de: string;
  title_orig?: string | null;
  summary_zh: string;
  requirements_zh: unknown;
  fees_zh: string | null;
  duration_zh: string | null;
  steps_zh: unknown;
  glossary_zh?: unknown;
  region_level: string;
  region_name: string;
  category: string;
  tags: string[] | null;
  target_groups?: string[] | null;
  publisher: string;
  source_url: string;
  source_name: string;
  translated: boolean;
  translated_at: string | null;
  status?: string | null;
  is_active?: boolean | null;
  miss_count?: number | null;
  official_updated_at?: string | null;
  change_summary_zh?: string | null;
  content_hash: string | null;
  last_fetched_at: string;
  last_checked_at?: string | null;
  view_count: number | null;
  created_at: string;
  updated_at: string;
};

type JobRow = {
  refnr: string;
  title_de: string;
  title_zh: string | null;
  brief_zh: string | null;
  description_de?: string | null;
  description_zh?: string | null;
  employer: string;
  city: string;
  state_code: string;
  work_type: string[] | null;
  is_limited: boolean;
  entry_date: string | null;
  tags: string[] | null;
  source_url: string;
  published_at: string | null;
  is_active: boolean;
  translated: boolean;
  translated_at: string | null;
  synced_at: string;
  created_at: string;
  updated_at: string;
};

type RevisionRow = {
  id: string;
  policy_id: string;
  country_code: string;
  policy_slug: string;
  policy_title_zh: string;
  change_type: PolicyRevision["changeType"];
  change_summary_zh: string;
  detected_at: string;
};

type SyncRunRow = {
  id: string;
  started_at: string;
  finished_at: string | null;
  status: SyncRunSummary["status"];
  countries: string[] | null;
  checked_count: number;
  created_count: number;
  updated_count: number;
  archived_count: number;
  translated_count: number;
  error_count: number;
};

function parseStringArray(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value.map((v) => String(v ?? "").trim()).filter(Boolean);
}

function parseGlossary(value: unknown): PolicyGlossaryItem[] {
  if (!Array.isArray(value)) return [];
  return value
    .map((item) => {
      if (!item || typeof item !== "object") return null;
      const rec = item as Record<string, unknown>;
      const term = String(rec.term ?? "").trim();
      const zh = String(rec.zh ?? "").trim();
      const note = String(rec.note ?? "").trim();
      if (!term || !zh) return null;
      return { term, zh, note: note || undefined } as PolicyGlossaryItem;
    })
    .filter((x): x is PolicyGlossaryItem => Boolean(x));
}

function rowToPolicyV2(r: PolicyPageRow): PolicyV2 {
  const titleOrig = (r.title_orig && r.title_orig.trim()) || r.title_de;
  return {
    id: r.id,
    serviceKey: r.service_key,
    slug: r.slug,
    countryCode: (r.country_code || "DE").toUpperCase(),
    sourceLang: r.source_lang || "de",
    titleZh: r.title_zh,
    titleDe: r.title_de,
    titleOrig,
    summaryZh: r.summary_zh,
    requirementsZh: parseStringArray(r.requirements_zh),
    feesZh: (r.fees_zh ?? "").trim(),
    durationZh: (r.duration_zh ?? "").trim(),
    stepsZh: parseStringArray(r.steps_zh),
    glossaryZh: parseGlossary(r.glossary_zh),
    regionLevel: r.region_level as PolicyV2["regionLevel"],
    regionName: r.region_name,
    category: r.category,
    tags: r.tags ?? [],
    targetGroups: r.target_groups ?? [],
    publisher: r.publisher,
    sourceUrl: r.source_url,
    sourceName: r.source_name,
    translated: Boolean(r.translated),
    translatedAt: r.translated_at ?? undefined,
    status: (r.status as PolicyV2["status"]) || (r.translated ? "published" : "pending"),
    isActive: r.is_active !== false,
    missCount: r.miss_count ?? 0,
    officialUpdatedAt: r.official_updated_at ?? undefined,
    changeSummaryZh: (r.change_summary_zh ?? "").trim(),
    contentHash: r.content_hash ?? undefined,
    lastFetchedAt: r.last_fetched_at,
    lastCheckedAt: r.last_checked_at ?? undefined,
    viewCount: r.view_count ?? 0,
    createdAt: r.created_at,
    updatedAt: r.updated_at
  };
}

function rowToJobV2(r: JobRow): JobV2 {
  return {
    refnr: r.refnr,
    titleDe: r.title_de,
    titleZh: r.title_zh ?? undefined,
    briefZh: r.brief_zh ?? undefined,
    descriptionDe: r.description_de ?? undefined,
    descriptionZh: r.description_zh ?? undefined,
    employer: r.employer,
    city: r.city,
    stateCode: r.state_code,
    workType: r.work_type ?? [],
    isLimited: r.is_limited,
    entryDate: r.entry_date ?? undefined,
    tags: r.tags ?? [],
    sourceUrl: r.source_url,
    publishedAt: r.published_at ?? undefined,
    isActive: r.is_active,
    translated: r.translated,
    translatedAt: r.translated_at ?? undefined,
    syncedAt: r.synced_at,
    createdAt: r.created_at,
    updatedAt: r.updated_at
  };
}

function rowToRevision(r: RevisionRow): PolicyRevision {
  return {
    id: r.id,
    policyId: r.policy_id,
    countryCode: (r.country_code || "DE").toUpperCase(),
    policySlug: r.policy_slug,
    policyTitleZh: r.policy_title_zh,
    changeType: r.change_type,
    changeSummaryZh: r.change_summary_zh,
    detectedAt: r.detected_at
  };
}

function rowToSyncRun(r: SyncRunRow): SyncRunSummary {
  return {
    id: r.id,
    startedAt: r.started_at,
    finishedAt: r.finished_at ?? undefined,
    status: r.status,
    countries: r.countries ?? [],
    checkedCount: r.checked_count ?? 0,
    createdCount: r.created_count ?? 0,
    updatedCount: r.updated_count ?? 0,
    archivedCount: r.archived_count ?? 0,
    translatedCount: r.translated_count ?? 0,
    errorCount: r.error_count ?? 0
  };
}

// --- Policy Queries ---

export async function listPoliciesData(
  filters: PolicyFiltersV2 = {},
  options?: { includeUntranslated?: boolean }
): Promise<PolicyListResultV2> {
  const client = getPublicClient();
  const page = Math.max(1, filters.page ?? 1);
  const pageSize = Math.min(100, Math.max(1, filters.pageSize ?? 20));

  if (!client) {
    return { data: [], total: 0, page, pageSize };
  }

  try {
    let query = client.from(getV2PolicyTableName()).select("*", { count: "exact" });

    if (!options?.includeUntranslated) {
      query = query.eq("translated", true);
    }
    if (!filters.includeArchived) {
      query = query.eq("is_active", true).eq("status", "published");
    }

    if (filters.countryCode) {
      query = query.eq("country_code", filters.countryCode.toUpperCase());
    }
    if (filters.category) {
      query = query.eq("category", filters.category);
    } else if (filters.categories?.length) {
      query = query.in("category", filters.categories);
    }
    if (filters.regionLevel) {
      query = query.eq("region_level", filters.regionLevel);
    }
    if (filters.regionName) {
      query = query.eq("region_name", filters.regionName);
    }
    if (filters.tags?.length) {
      query = query.overlaps("tags", filters.tags);
    }
    if (filters.targetGroup) {
      query = query.or(
        `target_groups.cs.{${sanitizeFilterQuery(filters.targetGroup)}},tags.cs.{${sanitizeFilterQuery(filters.targetGroup)}}`
      );
    }
    if (filters.hasGuide) {
      query = query.neq("fees_zh", "");
    }

    if (filters.query) {
      const q = sanitizeFilterQuery(filters.query);
      if (q) {
        query = query.or(
          `title_zh.ilike.%${q}%,title_orig.ilike.%${q}%,title_de.ilike.%${q}%,summary_zh.ilike.%${q}%,publisher.ilike.%${q}%,region_name.ilike.%${q}%`
        );
      }
    }

    if (filters.sort === "view_count") {
      query = query.order("view_count", { ascending: false }).order("updated_at", { ascending: false });
    } else if (filters.sort === "last_fetched") {
      query = query.order("last_fetched_at", { ascending: false });
    } else {
      query = query.order("updated_at", { ascending: false });
    }

    const from = (page - 1) * pageSize;
    query = query.range(from, from + pageSize - 1);

    const { data, error, count } = await query;
    if (error) throw error;

    return {
      data: ((data ?? []) as PolicyPageRow[]).map(rowToPolicyV2),
      total: count ?? 0,
      page,
      pageSize
    };
  } catch {
    return { data: [], total: 0, page, pageSize };
  }
}

export async function getPolicyBySlugData(slug: string): Promise<PolicyV2 | null> {
  const client = getPublicClient();
  if (!client) return null;
  try {
    const { data, error } = await client
      .from(getV2PolicyTableName())
      .select("*")
      .eq("slug", slug)
      .eq("translated", true)
      .maybeSingle();
    if (error || !data) return null;
    return rowToPolicyV2(data as PolicyPageRow);
  } catch {
    return null;
  }
}

export async function getPolicyByIdData(id: string): Promise<PolicyV2 | null> {
  const client = getPublicClient();
  if (!client) return null;
  try {
    const { data, error } = await client
      .from(getV2PolicyTableName())
      .select("*")
      .eq("id", id)
      .maybeSingle();
    if (error || !data) return null;
    return rowToPolicyV2(data as PolicyPageRow);
  } catch {
    return null;
  }
}

export async function getPoliciesByIdsData(ids: string[]): Promise<PolicyV2[]> {
  const client = getPublicClient();
  if (!client || ids.length === 0) return [];
  try {
    const { data, error } = await client
      .from(getV2PolicyTableName())
      .select("*")
      .in("id", ids.slice(0, 100))
      .eq("translated", true);
    if (error || !data) return [];
    return (data as PolicyPageRow[]).map(rowToPolicyV2);
  } catch {
    return [];
  }
}

export async function getRelatedPoliciesData(policy: PolicyV2, limit = 3): Promise<PolicyV2[]> {
  const client = getPublicClient();
  if (!client) return [];
  try {
    const { data } = await client
      .from(getV2PolicyTableName())
      .select("*")
      .eq("translated", true)
      .eq("is_active", true)
      .eq("status", "published")
      .eq("country_code", policy.countryCode)
      .eq("category", policy.category)
      .neq("id", policy.id)
      .order("updated_at", { ascending: false })
      .limit(limit);
    return ((data ?? []) as PolicyPageRow[]).map(rowToPolicyV2);
  } catch {
    return [];
  }
}

export async function getPortalStatsData(): Promise<PortalStats> {
  const client = getPublicClient();
  const empty: PortalStats = {
    totalPolicies: 0,
    activeCountries: 0,
    recentChanges7d: 0,
    countryCounts: {},
    categoryCounts: {}
  };
  if (!client) return empty;

  try {
    const since7d = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString();
    const [policiesRes, revisionsRes, syncRes] = await Promise.all([
      client
        .from(getV2PolicyTableName())
        .select("country_code, category")
        .eq("translated", true)
        .eq("is_active", true)
        .eq("status", "published")
        .limit(5000),
      client
        .from("policy_revisions")
        .select("id", { count: "exact", head: true })
        .gte("detected_at", since7d),
      client
        .from("policy_sync_runs")
        .select("*")
        .order("started_at", { ascending: false })
        .limit(1)
    ]);

    const countryCounts: Record<string, number> = {};
    const categoryCounts: Record<string, number> = {};
    const rows = (policiesRes.data ?? []) as { country_code?: string; category?: string }[];
    for (const row of rows) {
      const cc = (row.country_code || "DE").toUpperCase();
      countryCounts[cc] = (countryCounts[cc] ?? 0) + 1;
      if (row.category) {
        categoryCounts[row.category] = (categoryCounts[row.category] ?? 0) + 1;
      }
    }

    const latestRun = syncRes.data?.[0] ? rowToSyncRun(syncRes.data[0] as SyncRunRow) : undefined;

    return {
      totalPolicies: rows.length,
      activeCountries: Object.keys(countryCounts).length,
      recentChanges7d: revisionsRes.count ?? 0,
      countryCounts,
      categoryCounts,
      latestSync: latestRun
    };
  } catch {
    return empty;
  }
}

export async function listRevisionsData(options?: {
  countryCode?: string;
  limit?: number;
}): Promise<PolicyRevision[]> {
  const client = getPublicClient();
  if (!client) return [];
  try {
    let q = client
      .from("policy_revisions")
      .select("*")
      .order("detected_at", { ascending: false })
      .limit(options?.limit ?? 40);
    if (options?.countryCode) {
      q = q.eq("country_code", options.countryCode.toUpperCase());
    }
    const { data, error } = await q;
    if (error || !data) return [];
    return (data as RevisionRow[]).map(rowToRevision);
  } catch {
    return [];
  }
}

export async function listRecentSyncRunsData(limit = 5): Promise<SyncRunSummary[]> {
  const client = getPublicClient();
  if (!client) return [];
  try {
    const { data, error } = await client
      .from("policy_sync_runs")
      .select("*")
      .order("started_at", { ascending: false })
      .limit(limit);
    if (error || !data) return [];
    return (data as SyncRunRow[]).map(rowToSyncRun);
  } catch {
    return [];
  }
}

export async function getComparePoliciesData(
  countries: string[],
  category: string,
  keyword?: string
): Promise<Record<string, PolicyV2[]>> {
  const client = getPublicClient();
  const grouped: Record<string, PolicyV2[]> = {};
  countries.forEach((c) => {
    grouped[c.toUpperCase()] = [];
  });
  if (!client || countries.length === 0) return grouped;

  try {
    let q = client
      .from(getV2PolicyTableName())
      .select("*")
      .eq("translated", true)
      .eq("is_active", true)
      .eq("status", "published")
      .in(
        "country_code",
        countries.map((c) => c.toUpperCase())
      )
      .order("updated_at", { ascending: false })
      .limit(240);

    if (category) {
      q = q.eq("category", category);
    }
    if (keyword) {
      const safe = sanitizeFilterQuery(keyword);
      if (safe) {
        q = q.or(
          `title_zh.ilike.%${safe}%,title_orig.ilike.%${safe}%,summary_zh.ilike.%${safe}%`
        );
      }
    }

    const { data } = await q;
    for (const row of (data ?? []) as PolicyPageRow[]) {
      const p = rowToPolicyV2(row);
      if (!grouped[p.countryCode]) grouped[p.countryCode] = [];
      if (grouped[p.countryCode].length < 10) {
        grouped[p.countryCode].push(p);
      }
    }
    return grouped;
  } catch {
    return grouped;
  }
}

export interface CountryOverviewData {
  policies: PolicyV2[];
  total: number;
  categoryCounts: Record<string, number>;
  latestCheckedAt?: string;
}

export async function getCountryOverviewData(countryCode: string): Promise<CountryOverviewData> {
  const client = getPublicClient();
  const empty: CountryOverviewData = { policies: [], total: 0, categoryCounts: {} };
  if (!client) return empty;

  try {
    const code = countryCode.toUpperCase();
    const { data, error } = await client
      .from(getV2PolicyTableName())
      .select("*")
      .eq("translated", true)
      .eq("is_active", true)
      .eq("status", "published")
      .eq("country_code", code)
      .order("updated_at", { ascending: false })
      .limit(400);

    if (error || !data) return empty;

    const policies = (data as PolicyPageRow[]).map(rowToPolicyV2);
    const categoryCounts: Record<string, number> = {};
    let latestCheckedAt: string | undefined;

    for (const p of policies) {
      categoryCounts[p.category] = (categoryCounts[p.category] ?? 0) + 1;
      const ts = p.lastCheckedAt || p.lastFetchedAt;
      if (ts && (!latestCheckedAt || ts > latestCheckedAt)) {
        latestCheckedAt = ts;
      }
    }

    return {
      policies,
      total: policies.length,
      categoryCounts,
      latestCheckedAt
    };
  } catch {
    return empty;
  }
}

export async function getCategoryStatsData(countryCode?: string): Promise<Record<string, number>> {
  const client = getPublicClient();
  if (!client) return {};
  try {
    let q = client
      .from(getV2PolicyTableName())
      .select("category")
      .eq("translated", true)
      .eq("is_active", true)
      .eq("status", "published")
      .limit(5000);
    if (countryCode) {
      q = q.eq("country_code", countryCode.toUpperCase());
    }
    const { data } = await q;
    const stats: Record<string, number> = {};
    (data ?? []).forEach((row: { category: string }) => {
      stats[row.category] = (stats[row.category] ?? 0) + 1;
    });
    return stats;
  } catch {
    return {};
  }
}

export async function listPolicySlugsForSitemap(limit = 1000): Promise<{ slug: string; updatedAt: string }[]> {
  const client = getPublicClient();
  if (!client) return [];
  try {
    const { data } = await client
      .from(getV2PolicyTableName())
      .select("slug, updated_at")
      .eq("translated", true)
      .eq("is_active", true)
      .eq("status", "published")
      .order("updated_at", { ascending: false })
      .limit(limit);
    return (data ?? []).map((r: { slug: string; updated_at: string }) => ({
      slug: r.slug,
      updatedAt: r.updated_at
    }));
  } catch {
    return [];
  }
}

// --- Job Queries（保留兼容 /jobs） ---

export async function listJobsData(filters: JobFiltersV2 = {}): Promise<JobListResultV2> {
  const client = getPublicClient();
  const page = Math.max(1, filters.page ?? 1);
  const pageSize = Math.min(100, Math.max(1, filters.pageSize ?? 20));

  if (!client) {
    return { data: [], total: 0, page, pageSize };
  }

  try {
    let query = client
      .from(getV2JobsTableName())
      .select("*", { count: "exact" })
      .eq("translated", true)
      .eq("is_active", true);

    if (filters.city) query = query.eq("city", filters.city);
    if (filters.stateCode) query = query.eq("state_code", filters.stateCode);
    if (filters.workType?.length) query = query.overlaps("work_type", filters.workType);
    if (filters.tags?.length) query = query.overlaps("tags", filters.tags);

    if (filters.query) {
      const q = sanitizeFilterQuery(filters.query);
      if (q) {
        query = query.or(`title_zh.ilike.%${q}%,title_de.ilike.%${q}%,employer.ilike.%${q}%`);
      }
    }

    query = query.order("published_at", { ascending: false });

    const from = (page - 1) * pageSize;
    query = query.range(from, from + pageSize - 1);

    const { data, error, count } = await query;
    if (error) throw error;

    return {
      data: ((data ?? []) as JobRow[]).map(rowToJobV2),
      total: count ?? 0,
      page,
      pageSize
    };
  } catch {
    return { data: [], total: 0, page, pageSize };
  }
}

export async function getJobByRefnrData(refnr: string): Promise<JobV2 | null> {
  const client = getPublicClient();
  if (!client) return null;
  try {
    const { data, error } = await client
      .from(getV2JobsTableName())
      .select("*")
      .eq("refnr", refnr)
      .maybeSingle();
    if (error || !data) return null;
    return rowToJobV2(data as JobRow);
  } catch {
    return null;
  }
}

// --- URL Filter Parsers ---

export function parseFiltersFromUrl(url: URL): PolicyFiltersV2 {
  const categories = url.searchParams.getAll("categories").filter(Boolean);
  return {
    countryCode: url.searchParams.get("country") ?? undefined,
    regionLevel: url.searchParams.get("region_level") ?? undefined,
    regionName: url.searchParams.get("region_name") ?? undefined,
    category: url.searchParams.get("category") ?? undefined,
    categories: categories.length > 0 ? categories : undefined,
    tags: url.searchParams.getAll("tag").filter(Boolean),
    targetGroup: url.searchParams.get("target_group") ?? undefined,
    hasGuide: url.searchParams.get("has_guide") === "1",
    sort: (url.searchParams.get("sort") as PolicyFiltersV2["sort"]) ?? undefined,
    query: url.searchParams.get("q") ?? undefined,
    page: toPositiveInt(url.searchParams.get("page") ?? undefined, 1),
    pageSize: toPositiveInt(url.searchParams.get("page_size") ?? undefined, 20)
  };
}

export function parseJobFiltersFromUrl(url: URL): JobFiltersV2 {
  return {
    city: url.searchParams.get("city") ?? undefined,
    stateCode: url.searchParams.get("state_code") ?? undefined,
    workType: url.searchParams.getAll("work_type").filter(Boolean),
    tags: url.searchParams.getAll("tag").filter(Boolean),
    query: url.searchParams.get("q") ?? undefined,
    page: toPositiveInt(url.searchParams.get("page") ?? undefined, 1),
    pageSize: toPositiveInt(url.searchParams.get("page_size") ?? undefined, 20)
  };
}
