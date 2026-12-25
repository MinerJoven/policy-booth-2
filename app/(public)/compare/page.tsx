import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, ExternalLink, Scale } from "lucide-react";
import { CompareControls } from "@/components/compare/CompareControls";
import { getCountryMeta } from "@/lib/constants";
import { getComparePoliciesData, getPortalStatsData } from "@/lib/data-v2";
import { getSingleParam } from "@/lib/utils";

export const metadata: Metadata = {
  title: "跨国政策横向对比",
  description: "并排对比欧洲各国签证、蓝卡、留学、永居、税务与医保官方政策。"
};

export const revalidate = 600;

interface ComparePageProps {
  searchParams?: Promise<Record<string, string | string[] | undefined>>;
}

export default async function ComparePage({ searchParams }: ComparePageProps) {
  const resolved = (await searchParams) ?? {};
  const stats = await getPortalStatsData();

  const rawCountries = getSingleParam(resolved.countries);
  const defaultCountries = ["DE", "UK", "NL"];
  const selectedCountries = (
    rawCountries
      ? rawCountries
          .split(",")
          .map((s) => s.trim().toUpperCase())
          .filter(Boolean)
      : defaultCountries
  ).slice(0, 3);

  const selectedCategory = getSingleParam(resolved.category) || "居留与签证";
  const grouped = await getComparePoliciesData(selectedCountries, selectedCategory);

  return (
    <section className="mx-auto max-w-6xl space-y-5 px-4 py-5 sm:px-5 sm:py-7">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-extrabold text-ink">
            <Scale className="h-6 w-6 text-policy-blue" />
            欧洲跨国政策横向对比
          </h1>
          <p className="mt-1 text-xs text-sub sm:text-sm">
            打算来欧洲或考虑跨国换工作？同一主题并排看各国官方门槛、费用与周期
          </p>
        </div>
      </div>

      <CompareControls
        selectedCountries={selectedCountries}
        selectedCategory={selectedCategory}
        countryCounts={stats.countryCounts}
      />

      {/* 多列对比矩阵 */}
      <div
        className={`grid gap-4 ${
          selectedCountries.length === 3
            ? "lg:grid-cols-3"
            : selectedCountries.length === 2
              ? "md:grid-cols-2"
              : "grid-cols-1"
        }`}
      >
        {selectedCountries.map((code) => {
          const meta = getCountryMeta(code);
          const list = grouped[code] ?? [];
          return (
            <div
              key={code}
              className="flex flex-col rounded-panel border border-line bg-white p-4 shadow-card"
            >
              <div className="flex items-center justify-between border-b border-line pb-3">
                <div>
                  <h2 className="text-base font-extrabold text-ink">
                    {meta.flag} {meta.name}
                  </h2>
                  <p className="text-[11px] text-sub">{meta.officialHint}</p>
                </div>
                <Link
                  href={`/policies?country=${code}&category=${encodeURIComponent(selectedCategory)}`}
                  className="text-xs font-bold text-policy-blue hover:underline"
                >
                  全部 →
                </Link>
              </div>

              {list.length > 0 ? (
                <div className="mt-3 space-y-3">
                  {list.map((p) => (
                    <article
                      key={p.id}
                      className="rounded-xl border border-line bg-paper/55 p-3 transition hover:border-policy-green"
                    >
                      <Link href={`/policies/${p.slug}`} className="block">
                        <h3 className="text-sm font-extrabold text-ink hover:text-policy-green">
                          {p.titleZh}
                        </h3>
                        <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-sub">
                          {p.summaryZh}
                        </p>
                      </Link>
                      <div className="mt-2 flex flex-wrap gap-1.5 text-[11px]">
                        {p.feesZh && p.feesZh !== "未查到" ? (
                          <span className="rounded bg-policy-gold-soft px-2 py-0.5 font-semibold text-policy-gold">
                            费用：{p.feesZh.slice(0, 18)}
                          </span>
                        ) : null}
                        {p.durationZh && p.durationZh !== "未查到" ? (
                          <span className="rounded bg-white px-2 py-0.5 font-medium text-ink">
                            周期：{p.durationZh.slice(0, 16)}
                          </span>
                        ) : null}
                        {p.requirementsZh.length > 0 ? (
                          <span className="rounded bg-policy-green-soft px-2 py-0.5 font-semibold text-policy-green">
                            材料 {p.requirementsZh.length} 项
                          </span>
                        ) : null}
                      </div>
                      <div className="mt-2 flex items-center justify-between text-[11px] text-sub">
                        <a
                          href={p.sourceUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 hover:text-policy-blue"
                        >
                          官方原文 <ExternalLink className="h-3 w-3" />
                        </a>
                        <Link
                          href={`/policies/${p.slug}`}
                          className="inline-flex items-center gap-0.5 font-bold text-ink hover:text-policy-green"
                        >
                          详情 <ArrowRight className="h-3 w-3" />
                        </Link>
                      </div>
                    </article>
                  ))}
                </div>
              ) : (
                <div className="mt-4 rounded-xl border border-dashed border-line p-6 text-center text-xs text-sub">
                  该国「{selectedCategory}」暂无已同步条目
                </div>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
}
