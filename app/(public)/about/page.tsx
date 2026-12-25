import { DisclaimerBanner } from "@/components/layout/DisclaimerBanner";
import { COUNTRIES, SITE_NAME } from "@/lib/constants";

const sections = [
  {
    title: "本站定位",
    body: "面向已在欧洲或计划来欧洲的中国人，把欧盟及各国政府官方的签证、居留、工作、留学、税务、医保与生活政策同步整理成清晰的中文办事清单。"
  },
  {
    title: "官方数据同步与下架机制",
    body: "每日自动检测各国政府官方 API、开放数据集、Sitemap 与官方页面指纹。发现原文实质改动时自动重译并记录到「变动雷达」；若官方页面连续多次 404/410 失效，则自动归档下架并在历史页给出提醒。"
  },
  {
    title: "质量把关",
    body: "所有新抓取条目必须完整经过正文抽取、AI 中文提炼与必填结构化校验后才对外展示，绝不露出未翻译半成品，并始终附官方原链方便核验。"
  },
  {
    title: "免责边界",
    body: "本站仅作官方公开信息的中文辅助阅读与索引，不构成法律、移民或税务个案建议。提交材料、缴费或做重大决定前，请务必点击官方原文核对最新要求。"
  }
];

export default function AboutPage() {
  return (
    <section className="mx-auto max-w-4xl space-y-5 px-4 py-6 sm:px-5">
      <div className="rounded-panel border border-line bg-white p-5 shadow-card sm:p-6">
        <p className="text-xs font-extrabold uppercase tracking-wider text-policy-green">SOURCE & RULES</p>
        <h1 className="mt-1 text-2xl font-extrabold text-ink sm:text-3xl">关于 {SITE_NAME}</h1>
        <p className="mt-2 text-sm leading-relaxed text-sub">
          数据来源清单、每日自动更新规则与风险提示。
        </p>
      </div>

      <DisclaimerBanner />

      <div className="grid gap-3 sm:grid-cols-2">
        {sections.map((section) => (
          <section key={section.title} className="rounded-card border border-line bg-white p-5 shadow-card">
            <h2 className="text-base font-extrabold text-ink">{section.title}</h2>
            <p className="mt-2 text-sm leading-7 text-sub">{section.body}</p>
          </section>
        ))}
      </div>

      <section className="rounded-panel border border-line bg-white p-5 shadow-card">
        <h2 className="text-base font-extrabold text-ink">官方来源覆盖规划</h2>
        <div className="mt-3 grid gap-2.5 sm:grid-cols-2">
          {COUNTRIES.map((c) => (
            <div key={c.code} className="flex items-start justify-between gap-2 rounded-xl border border-line bg-paper/60 p-3">
              <div>
                <p className="text-sm font-bold text-ink">
                  {c.flag} {c.name}
                </p>
                <p className="mt-0.5 text-xs text-sub">{c.officialHint}</p>
              </div>
              <span
                className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold ${
                  c.tier <= 1
                    ? "bg-policy-green-soft text-policy-green"
                    : "bg-paper text-sub"
                }`}
              >
                {c.tier <= 1 ? "首批主力" : "持续扩展"}
              </span>
            </div>
          ))}
        </div>
      </section>
    </section>
  );
}
