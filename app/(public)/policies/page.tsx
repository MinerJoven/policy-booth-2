import Link from "next/link";
import { Suspense } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { FilterPanel } from "@/components/filter/FilterPanel";
import { PolicyCard } from "@/components/policy/PolicyCard";
import { SearchBar } from "@/components/search/SearchBar";
import { COUNTRIES, getCountryMeta } from "@/lib/constants";
import { getPortalStatsData, listPoliciesData } from "@/lib/data-v2";
import { getSingleParam, toPositiveInt } from "@/lib/utils";

interface PoliciesPageProps {
  searchParams?: Promise<Record<string, string | string[] | undefined>>;
}

function parseFilters(searchParams: Record<string, string | string[] | undefined>) {
  const page = toPositiveInt(getSingleParam(searchParams?.page), 1);
  const pageSize = toPositiveInt(getSingleParam(searchParams?.page_size), 20);
  const tagParam = searchParams?.tag;
  const tags = tagParam ? (Array.isArray(tagParam) ? tagParam : [tagParam]).filter(Boolean) : undefined;
  return {
    countryCode: getSingleParam(searchParams?.country),
    regionLevel: getSingleParam(searchParams?.region_level),
    regionName: getSingleParam(searchParams?.region_name),
    category: getSingleParam(searchParams?.category),
    tags,
    targetGroup: getSingleParam(searchParams?.target_group),
    hasGuide: getSingleParam(searchParams?.has_guide) === "1",
    sort: getSingleParam(searchParams?.sort) as "updated_at" | "last_fetched" | "view_count" | undefined,
    query: getSingleParam(searchParams?.q),
    page,
    pageSize
  };
}

export default async function PoliciesPage({ searchParams }: PoliciesPageProps) {
  const resolved = (await searchParams) ?? {};
  const filters = parseFilters(resolved);
  const [result, stats] = await Promise.all([
    listPoliciesData(filters),
    getPortalStatsData()
  ]);

  const totalPages = Math.max(1, Math.ceil(result.total / result.pageSize));
  const selectedCountry = filters.countryCode ? getCountryMeta(filters.countryCode) : null;
  const visibleCountries = COUNTRIES.filter(
    (c) => (stats.countryCounts[c.code] ?? 0) > 0 || c.tier <= 1
  );

  return (
    <section className="mx-auto max-w-6xl px-4 py-5 sm:px-5 sm:py-7">
      {/* 顶部标题 + 搜索 + 国家快速切 */}
      <div className="rounded-panel border border-line bg-white p-4 shadow-card sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h1 className="text-xl font-extrabold text-ink sm:text-2xl">
              {selectedCountry ? `${selectedCountry.flag} ${selectedCountry.name}政策库` : "欧洲政策库"}
            </h1>
            <p className="mt-0.5 text-xs text-sub">
              {selectedCountry ? selectedCountry.officialHint : "支持按国家、主题、层级和办事清单筛选"}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {selectedCountry ? (
              <Link
                href={`/countries/${selectedCountry.code}`}
                className="rounded-full bg-policy-green-soft px-3 py-1 text-xs font-bold text-policy-green hover:underline"
              >
                看 {selectedCountry.name} 4 阶段落地手册 →
              </Link>
            ) : null}
            <span className="rounded-full bg-paper px-3 py-1 text-xs font-bold text-sub">
              共 <strong className="text-ink">{result.total}</strong> 条在效政策
            </span>
          </div>
        </div>

        <div className="mt-3.5">
          <SearchBar compact defaultValue={filters.query ?? ""} countryCode={filters.countryCode} />
        </div>

        <div className="no-scrollbar mt-3 flex gap-1.5 overflow-x-auto pb-1">
          <Link
            href="/policies"
            className={`shrink-0 rounded-full border px-3 py-1 text-xs font-bold transition ${
              !filters.countryCode
                ? "border-ink bg-ink text-white"
                : "border-line bg-paper text-ink hover:border-policy-green"
            }`}
          >
            全部 ({stats.totalPolicies})
          </Link>
          {visibleCountries.map((c) => {
            const cnt = stats.countryCounts[c.code] ?? 0;
            const active = filters.countryCode?.toUpperCase() === c.code;
            const params = new URLSearchParams();
            params.set("country", c.code);
            if (filters.category) params.set("category", filters.category);
            if (filters.query) params.set("q", filters.query);
            return (
              <Link
                key={c.code}
                href={`/policies?${params.toString()}`}
                className={`shrink-0 rounded-full border px-3 py-1 text-xs font-bold transition ${
                  active
                    ? "border-ink bg-ink text-white"
                    : "border-line bg-paper text-ink hover:border-policy-green"
                }`}
              >
                {c.flag} {c.name} {cnt > 0 ? cnt : ""}
              </Link>
            );
          })}
        </div>
      </div>

      {/* 主区域：侧栏筛选 + 卡片列表 */}
      <div className="mt-5 grid gap-5 lg:grid-cols-[260px_1fr]">
        <Suspense fallback={null}>
          <FilterPanel countryCounts={stats.countryCounts} />
        </Suspense>

        <div className="min-w-0">
          {result.data.length > 0 ? (
            <div className="grid gap-3">
              {result.data.map((policy) => (
                <PolicyCard key={policy.id} policy={policy} />
              ))}
            </div>
          ) : (
            <div className="rounded-panel border border-dashed border-line-strong bg-white p-10 text-center">
              <p className="text-base font-extrabold text-ink">没有匹配的官方政策</p>
              <p className="mt-1.5 text-xs text-sub">
                试试切换国家或清空筛选条件，也可能是该国该主题尚未同步。
              </p>
              <Link
                href="/policies"
                className="mt-4 inline-flex rounded-full bg-ink px-4 py-2 text-xs font-bold text-white"
              >
                查看全部政策
              </Link>
            </div>
          )}

          <Pagination currentPage={result.page} totalPages={totalPages} searchParams={resolved} />
        </div>
      </div>
    </section>
  );
}

function Pagination({
  currentPage,
  totalPages,
  searchParams
}: {
  currentPage: number;
  totalPages: number;
  searchParams: Record<string, string | string[] | undefined>;
}) {
  if (totalPages <= 1) return null;

  return (
    <div className="mt-6 flex items-center justify-between gap-2">
      <span className="text-xs font-semibold text-sub">
        第 {currentPage} / {totalPages} 页
      </span>
      <div className="flex items-center gap-2">
        <PageLink page={currentPage - 1} disabled={currentPage <= 1} searchParams={searchParams}>
          <ChevronLeft className="h-4 w-4" />
          上一页
        </PageLink>
        <PageLink page={currentPage + 1} disabled={currentPage >= totalPages} searchParams={searchParams}>
          下一页
          <ChevronRight className="h-4 w-4" />
        </PageLink>
      </div>
    </div>
  );
}

function PageLink({
  page,
  disabled,
  searchParams,
  children
}: {
  page: number;
  disabled: boolean;
  searchParams: Record<string, string | string[] | undefined>;
  children: React.ReactNode;
}) {
  const params = new URLSearchParams();
  Object.entries(searchParams).forEach(([key, value]) => {
    if (Array.isArray(value)) {
      value.forEach((item) => params.append(key, item));
    } else if (value) {
      params.set(key, value);
    }
  });
  params.set("page", String(page));

  if (disabled) {
    return (
      <span className="inline-flex cursor-not-allowed items-center gap-1 rounded-full border border-line bg-paper px-3.5 py-1.5 text-xs font-semibold text-sub/50">
        {children}
      </span>
    );
  }

  return (
    <Link
      href={`/policies?${params.toString()}`}
      className="focus-ring inline-flex items-center gap-1 rounded-full border border-line bg-white px-3.5 py-1.5 text-xs font-bold text-ink shadow-card transition hover:border-policy-green hover:text-policy-green"
    >
      {children}
    </Link>
  );
}
