import Link from "next/link";
import { PolicyCard } from "@/components/policy/PolicyCard";
import { SearchBar } from "@/components/search/SearchBar";
import { listPoliciesData } from "@/lib/data-v2";
import { getSingleParam } from "@/lib/utils";

interface SearchPageProps {
  searchParams?: Promise<Record<string, string | string[] | undefined>>;
}

const SUGGESTIONS = [
  "欧盟蓝卡",
  "工作签证",
  "留学签证",
  "Skilled Worker",
  "PSW",
  "IND",
  "Passeport Talent",
  "入籍",
  "家庭团聚",
  "永居",
  "犬税",
  "医疗保险"
];

export default async function SearchPage({ searchParams }: SearchPageProps) {
  const resolved = (await searchParams) ?? {};
  const query = getSingleParam(resolved.q);
  const country = getSingleParam(resolved.country);
  const result = query ? await listPoliciesData({ query, countryCode: country, pageSize: 20 }) : { data: [], total: 0 };

  return (
    <section className="mx-auto max-w-5xl px-4 py-6 sm:px-5">
      <div className="rounded-panel border border-line bg-white p-5 shadow-card">
        <h1 className="text-2xl font-extrabold text-ink">搜索欧洲政策</h1>
        <p className="mt-1 text-xs text-sub sm:text-sm">
          支持中文及德/英/法/荷官方原文关键词搜索
        </p>
        <div className="mt-4">
          <SearchBar defaultValue={query ?? ""} countryCode={country} />
        </div>
      </div>

      {!query ? (
        <div className="mt-5 rounded-panel border border-line bg-white p-5 shadow-card">
          <h2 className="text-sm font-extrabold text-ink">大家常搜</h2>
          <div className="mt-3 flex flex-wrap gap-2">
            {SUGGESTIONS.map((s) => (
              <Link
                key={s}
                href={`/policies?q=${encodeURIComponent(s)}`}
                className="rounded-full border border-line bg-paper px-3.5 py-1.5 text-xs font-bold text-ink transition hover:border-policy-green hover:bg-white"
              >
                {s}
              </Link>
            ))}
          </div>
        </div>
      ) : (
        <div className="mt-5">
          <p className="mb-3 text-xs font-semibold text-sub">
            关键词 <strong className="text-ink">{query}</strong> 共找到{" "}
            <strong className="text-ink">{result.total}</strong> 条在效政策
          </p>
          <div className="grid gap-3">
            {result.data.map((policy) => (
              <PolicyCard key={policy.id} policy={policy} />
            ))}
          </div>
          {result.data.length === 0 ? (
            <div className="rounded-panel border border-dashed border-line-strong bg-white p-8 text-center">
              <p className="text-sm font-bold text-ink">暂无匹配结果</p>
              <p className="mt-1 text-xs text-sub">换个关键词，或到政策库按国家/主题浏览。</p>
            </div>
          ) : null}
        </div>
      )}
    </section>
  );
}
