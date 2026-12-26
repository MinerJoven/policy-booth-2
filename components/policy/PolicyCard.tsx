import Link from "next/link";
import { BookmarkButton } from "@/components/policy/BookmarkButton";
import { getCountryMeta } from "@/lib/constants";
import type { PolicyV2 } from "@/lib/types-v2";
import { formatDate } from "@/lib/utils";

interface PolicyCardProps {
  policy: PolicyV2;
}

const SEVEN_DAYS_MS = 7 * 24 * 60 * 60 * 1000;

export function PolicyCard({ policy }: PolicyCardProps) {
  const country = getCountryMeta(policy.countryCode);
  const now = Date.now();
  const createdMs = policy.createdAt ? new Date(policy.createdAt).getTime() : 0;
  const isNew = createdMs > 0 && now - createdMs < SEVEN_DAYS_MS;
  const hasRevision = Boolean(policy.changeSummaryZh);
  const reqCount = policy.requirementsZh?.length ?? 0;
  const hasGuide = reqCount > 0 || Boolean(policy.feesZh) || Boolean(policy.durationZh) || (policy.stepsZh?.length ?? 0) > 0;
  const showRegion =
    policy.regionName &&
    policy.regionName !== "联邦" &&
    policy.regionName !== "Deutschland" &&
    policy.regionName !== country.name &&
    policy.regionName !== country.nativeName;

  return (
    <article
      className={`group relative min-w-0 overflow-hidden rounded-card border border-line bg-white p-4 shadow-card transition hover:-translate-y-0.5 hover:border-line-strong hover:shadow-soft ${
        policy.status === "archived" ? "opacity-65" : ""
      }`}
    >
      {/* 顶行：国家/地区 + 状态徽章 + 收藏 */}
      <div className="flex items-start justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          <Link
            href={`/countries/${policy.countryCode}`}
            className="inline-flex items-center gap-1 rounded-md bg-paper px-2 py-0.5 text-xs font-bold text-ink transition hover:bg-policy-green-soft hover:text-policy-green"
          >
            <span>{country.flag}</span>
            <span>{country.name}</span>
            {showRegion ? <span className="font-medium text-sub">· {policy.regionName}</span> : null}
          </Link>

          <span className="rounded-md bg-policy-blue-soft px-2 py-0.5 text-xs font-semibold text-policy-blue">
            {policy.category}
          </span>

          {policy.status === "archived" ? (
            <span className="rounded-md bg-stone-200 px-2 py-0.5 text-xs font-bold text-sub">
              官方已下架
            </span>
          ) : null}

          {isNew && policy.status !== "archived" ? (
            <span className="rounded-md bg-policy-green-soft px-2 py-0.5 text-xs font-bold text-policy-green">
              新收录
            </span>
          ) : null}

          {hasRevision && policy.status !== "archived" ? (
            <span className="rounded-md bg-policy-red-soft px-2 py-0.5 text-xs font-bold text-policy-red">
              刚修订
            </span>
          ) : null}

          {hasGuide && !isNew && !hasRevision ? (
            <span className="rounded-md bg-policy-green-soft px-2 py-0.5 text-xs font-semibold text-policy-green">
              含办事清单
            </span>
          ) : null}
        </div>

        <BookmarkButton
          policyId={policy.id}
          slug={policy.slug}
          titleZh={policy.titleZh}
          countryCode={policy.countryCode}
        />
      </div>

      {/* 标题与摘要 */}
      <Link href={`/policies/${policy.slug}`} className="focus-ring mt-2.5 block rounded-lg">
        <h3 className="text-base font-extrabold leading-snug text-ink transition group-hover:text-policy-green sm:text-[17px]">
          {policy.titleZh}
        </h3>
        {policy.titleOrig ? (
          <p className="mt-0.5 truncate text-xs text-sub">{policy.titleOrig}</p>
        ) : null}
        <p className="mt-2 line-clamp-2 text-sm leading-relaxed text-ink/80">{policy.summaryZh}</p>
      </Link>

      {/* 结构化要点快览（费用/周期/材料数） */}
      {policy.feesZh || policy.durationZh || reqCount > 0 ? (
        <div className="mt-3 flex flex-wrap gap-1.5">
          {policy.feesZh && policy.feesZh !== "未查到" ? (
            <span
              title={policy.feesZh}
              className="max-w-[200px] truncate rounded-md bg-policy-gold-soft px-2 py-0.5 text-xs font-semibold text-policy-gold"
            >
              费用：{policy.feesZh}
            </span>
          ) : null}
          {policy.durationZh && policy.durationZh !== "未查到" ? (
            <span
              title={policy.durationZh}
              className="max-w-[180px] truncate rounded-md bg-paper px-2 py-0.5 text-xs font-medium text-ink/80"
            >
              时限：{policy.durationZh}
            </span>
          ) : null}
          {reqCount > 0 ? (
            <span className="rounded-md bg-paper px-2 py-0.5 text-xs font-medium text-ink/80">
              材料 {reqCount} 项
            </span>
          ) : null}
        </div>
      ) : null}

      {/* 底行：来源机构与更新时间 */}
      <div className="mt-3 flex items-center justify-between gap-2 border-t border-line pt-2.5 text-xs text-sub">
        <span className="truncate">{policy.sourceName || policy.publisher}</span>
        <span className="shrink-0">同步 {formatDate(policy.lastFetchedAt || policy.updatedAt)}</span>
      </div>
    </article>
  );
}
