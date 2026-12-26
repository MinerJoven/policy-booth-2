import Link from "next/link";
import { ArrowRight, BellRing, Scale } from "lucide-react";
import { CountryDirectory } from "@/components/home/CountryDirectory";
import { PolicyWizard } from "@/components/home/PolicyWizard";
import { PolicyCard } from "@/components/policy/PolicyCard";
import { SearchBar } from "@/components/search/SearchBar";
import { CATEGORIES, LIFE_JOURNEYS } from "@/lib/constants";
import { getPortalStatsData, listPoliciesData } from "@/lib/data-v2";

export const dynamic = "force-dynamic";

function formatBerlinTime(iso?: string): string {
  if (!iso) return "每日自动同步";
  try {
    return new Intl.DateTimeFormat("zh-CN", {
      timeZone: "Europe/Berlin",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit"
    }).format(new Date(iso));
  } catch {
    return "每日自动同步";
  }
}

export default async function HomePage() {
  const [stats, latestResult] = await Promise.all([
    getPortalStatsData(),
    listPoliciesData({ pageSize: 8 })
  ]);

  const activeCountryCodes = Object.keys(stats.countryCounts);

  return (
    <div className="mx-auto max-w-6xl space-y-5 px-4 py-5 sm:px-5 sm:py-7">
      {/* 1. 顶部紧凑看板 */}
      <section className="rounded-panel border border-line bg-white p-4 shadow-card sm:p-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h1 className="text-2xl font-extrabold tracking-tight text-ink sm:text-3xl">
              欧洲 17 国官方政策，中文一查就懂
            </h1>
            <p className="mt-1 text-xs text-sub sm:text-sm">
              免费开放 · 每日自动同步各国政府官网 · 提炼费用、材料清单与官方原词 · 直达原文
            </p>
          </div>
          <span className="inline-flex w-fit items-center gap-1.5 rounded-full bg-policy-green-soft px-3 py-1 text-xs font-bold text-policy-green">
            <span className="h-2 w-2 rounded-full bg-policy-green" />
            上次核验：{formatBerlinTime(stats.latestSync?.finishedAt || stats.latestSync?.startedAt)}（柏林）
          </span>
        </div>

        {/* 4 格核心数据 */}
        <div className="mt-4 grid grid-cols-3 divide-x divide-line rounded-card bg-paper py-3 text-center sm:grid-cols-4">
          <div className="px-2">
            <b className="block text-xl font-extrabold text-ink sm:text-2xl">{stats.totalPolicies}</b>
            <span className="text-xs text-sub">在效指南</span>
          </div>
          <div className="px-2">
            <b className="block text-xl font-extrabold text-policy-green sm:text-2xl">
              {stats.activeCountries}
            </b>
            <span className="text-xs text-sub">覆盖国家/区</span>
          </div>
          <div className="px-2">
            <b className="block text-xl font-extrabold text-policy-red sm:text-2xl">
              {stats.recentChanges7d}
            </b>
            <span className="text-xs text-sub">近 7 天动态</span>
          </div>
          <div className="hidden px-2 sm:block">
            <b className="block text-xl font-extrabold text-policy-blue sm:text-2xl">每日</b>
            <span className="text-xs text-sub">自动上新/下架</span>
          </div>
        </div>

        {/* 搜索框（带本地最近搜索记录） */}
        <div className="mt-4">
          <SearchBar />
        </div>
      </section>

      {/* 2. 17 国分组目录（点进直接看 4 阶段落地时间轴） */}
      <CountryDirectory countryCounts={stats.countryCounts} />

      {/* 3. 4 大人生场景路径包 */}
      <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {LIFE_JOURNEYS.map((item) => {
          const totalInJourney = item.categories.reduce(
            (sum, cat) => sum + (stats.categoryCounts[cat] ?? 0),
            0
          );
          return (
            <Link
              key={item.id}
              href={item.href}
              className="focus-ring group flex flex-col justify-between rounded-card border border-line bg-white p-4 shadow-card transition hover:-translate-y-0.5 hover:border-policy-green hover:shadow-soft"
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className={`inline-flex h-9 w-9 items-center justify-center rounded-xl text-lg ${item.tone}`}>
                    {item.icon}
                  </span>
                  <span className="rounded-full bg-paper px-2 py-0.5 text-[11px] font-bold text-sub">
                    {totalInJourney} 条相关
                  </span>
                </div>
                <h2 className="mt-3 text-sm font-extrabold text-ink group-hover:text-policy-green sm:text-base">
                  {item.title}
                </h2>
                <p className="mt-1 text-xs leading-relaxed text-sub">{item.desc}</p>
              </div>
              <span className="mt-3 inline-flex items-center gap-1 text-xs font-bold text-policy-blue">
                按路径查看 <ArrowRight className="h-3.5 w-3.5 transition group-hover:translate-x-0.5" />
              </span>
            </Link>
          );
        })}
      </section>

      {/* 4. 变动雷达 + 跨国对比双快捷卡 */}
      <section className="grid gap-3 sm:grid-cols-2">
        <Link
          href="/updates"
          className="today-banner focus-ring flex items-center justify-between gap-3 rounded-card p-4 text-white shadow-card transition hover:opacity-95"
        >
          <div className="min-w-0">
            <p className="flex items-center gap-1.5 text-sm font-extrabold sm:text-base">
              <BellRing className="h-4 w-4 shrink-0" />
              官方政策变动雷达
            </p>
            <p className="mt-0.5 text-xs text-white/90">
              {stats.recentChanges7d > 0
                ? `近 7 天捕捉到 ${stats.recentChanges7d} 条新增/修订/下架动态`
                : "每日自动比对官方原文，涨价改规第一时间知晓"}
            </p>
          </div>
          <span className="shrink-0 rounded-full bg-white px-3.5 py-1.5 text-xs font-extrabold text-policy-red">
            去查看
          </span>
        </Link>

        <Link
          href="/compare?countries=DE,UK,NL&category=%E5%B7%A5%E4%BD%9C%E4%B8%8E%E8%93%9D%E5%8D%A1"
          className="focus-ring flex items-center justify-between gap-3 rounded-card border border-line bg-white p-4 shadow-card transition hover:border-policy-blue hover:shadow-soft"
        >
          <div className="min-w-0">
            <p className="flex items-center gap-1.5 text-sm font-extrabold text-ink sm:text-base">
              <Scale className="h-4 w-4 shrink-0 text-policy-blue" />
              欧洲跨国政策对比器
            </p>
            <p className="mt-0.5 text-xs text-sub">
              17 国任意选 2–3 国并排比：蓝卡、换驾照、报税、永居一眼看清
            </p>
          </div>
          <span className="shrink-0 rounded-full bg-policy-blue-soft px-3.5 py-1.5 text-xs font-extrabold text-policy-blue">
            去对比
          </span>
        </Link>
      </section>

      {/* 5. 3 秒定位向导 */}
      <PolicyWizard activeCountryCodes={activeCountryCodes} />

      {/* 6. 10 大主题胶囊 */}
      <section className="rounded-panel border border-line bg-white p-4 shadow-card sm:p-5">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-extrabold text-ink sm:text-base">按 10 大生活主题快查</h2>
          <Link href="/policies" className="text-xs font-bold text-policy-blue hover:underline">
            全部筛选 →
          </Link>
        </div>
        <div className="mt-3 flex flex-wrap gap-2">
          {CATEGORIES.filter((cat) => cat.value !== "其他").map((cat) => {
            const count = stats.categoryCounts[cat.value] ?? 0;
            return (
              <Link
                key={cat.value}
                href={`/policies?category=${encodeURIComponent(cat.value)}`}
                className="focus-ring inline-flex items-center gap-1.5 rounded-full border border-line bg-paper px-3.5 py-1.5 text-xs font-bold text-ink transition hover:border-policy-green hover:bg-white hover:text-policy-green"
              >
                <span>{cat.icon}</span>
                <span>{cat.short}</span>
                {count > 0 ? <span className="text-sub">{count}</span> : null}
              </Link>
            );
          })}
        </div>
      </section>

      {/* 7. 最新官方指南 */}
      <section>
        <div className="mb-3 flex items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-extrabold text-ink sm:text-xl">最新同步的办事指南</h2>
            <p className="text-xs text-sub">按最近核验与更新时间排序</p>
          </div>
          <Link
            href="/policies"
            className="focus-ring inline-flex items-center gap-1 rounded-full bg-ink px-3.5 py-1.5 text-xs font-bold text-white transition hover:bg-policy-green"
          >
            全部 {stats.totalPolicies} 条
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          {latestResult.data.map((policy) => (
            <PolicyCard key={policy.id} policy={policy} />
          ))}
        </div>
      </section>
    </div>
  );
}
