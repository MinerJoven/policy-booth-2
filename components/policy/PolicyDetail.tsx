import Link from "next/link";
import {
  ArrowLeft,
  Briefcase,
  CalendarDays,
  CheckCircle2,
  Clock,
  Coins,
  ExternalLink,
  Landmark,
  ListChecks,
  RefreshCw
} from "lucide-react";
import { DisclaimerBanner } from "@/components/layout/DisclaimerBanner";
import { BookmarkButton } from "@/components/policy/BookmarkButton";
import { CopySummaryButton } from "@/components/policy/CopySummaryButton";
import { FeedbackButton } from "@/components/policy/FeedbackButton";
import { GlossaryCards } from "@/components/policy/GlossaryCards";
import { InteractiveChecklist } from "@/components/policy/InteractiveChecklist";
import { getCountryMeta, LEGAL_DISCLAIMER } from "@/lib/constants";
import type { PolicyV2 } from "@/lib/types-v2";
import { formatDate } from "@/lib/utils";

interface PolicyDetailProps {
  policy: PolicyV2;
}

function safeExternalUrl(raw: string): string {
  try {
    const u = new URL(raw);
    return u.protocol === "http:" || u.protocol === "https:" ? u.href : "#";
  } catch {
    return "#";
  }
}

function getFreshnessLabel(iso?: string): string {
  if (!iso) return "已核验";
  const diffMs = Date.now() - new Date(iso).getTime();
  const days = Math.floor(diffMs / (24 * 60 * 60 * 1000));
  if (days <= 0) return "今日已核验";
  if (days === 1) return "昨日已核验";
  if (days <= 7) return `${days} 天前核验`;
  return formatDate(iso);
}

export function PolicyDetail({ policy }: PolicyDetailProps) {
  const country = getCountryMeta(policy.countryCode);
  const officialHref = safeExternalUrl(policy.sourceUrl);
  const hasFee = Boolean(policy.feesZh && policy.feesZh !== "未查到");
  const hasDuration = Boolean(policy.durationZh && policy.durationZh !== "未查到");
  const hasChecklist = (policy.requirementsZh?.length ?? 0) > 0;
  const hasSteps = (policy.stepsZh?.length ?? 0) > 0;
  const hasGlossary = (policy.glossaryZh?.length ?? 0) > 0;
  const freshness = getFreshnessLabel(policy.lastCheckedAt || policy.lastFetchedAt);
  const isWorkRelated =
    policy.category === "工作与蓝卡" ||
    policy.tags.some((t) => /工作|蓝卡|求职|就业/.test(t));

  return (
    <article className="mx-auto max-w-4xl px-4 py-6 sm:px-5 sm:py-8">
      {/* 返回 + 分享/收藏操作行 */}
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex flex-wrap items-center gap-2">
          <Link
            href={`/countries/${policy.countryCode}`}
            className="focus-ring inline-flex items-center gap-1.5 rounded-full border border-line bg-white px-3 py-1.5 text-xs font-bold text-sub shadow-card transition hover:border-policy-green hover:text-policy-green"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            {country.flag} {country.name}落地指南
          </Link>
          <Link
            href={`/policies?country=${policy.countryCode}&category=${encodeURIComponent(policy.category)}`}
            className="hidden rounded-full border border-line bg-paper px-3 py-1.5 text-xs font-semibold text-sub transition hover:text-ink sm:inline-flex"
          >
            同类政策 →
          </Link>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <CopySummaryButton
            countryFlag={country.flag}
            countryName={country.name}
            titleZh={policy.titleZh}
            feesZh={policy.feesZh}
            durationZh={policy.durationZh}
            requirements={policy.requirementsZh ?? []}
            sourceUrl={officialHref}
          />
          <BookmarkButton
            policyId={policy.id}
            slug={policy.slug}
            titleZh={policy.titleZh}
            countryCode={policy.countryCode}
            withLabel
          />
        </div>
      </div>

      {/* 状态告警：已下架或刚修订 */}
      <div className="mt-4 space-y-3">
        {policy.status === "archived" ? (
          <DisclaimerBanner tone="warning">
            该官方页面近期检测已失效或迁址，系统已自动下架。下方内容仅作历史参考，请以该国政府最新公告为准。
          </DisclaimerBanner>
        ) : null}

        {policy.changeSummaryZh ? (
          <div className="rounded-card border border-amber-200 bg-policy-gold-soft p-4">
            <p className="flex items-center gap-1.5 text-xs font-extrabold text-policy-gold">
              <RefreshCw className="h-3.5 w-3.5" />
              最近官方变动摘要
            </p>
            <p className="mt-1.5 text-sm leading-relaxed text-ink">{policy.changeSummaryZh}</p>
          </div>
        ) : null}
      </div>

      {/* 标题主卡 */}
      <header className="mt-4 rounded-panel border border-line bg-white p-5 shadow-card sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <Link
              href={`/countries/${policy.countryCode}`}
              className="inline-flex items-center gap-1 rounded-md bg-paper px-2.5 py-1 text-xs font-bold text-ink hover:bg-policy-green-soft hover:text-policy-green"
            >
              {country.flag} {country.name}
              {policy.regionName && policy.regionName !== country.name && policy.regionName !== "联邦"
                ? ` · ${policy.regionName}`
                : ""}
            </Link>
            <Link
              href={`/policies?country=${policy.countryCode}&category=${encodeURIComponent(policy.category)}`}
              className="rounded-md bg-policy-blue-soft px-2.5 py-1 text-xs font-bold text-policy-blue hover:opacity-85"
            >
              {policy.category}
            </Link>
            <span className="rounded-md bg-paper px-2.5 py-1 text-xs font-medium text-sub">
              {policy.regionLevel}
            </span>
          </div>

          <span className="inline-flex items-center gap-1 rounded-full bg-policy-green-soft px-2.5 py-0.5 text-[11px] font-bold text-policy-green">
            <CheckCircle2 className="h-3 w-3" />
            {freshness}
          </span>
        </div>

        <h1 className="mt-3 text-2xl font-extrabold leading-tight text-ink sm:text-3xl">
          {policy.titleZh}
        </h1>
        {policy.titleOrig ? (
          <p className="mt-1.5 text-sm leading-6 text-sub">{policy.titleOrig}</p>
        ) : null}

        {/* 摘要直出 */}
        <p className="mt-4 rounded-xl bg-paper/70 p-4 text-sm leading-7 text-ink sm:text-[15px]">
          {policy.summaryZh}
        </p>

        {/* 标签与适用人群 */}
        {policy.targetGroups.length > 0 || policy.tags.length > 0 ? (
          <div className="mt-4 flex flex-wrap gap-1.5">
            {policy.targetGroups.map((g) => (
              <Link
                key={`g-${g}`}
                href={`/policies?country=${policy.countryCode}&target_group=${encodeURIComponent(g)}`}
                className="rounded-full bg-policy-green-soft px-2.5 py-0.5 text-xs font-semibold text-policy-green hover:underline"
              >
                {g}
              </Link>
            ))}
            {policy.tags.map((tag) => (
              <Link
                key={`t-${tag}`}
                href={`/policies?country=${policy.countryCode}&tag=${encodeURIComponent(tag)}`}
                className="rounded-full border border-line bg-white px-2.5 py-0.5 text-xs font-medium text-sub hover:border-policy-green hover:text-ink"
              >
                #{tag}
              </Link>
            ))}
          </div>
        ) : null}

        {/* 页内快速锚点导航（方便手机端一跳直达） */}
        <div className="mt-4 flex flex-wrap gap-1.5 border-t border-line pt-3.5 text-xs font-bold">
          {hasChecklist ? (
            <a
              href="#checklist"
              className="rounded-full bg-paper px-3 py-1 text-ink transition hover:bg-policy-green-soft hover:text-policy-green"
            >
              材料清单 ({policy.requirementsZh.length})
            </a>
          ) : null}
          {hasSteps ? (
            <a
              href="#steps"
              className="rounded-full bg-paper px-3 py-1 text-ink transition hover:bg-policy-blue-soft hover:text-policy-blue"
            >
              办理步骤 ({policy.stepsZh.length})
            </a>
          ) : null}
          {hasGlossary ? (
            <a
              href="#glossary"
              className="rounded-full bg-paper px-3 py-1 text-ink transition hover:bg-policy-gold-soft hover:text-policy-gold"
            >
              官方原词 ({policy.glossaryZh.length})
            </a>
          ) : null}
          <a
            href="#official"
            className="rounded-full bg-paper px-3 py-1 text-ink transition hover:bg-ink hover:text-white"
          >
            直达官网
          </a>
        </div>
      </header>

      {/* 三联速览指标卡 */}
      <section className="mt-4 grid gap-3 sm:grid-cols-3">
        <div className="rounded-card border border-line bg-white p-4 shadow-card">
          <p className="flex items-center gap-1.5 text-xs font-bold text-sub">
            <Coins className="h-4 w-4 text-policy-gold" />
            官方费用
          </p>
          <p className="mt-1.5 text-sm font-bold text-ink">
            {hasFee ? policy.feesZh : "官网未列明 / 按个案计费"}
          </p>
        </div>

        <div className="rounded-card border border-line bg-white p-4 shadow-card">
          <p className="flex items-center gap-1.5 text-xs font-bold text-sub">
            <Clock className="h-4 w-4 text-policy-blue" />
            办理周期
          </p>
          <p className="mt-1.5 text-sm font-bold text-ink">
            {hasDuration ? policy.durationZh : "以当地窗口排期为准"}
          </p>
        </div>

        <div className="rounded-card border border-line bg-white p-4 shadow-card">
          <p className="flex items-center gap-1.5 text-xs font-bold text-sub">
            <CalendarDays className="h-4 w-4 text-policy-green" />
            最近核验同步
          </p>
          <p className="mt-1.5 text-sm font-bold text-ink">
            {formatDate(policy.lastCheckedAt || policy.lastFetchedAt)}
          </p>
          <p className="mt-0.5 truncate text-xs text-sub">{policy.sourceName || policy.publisher}</p>
        </div>
      </section>

      {/* 主体办事内容 */}
      <div className="mt-5 space-y-5">
        {/* 可勾选材料清单 + 个人备注 */}
        <div id="checklist" className="scroll-mt-20">
          <InteractiveChecklist
            policyId={policy.id}
            slug={policy.slug}
            titleZh={policy.titleZh}
            countryCode={policy.countryCode}
            requirements={policy.requirementsZh ?? []}
          />
        </div>

        {/* 分步办理流程 */}
        {hasSteps ? (
          <section
            id="steps"
            className="scroll-mt-20 rounded-card border border-line bg-white p-4 shadow-card sm:p-5"
          >
            <h2 className="flex items-center gap-2 text-base font-extrabold text-ink">
              <ListChecks className="h-4 w-4 text-policy-blue" />
              办理步骤
            </h2>
            <ol className="mt-3.5 space-y-2.5">
              {policy.stepsZh.map((step, i) => (
                <li
                  key={i}
                  className="flex items-start gap-3 rounded-xl border border-line bg-paper/50 px-3.5 py-3 text-sm leading-relaxed text-ink"
                >
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-policy-blue text-xs font-extrabold text-white">
                    {i + 1}
                  </span>
                  <span className="flex-1">{step}</span>
                </li>
              ))}
            </ol>
          </section>
        ) : null}

        {/* 官方外文术语速查 */}
        {hasGlossary ? (
          <div id="glossary" className="scroll-mt-20">
            <GlossaryCards items={policy.glossaryZh} />
          </div>
        ) : null}

        {/* 官方来源与行动入口 */}
        <section
          id="official"
          className="scroll-mt-20 rounded-card border border-line bg-white p-5 shadow-card"
        >
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="min-w-0">
              <p className="flex items-center gap-1.5 text-xs font-bold text-sub">
                <Landmark className="h-3.5 w-3.5 text-policy-green" />
                官方发布机构
              </p>
              <p className="mt-1 text-sm font-bold text-ink">{policy.publisher}</p>
              <p className="mt-0.5 truncate text-xs text-sub">{policy.sourceUrl}</p>
            </div>
            <a
              href={officialHref}
              target="_blank"
              rel="noreferrer"
              className="focus-ring inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-ink px-4 py-2.5 text-sm font-bold text-white transition hover:bg-policy-green"
            >
              前往官方原文
              <ExternalLink className="h-4 w-4" />
            </a>
          </div>

          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-line pt-3.5">
            <FeedbackButton policyId={policy.id} />
            <Link
              href={`/compare?countries=${policy.countryCode === "DE" ? "DE,NL,UK" : `${policy.countryCode},DE`}&category=${encodeURIComponent(policy.category)}`}
              className="text-xs font-bold text-policy-blue hover:underline"
            >
              对比欧洲其他国家同类政策 →
            </Link>
          </div>
        </section>

        {/* 工作类政策生态联动 */}
        {isWorkRelated ? (
          <div className="flex flex-col gap-3 rounded-card border border-line bg-policy-green-soft/60 p-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-2.5">
              <Briefcase className="mt-0.5 h-5 w-5 shrink-0 text-policy-green" />
              <div>
                <p className="text-sm font-bold text-ink">顺手看看欧洲招聘岗位？</p>
                <p className="text-xs text-sub">同步查看已翻译的德国联邦劳动局实时岗位</p>
              </div>
            </div>
            <Link
              href="/jobs"
              className="inline-flex shrink-0 items-center justify-center rounded-full bg-policy-green px-4 py-2 text-xs font-bold text-white hover:opacity-90"
            >
              去招聘页
            </Link>
          </div>
        ) : null}

        <DisclaimerBanner>{LEGAL_DISCLAIMER}</DisclaimerBanner>
      </div>
    </article>
  );
}
