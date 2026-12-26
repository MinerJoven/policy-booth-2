"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { ArrowRight, BookmarkCheck, Check, Cloud, Copy, HardDrive, Trash2 } from "lucide-react";
import {
  readLocalBookmarks,
  toggleBookmarkClient,
  writeLocalBookmarks,
  type LocalBookmarkEntry
} from "@/lib/bookmarks-client";
import { getCountryMeta, INDEX_PORTAL_URL } from "@/lib/constants";
import type { PolicyV2 } from "@/lib/types-v2";

export function SavedListClient() {
  const [entries, setEntries] = useState<LocalBookmarkEntry[]>([]);
  const [policiesMap, setPoliciesMap] = useState<Record<string, PolicyV2>>({});
  const [authenticated, setAuthenticated] = useState(false);
  const [loading, setLoading] = useState(true);
  const [filterCountry, setFilterCountry] = useState<string>("ALL");
  const [copiedAll, setCopiedAll] = useState(false);

  useEffect(() => {
    async function load() {
      let localMap = readLocalBookmarks();

      // 若已登录，合并云端清单
      try {
        const res = await fetch("/api/bookmarks", { cache: "no-store" });
        if (res.ok) {
          const payload = (await res.json()) as {
            authenticated?: boolean;
            data?: {
              policy_id: string;
              checked_requirements: number[];
              note: string;
              updated_at: string;
            }[];
          };
          setAuthenticated(Boolean(payload.authenticated));
          if (payload.authenticated && Array.isArray(payload.data)) {
            const merged = { ...localMap };
            for (const row of payload.data) {
              merged[row.policy_id] = {
                policyId: row.policy_id,
                checkedRequirements: Array.isArray(row.checked_requirements)
                  ? row.checked_requirements
                  : [],
                note: row.note ?? "",
                updatedAt: row.updated_at
              };
            }
            localMap = merged;
            writeLocalBookmarks(merged);
          }
        }
      } catch {
        // Offline / guest mode
      }

      const list = Object.values(localMap).sort(
        (a, b) => new Date(b.updatedAt || 0).getTime() - new Date(a.updatedAt || 0).getTime()
      );
      setEntries(list);

      if (list.length > 0) {
        try {
          const ids = list.map((item) => item.policyId).join(",");
          const res = await fetch(`/api/policies?ids=${encodeURIComponent(ids)}`);
          if (res.ok) {
            const payload = (await res.json()) as { data?: PolicyV2[] };
            const map: Record<string, PolicyV2> = {};
            for (const p of payload.data ?? []) {
              map[p.id] = p;
            }
            setPoliciesMap(map);
          }
        } catch {
          // Ignore
        }
      }

      setLoading(false);
    }

    load();
  }, []);

  const countryList = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const e of entries) {
      const cc = (policiesMap[e.policyId]?.countryCode || e.countryCode || "DE").toUpperCase();
      counts[cc] = (counts[cc] ?? 0) + 1;
    }
    return Object.entries(counts).sort((a, b) => b[1] - a[1]);
  }, [entries, policiesMap]);

  const visibleEntries = useMemo(() => {
    if (filterCountry === "ALL") return entries;
    return entries.filter((e) => {
      const cc = (policiesMap[e.policyId]?.countryCode || e.countryCode || "DE").toUpperCase();
      return cc === filterCountry;
    });
  }, [entries, policiesMap, filterCountry]);

  const overallStats = useMemo(() => {
    let totalReq = 0;
    let doneReq = 0;
    for (const e of visibleEntries) {
      const reqs = policiesMap[e.policyId]?.requirementsZh ?? [];
      totalReq += reqs.length;
      doneReq += e.checkedRequirements.filter((idx) => reqs.length === 0 || idx < reqs.length).length;
    }
    return { totalReq, doneReq };
  }, [visibleEntries, policiesMap]);

  async function removeEntry(entry: LocalBookmarkEntry) {
    const p = policiesMap[entry.policyId];
    await toggleBookmarkClient({
      policyId: entry.policyId,
      slug: p?.slug || entry.slug || "",
      titleZh: p?.titleZh || entry.titleZh || "",
      countryCode: p?.countryCode || entry.countryCode || "DE"
    });
    setEntries((prev) => prev.filter((item) => item.policyId !== entry.policyId));
  }

  async function handleCopyAll() {
    const blocks = visibleEntries.map((entry, idx) => {
      const policy = policiesMap[entry.policyId];
      const country = getCountryMeta(policy?.countryCode || entry.countryCode);
      const reqs = policy?.requirementsZh ?? [];
      const reqLines = reqs.map(
        (r, i) => `  ${entry.checkedRequirements.includes(i) ? "[x]" : "[ ]"} ${r}`
      );
      return [
        `${idx + 1}. ${country.flag}【${country.name}】${policy?.titleZh || entry.titleZh || "已收藏政策"}`,
        policy?.feesZh && policy.feesZh !== "未查到" ? `   费用：${policy.feesZh}` : "",
        reqLines.length > 0 ? reqLines.join("\n") : "",
        entry.note ? `   我的备注：${entry.note}` : "",
        policy?.sourceUrl ? `   官网：${policy.sourceUrl}` : ""
      ]
        .filter(Boolean)
        .join("\n");
    });

    try {
      await navigator.clipboard.writeText(
        `📋 我的欧洲办事清单（来自欧洲政策展台）\n\n${blocks.join("\n\n")}`
      );
      setCopiedAll(true);
      setTimeout(() => setCopiedAll(false), 2000);
    } catch {
      // Clipboard blocked
    }
  }

  return (
    <div className="space-y-4">
      <div className="rounded-panel border border-line bg-white p-5 shadow-card">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="flex items-center gap-2 text-2xl font-extrabold text-ink">
              <BookmarkCheck className="h-6 w-6 text-policy-green" />
              我的办事清单
            </h1>
            <p className="mt-1 text-xs text-sub sm:text-sm">
              集中跟踪你收藏的各国政策、材料准备进度与个人预约备注
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {entries.length > 0 ? (
              <button
                type="button"
                onClick={handleCopyAll}
                className="inline-flex items-center gap-1.5 rounded-full border border-line bg-paper px-3 py-1.5 text-xs font-bold text-ink transition hover:border-policy-blue hover:text-policy-blue"
              >
                {copiedAll ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-policy-green" />
                    已复制全部清单
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" />
                    导出全部清单
                  </>
                )}
              </button>
            ) : null}

            {authenticated ? (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-policy-green-soft px-3 py-1.5 text-xs font-bold text-policy-green">
                <Cloud className="h-3.5 w-3.5" />
                已开启云端同步
              </span>
            ) : (
              <a
                href={`${INDEX_PORTAL_URL}/auth?next=${encodeURIComponent(
                  typeof window !== "undefined" ? window.location.href : ""
                )}`}
                className="inline-flex items-center gap-1.5 rounded-full border border-line bg-paper px-3 py-1.5 text-xs font-bold text-ink hover:border-policy-green"
              >
                <HardDrive className="h-3.5 w-3.5 text-sub" />
                本地保存中 · 登录同步多设备
              </a>
            )}
          </div>
        </div>

        {/* 国家筛选与总进度条 */}
        {!loading && entries.length > 0 ? (
          <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-line pt-3.5">
            <div className="flex flex-wrap gap-1.5">
              {countryList.length > 1 ? (
                <>
                  <button
                    type="button"
                    onClick={() => setFilterCountry("ALL")}
                    className={`rounded-full border px-3 py-1 text-xs font-bold ${
                      filterCountry === "ALL"
                        ? "border-ink bg-ink text-white"
                        : "border-line bg-paper text-ink"
                    }`}
                  >
                    全部 ({entries.length})
                  </button>
                  {countryList.map(([cc, cnt]) => {
                    const meta = getCountryMeta(cc);
                    return (
                      <button
                        key={cc}
                        type="button"
                        onClick={() => setFilterCountry(cc)}
                        className={`rounded-full border px-3 py-1 text-xs font-bold ${
                          filterCountry === cc
                            ? "border-ink bg-ink text-white"
                            : "border-line bg-paper text-ink hover:border-policy-green"
                        }`}
                      >
                        {meta.flag} {meta.name} ({cnt})
                      </button>
                    );
                  })}
                </>
              ) : (
                <span className="text-xs font-bold text-sub">
                  共收藏 {visibleEntries.length} 项政策
                </span>
              )}
            </div>

            {overallStats.totalReq > 0 ? (
              <span className="text-xs font-bold text-policy-green">
                材料总进度：{overallStats.doneReq} / {overallStats.totalReq} 项
              </span>
            ) : null}
          </div>
        ) : null}
      </div>

      {loading ? (
        <div className="rounded-panel border border-line bg-white p-8 text-center text-sm text-sub">
          正在加载你的清单...
        </div>
      ) : entries.length === 0 ? (
        <div className="rounded-panel border border-dashed border-line-strong bg-white p-10 text-center">
          <p className="text-base font-extrabold text-ink">清单还是空的</p>
          <p className="mt-1.5 text-xs text-sub">
            浏览任意政策时点右上角星星，或在详情页勾选所需材料，都会自动收录到这里。
          </p>
          <Link
            href="/policies"
            className="mt-4 inline-flex items-center gap-1.5 rounded-full bg-ink px-4 py-2 text-xs font-bold text-white"
          >
            去政策库逛逛 <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      ) : (
        <div className="grid gap-3">
          {visibleEntries.map((entry) => {
            const policy = policiesMap[entry.policyId];
            const country = getCountryMeta(policy?.countryCode || entry.countryCode);
            const totalReq = policy?.requirementsZh?.length ?? 0;
            const doneReq = entry.checkedRequirements.filter((i) => totalReq === 0 || i < totalReq).length;
            const pct = totalReq > 0 ? Math.round((doneReq / totalReq) * 100) : 0;
            const slug = policy?.slug || entry.slug;

            return (
              <article
                key={entry.policyId}
                className="rounded-card border border-line bg-white p-4 shadow-card"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <Link
                        href={`/countries/${country.code}`}
                        className="rounded-md bg-paper px-2 py-0.5 text-xs font-bold text-ink hover:text-policy-green"
                      >
                        {country.flag} {country.name}
                      </Link>
                      {policy?.category ? (
                        <span className="rounded-md bg-policy-blue-soft px-2 py-0.5 text-xs font-semibold text-policy-blue">
                          {policy.category}
                        </span>
                      ) : null}
                      {policy?.status === "archived" ? (
                        <span className="rounded-md bg-stone-200 px-2 py-0.5 text-xs font-bold text-sub">
                          官方已下架
                        </span>
                      ) : null}
                    </div>

                    <Link
                      href={slug ? `/policies/${slug}` : "/policies"}
                      className="mt-2 block text-base font-extrabold text-ink hover:text-policy-green"
                    >
                      {policy?.titleZh || entry.titleZh || "已收藏政策"}
                    </Link>

                    {totalReq > 0 ? (
                      <div className="mt-2.5 max-w-md">
                        <div className="flex items-center justify-between text-xs font-semibold">
                          <span className="text-sub">材料准备进度</span>
                          <span className="text-policy-green">
                            {doneReq} / {totalReq} 项 ({pct}%)
                          </span>
                        </div>
                        <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-paper">
                          <div
                            className="h-full rounded-full bg-policy-green"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </div>
                    ) : null}

                    {entry.note ? (
                      <p className="mt-2.5 rounded-xl bg-paper/80 px-3 py-2 text-xs text-ink">
                        备注：{entry.note}
                      </p>
                    ) : null}
                  </div>

                  <div className="flex shrink-0 items-center gap-2">
                    {slug ? (
                      <Link
                        href={`/policies/${slug}`}
                        className="rounded-full bg-ink px-3 py-1.5 text-xs font-bold text-white hover:bg-policy-green"
                      >
                        继续办
                      </Link>
                    ) : null}
                    <button
                      type="button"
                      onClick={() => removeEntry(entry)}
                      aria-label="移出清单"
                      className="rounded-full border border-line p-1.5 text-sub hover:border-policy-red hover:text-policy-red"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
