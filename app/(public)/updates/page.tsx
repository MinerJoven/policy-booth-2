import type { Metadata } from "next";
import Link from "next/link";
import { Activity, BellRing, CheckCircle2, PlusCircle, RefreshCw, Archive } from "lucide-react";
import { COUNTRIES, getCountryMeta } from "@/lib/constants";
import { getPortalStatsData, listRecentSyncRunsData, listRevisionsData } from "@/lib/data-v2";
import { getSingleParam } from "@/lib/utils";

export const metadata: Metadata = {
  title: "官方政策变动雷达",
  description: "每日自动检测欧洲各国官方政策的新增、改版修订与下架记录。"
};

export const revalidate = 300;

const CHANGE_BADGE = {
  created: { label: "新增收录", cls: "bg-policy-green-soft text-policy-green", icon: PlusCircle },
  updated: { label: "官方修订", cls: "bg-policy-red-soft text-policy-red", icon: RefreshCw },
  archived: { label: "自动下架", cls: "bg-stone-200 text-sub", icon: Archive },
  restored: { label: "恢复有效", cls: "bg-policy-blue-soft text-policy-blue", icon: CheckCircle2 }
} as const;

function formatBerlinDateTime(iso: string): string {
  try {
    return new Intl.DateTimeFormat("zh-CN", {
      timeZone: "Europe/Berlin",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit"
    }).format(new Date(iso));
  } catch {
    return iso.slice(0, 16);
  }
}

export default async function UpdatesPage({
  searchParams
}: {
  searchParams?: Promise<Record<string, string | string[] | undefined>>;
}) {
  const resolved = (await searchParams) ?? {};
  const country = getSingleParam(resolved.country)?.toUpperCase();

  const [revisions, runs, stats] = await Promise.all([
    listRevisionsData({ countryCode: country, limit: 50 }),
    listRecentSyncRunsData(5),
    getPortalStatsData()
  ]);

  const filterCountries = COUNTRIES.filter(
    (c) => (stats.countryCounts[c.code] ?? 0) > 0 || c.tier <= 1
  );

  return (
    <section className="mx-auto max-w-6xl space-y-5 px-4 py-5 sm:px-5 sm:py-7">
      <div className="rounded-panel border border-line bg-white p-5 shadow-card">
        <h1 className="flex items-center gap-2 text-2xl font-extrabold text-ink">
          <BellRing className="h-6 w-6 text-policy-red" />
          官方政策变动雷达
        </h1>
        <p className="mt-1 text-xs text-sub sm:text-sm">
          系统每日自动比对欧洲各国政府官方页面指纹，出现新增、涨价改规或链接下架会实时记录在此
        </p>

        {/* 国家过滤 */}
        <div className="no-scrollbar mt-4 flex gap-1.5 overflow-x-auto pb-1">
          <Link
            href="/updates"
            className={`shrink-0 rounded-full border px-3 py-1 text-xs font-bold ${
              !country ? "border-ink bg-ink text-white" : "border-line bg-paper text-ink"
            }`}
          >
            全部国家
          </Link>
          {filterCountries.map((c) => (
            <Link
              key={c.code}
              href={`/updates?country=${c.code}`}
              className={`shrink-0 rounded-full border px-3 py-1 text-xs font-bold ${
                country === c.code
                  ? "border-ink bg-ink text-white"
                  : "border-line bg-paper text-ink hover:border-policy-green"
              }`}
            >
              {c.flag} {c.name}
            </Link>
          ))}
        </div>
      </div>

      <div className="grid gap-5 lg:grid-cols-[1fr_320px]">
        {/* 变动时间线 */}
        <div className="space-y-3">
          {revisions.length > 0 ? (
            revisions.map((rev) => {
              const meta = getCountryMeta(rev.countryCode);
              const badge = CHANGE_BADGE[rev.changeType] ?? CHANGE_BADGE.updated;
              const Icon = badge.icon;
              return (
                <article
                  key={rev.id}
                  className="rounded-card border border-line bg-white p-4 shadow-card transition hover:border-line-strong"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="rounded-md bg-paper px-2 py-0.5 text-xs font-bold text-ink">
                        {meta.flag} {meta.name}
                      </span>
                      <span className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-xs font-bold ${badge.cls}`}>
                        <Icon className="h-3 w-3" />
                        {badge.label}
                      </span>
                    </div>
                    <span className="text-xs text-sub">{formatBerlinDateTime(rev.detectedAt)}</span>
                  </div>

                  <Link
                    href={rev.policySlug ? `/policies/${rev.policySlug}` : "/policies"}
                    className="mt-2 block text-base font-extrabold text-ink hover:text-policy-green"
                  >
                    {rev.policyTitleZh || "官方政策变动"}
                  </Link>

                  {rev.changeSummaryZh ? (
                    <p className="mt-1.5 rounded-xl bg-paper/70 p-3 text-xs leading-6 text-ink sm:text-sm">
                      {rev.changeSummaryZh}
                    </p>
                  ) : null}
                </article>
              );
            })
          ) : (
            <div className="rounded-panel border border-dashed border-line-strong bg-white p-10 text-center">
              <p className="text-sm font-bold text-ink">暂无变动记录</p>
              <p className="mt-1 text-xs text-sub">每日自动同步任务运行后，新增与改版条目会自动出现在这里。</p>
            </div>
          )}
        </div>

        {/* 右侧：最近同步任务状态 */}
        <aside className="h-fit rounded-panel border border-line bg-white p-4 shadow-card">
          <h2 className="flex items-center gap-1.5 text-sm font-extrabold text-ink">
            <Activity className="h-4 w-4 text-policy-green" />
            最近自动同步记录
          </h2>
          <div className="mt-3 space-y-2.5">
            {runs.length > 0 ? (
              runs.map((run) => (
                <div key={run.id} className="rounded-xl border border-line bg-paper/60 p-3 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-ink">{formatBerlinDateTime(run.startedAt)}</span>
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                        run.status === "completed"
                          ? "bg-policy-green-soft text-policy-green"
                          : run.status === "failed"
                            ? "bg-policy-red-soft text-policy-red"
                            : "bg-policy-gold-soft text-policy-gold"
                      }`}
                    >
                      {run.status === "completed" ? "成功" : run.status === "partial" ? "部分完成" : run.status}
                    </span>
                  </div>
                  <p className="mt-1.5 text-sub">
                    巡检 {run.checkedCount} · 新增 {run.createdCount} · 修订 {run.updatedCount} · 下架 {run.archivedCount} · 翻译 {run.translatedCount}
                  </p>
                </div>
              ))
            ) : (
              <p className="text-xs text-sub">等待首次自动任务执行记录。</p>
            )}
          </div>
        </aside>
      </div>
    </section>
  );
}
