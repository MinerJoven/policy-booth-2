import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ArrowRight, BellRing, CheckCircle2, Compass, Scale } from "lucide-react";
import { SearchBar } from "@/components/search/SearchBar";
import { CATEGORIES, COUNTRY_MAP, LANDING_STAGES } from "@/lib/constants";
import { getCountryOverviewData, listRevisionsData } from "@/lib/data-v2";
import type { PolicyV2 } from "@/lib/types-v2";
import { formatDate } from "@/lib/utils";

export const dynamic = "force-dynamic";

interface CountryPageProps {
  params: Promise<{ code: string }>;
}

export async function generateMetadata({ params }: CountryPageProps): Promise<Metadata> {
  const { code } = await params;
  const meta = COUNTRY_MAP[code.toUpperCase()];
  if (!meta) return { title: "国家政策指南" };
  return {
    title: `${meta.flag} ${meta.name}落地办事指南 · 全流程政策手册`,
    description: `${meta.name}政府官方政策中文整理：出发前签证、落地首月落户医保、报税换驾照、永居入籍全流程指南。`
  };
}

function rankGuideScore(p: PolicyV2): number {
  let score = 0;
  if (p.requirementsZh.length > 0) score += 3;
  if (p.stepsZh.length > 0) score += 2;
  if (p.feesZh && p.feesZh !== "未查到") score += 2;
  if (p.glossaryZh.length > 0) score += 1;
  return score;
}

export default async function CountryLandingPage({ params }: CountryPageProps) {
  const { code } = await params;
  const upper = code.toUpperCase();
  const meta = COUNTRY_MAP[upper];
  if (!meta) {
    notFound();
  }

  const [overview, revisions] = await Promise.all([
    getCountryOverviewData(upper),
    listRevisionsData({ countryCode: upper, limit: 4 })
  ]);

  // 按指南完整度优先排序，让落地时间轴里展示最实用的办事卡片
  const rankedPolicies = [...overview.policies].sort((a, b) => rankGuideScore(b) - rankGuideScore(a));
  const compareTarget = upper === "DE" ? "DE,UK,NL" : `${upper},DE,NL`;

  return (
    <div className="mx-auto max-w-6xl space-y-5 px-4 py-5 sm:px-5 sm:py-7">
      {/* 返回 + 顶部国家主卡 */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Link
          href="/"
          className="focus-ring inline-flex items-center gap-1.5 rounded-full border border-line bg-white px-3 py-1.5 text-xs font-bold text-sub shadow-card transition hover:border-policy-green hover:text-policy-green"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          返回 17 国总览
        </Link>
        <div className="flex items-center gap-2">
          <Link
            href={`/compare?countries=${compareTarget}&category=${encodeURIComponent("居留与签证")}`}
            className="focus-ring inline-flex items-center gap-1.5 rounded-full border border-line bg-white px-3 py-1.5 text-xs font-bold text-policy-blue shadow-card transition hover:border-policy-blue"
          >
            <Scale className="h-3.5 w-3.5" />
            与其他国家对比
          </Link>
          <Link
            href={`/policies?country=${upper}`}
            className="focus-ring inline-flex items-center gap-1 rounded-full bg-ink px-3.5 py-1.5 text-xs font-bold text-white transition hover:bg-policy-green"
          >
            全部 {overview.total} 条
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      </div>

      <section className="rounded-panel border border-line bg-white p-5 shadow-card sm:p-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-3xl leading-none">{meta.flag}</span>
              <h1 className="text-2xl font-extrabold tracking-tight text-ink sm:text-3xl">
                {meta.name}官方政策落地手册
              </h1>
              <span className="rounded-full bg-paper px-2.5 py-0.5 text-xs font-bold text-sub">
                {meta.nativeName}
              </span>
            </div>
            <p className="mt-2 text-xs text-sub sm:text-sm">
              权威来源：{meta.officialHint}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-policy-green-soft px-3 py-1 text-xs font-bold text-policy-green">
              <CheckCircle2 className="h-3.5 w-3.5" />
              在效 {overview.total} 条
              {overview.latestCheckedAt ? ` · 核验于 ${formatDate(overview.latestCheckedAt)}` : ""}
            </span>
          </div>
        </div>

        <div className="mt-4">
          <SearchBar
            compact
            countryCode={upper}
            placeholder={`在${meta.name}政策中搜：蓝卡、医保、退税、换驾照、永居...`}
          />
        </div>

        {/* 10 大主题快捷条 */}
        <div className="mt-4 flex flex-wrap gap-2">
          {CATEGORIES.filter((cat) => cat.value !== "其他").map((cat) => {
            const cnt = overview.categoryCounts[cat.value] ?? 0;
            return (
              <Link
                key={cat.value}
                href={`/policies?country=${upper}&category=${encodeURIComponent(cat.value)}`}
                className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-bold transition ${
                  cnt > 0
                    ? "border-line bg-paper text-ink hover:border-policy-green hover:bg-white hover:text-policy-green"
                    : "border-dashed border-line bg-paper/40 text-sub/70"
                }`}
              >
                <span>{cat.icon}</span>
                <span>{cat.short}</span>
                <span className="text-sub">{cnt}</span>
              </Link>
            );
          })}
        </div>
      </section>

      {/* 该国近期变动提醒（如有） */}
      {revisions.length > 0 ? (
        <section className="rounded-card border border-amber-200/80 bg-policy-gold-soft/55 p-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="flex items-center gap-1.5 text-xs font-extrabold text-policy-gold sm:text-sm">
              <BellRing className="h-4 w-4" />
              {meta.name}近期官方同步动态
            </h2>
            <Link href={`/updates?country=${upper}`} className="text-xs font-bold text-ink hover:underline">
              看全部变动 →
            </Link>
          </div>
          <div className="mt-2.5 grid gap-2 sm:grid-cols-2">
            {revisions.slice(0, 2).map((rev) => (
              <Link
                key={rev.id}
                href={rev.policySlug ? `/policies/${rev.policySlug}` : `/policies?country=${upper}`}
                className="block min-w-0 overflow-hidden rounded-xl border border-line bg-white/90 px-3 py-2 text-xs transition hover:border-policy-green"
              >
                <p className="truncate font-bold text-ink">{rev.policyTitleZh}</p>
                <p className="mt-0.5 truncate text-sub">
                  {rev.changeSummaryZh || "官方内容已同步更新"} · {formatDate(rev.detectedAt)}
                </p>
              </Link>
            ))}
          </div>
        </section>
      ) : null}

      {/* 4 阶段落地时间轴 */}
      <section className="space-y-4">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-policy-green-soft text-policy-green">
              <Compass className="h-4 w-4" />
            </span>
            <div>
              <h2 className="text-base font-extrabold text-ink sm:text-lg">
                {meta.name} 4 阶段落地办事时间轴
              </h2>
              <p className="text-xs text-sub">按中国人赴欧真实时间顺序整理，每一步点开直接勾选材料</p>
            </div>
          </div>
        </div>

        <div className="grid gap-4 lg:grid-cols-2">
          {LANDING_STAGES.map((stage) => {
            const stageCats = stage.categories as readonly string[];
            const stagePolicies = [...rankedPolicies]
              .filter((p) => stageCats.includes(p.category))
              .sort((a, b) => {
                const catDiff = stageCats.indexOf(a.category) - stageCats.indexOf(b.category);
                if (catDiff !== 0) return catDiff;
                return rankGuideScore(b) - rankGuideScore(a);
              });
            const featured = stagePolicies.slice(0, 4);
            const firstNonEmptyCat = stageCats.find(
              (cat) => (overview.categoryCounts[cat] ?? 0) > 0
            );
            const stageMoreHref = firstNonEmptyCat
              ? `/policies?country=${upper}&category=${encodeURIComponent(firstNonEmptyCat)}`
              : `/policies?country=${upper}`;

            return (
              <div
                key={stage.step}
                id={`stage-${stage.step}`}
                className="flex min-w-0 flex-col overflow-hidden rounded-panel border border-line bg-white p-4 shadow-card sm:p-5"
              >
                <div className="flex items-start justify-between gap-2 border-b border-line pb-3">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="inline-flex h-6 shrink-0 items-center rounded-md bg-ink px-2 text-xs font-extrabold text-white">
                        STEP {stage.step}
                      </span>
                      <h3 className="truncate text-sm font-extrabold text-ink sm:text-base">{stage.title}</h3>
                    </div>
                    <p className="mt-1 text-xs text-sub">{stage.desc}</p>
                  </div>
                  <Link
                    href={stageMoreHref}
                    className="shrink-0 text-xs font-bold text-policy-blue hover:underline"
                  >
                    {stagePolicies.length} 条 →
                  </Link>
                </div>

                {featured.length > 0 ? (
                  <ul className="mt-3 space-y-2">
                    {featured.map((p) => (
                      <li key={p.id}>
                        <Link
                          href={`/policies/${p.slug}`}
                          className="group block rounded-xl border border-line bg-paper/55 px-3 py-2.5 transition hover:border-policy-green hover:bg-white"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <p className="text-sm font-bold text-ink group-hover:text-policy-green">
                              {p.titleZh}
                            </p>
                            <span className="shrink-0 rounded bg-white px-1.5 py-0.5 text-[10px] font-bold text-sub">
                              {p.category}
                            </span>
                          </div>
                          <p className="mt-1 line-clamp-1 text-xs text-sub">{p.summaryZh}</p>
                          <div className="mt-1.5 flex flex-wrap gap-1.5 text-[11px]">
                            {p.feesZh && p.feesZh !== "未查到" ? (
                              <span className="rounded bg-policy-gold-soft px-1.5 py-0.5 font-semibold text-policy-gold">
                                费用：{p.feesZh.slice(0, 16)}
                              </span>
                            ) : null}
                            {p.requirementsZh.length > 0 ? (
                              <span className="rounded bg-policy-green-soft px-1.5 py-0.5 font-semibold text-policy-green">
                                材料 {p.requirementsZh.length} 项
                              </span>
                            ) : null}
                            {p.glossaryZh.length > 0 ? (
                              <span className="rounded bg-policy-blue-soft px-1.5 py-0.5 font-semibold text-policy-blue">
                                术语 {p.glossaryZh.length} 个
                              </span>
                            ) : null}
                          </div>
                        </Link>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <div className="mt-3 rounded-xl border border-dashed border-line p-4 text-center text-xs text-sub">
                    该阶段政策正在补充同步中
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* 按主题全览入口 */}
      <section className="rounded-panel border border-line bg-white p-5 shadow-card">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-base font-extrabold text-ink">按主题浏览 {meta.name} 全部官方文件</h2>
          <Link
            href={`/policies?country=${upper}`}
            className="text-xs font-bold text-policy-blue hover:underline"
          >
            打开高级筛选 →
          </Link>
        </div>

        <div className="mt-3.5 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {CATEGORIES.filter((cat) => (overview.categoryCounts[cat.value] ?? 0) > 0).map((cat) => {
            const catList = rankedPolicies.filter((p) => p.category === cat.value);
            return (
              <div
                key={cat.value}
                className="flex min-w-0 flex-col justify-between overflow-hidden rounded-xl border border-line bg-paper/50 p-3.5"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-sm font-extrabold text-ink">
                      {cat.icon} {cat.label}
                    </h3>
                    <span className="rounded-full bg-white px-2 py-0.5 text-xs font-bold text-sub">
                      {catList.length}
                    </span>
                  </div>
                  <ul className="mt-2.5 space-y-1.5">
                    {catList.slice(0, 3).map((p) => (
                      <li key={p.id}>
                        <Link
                          href={`/policies/${p.slug}`}
                          className="block truncate text-xs font-semibold text-ink hover:text-policy-green"
                        >
                          · {p.titleZh}
                        </Link>
                      </li>
                    ))}
                  </ul>
                </div>
                <Link
                  href={`/policies?country=${upper}&category=${encodeURIComponent(cat.value)}`}
                  className="mt-3 inline-flex items-center gap-1 text-xs font-bold text-policy-blue hover:underline"
                >
                  查看全部 {catList.length} 条 <ArrowRight className="h-3 w-3" />
                </Link>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
