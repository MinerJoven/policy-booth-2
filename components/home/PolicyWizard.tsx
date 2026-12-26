"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, Sparkles } from "lucide-react";
import { COUNTRIES, WIZARD_INTENTS } from "@/lib/constants";

interface PolicyWizardProps {
  activeCountryCodes: string[];
}

export function PolicyWizard({ activeCountryCodes }: PolicyWizardProps) {
  const router = useRouter();
  const availableCountries = COUNTRIES.filter(
    (c) => activeCountryCodes.includes(c.code) || c.tier <= 1
  );
  const [stage, setStage] = useState<"pre" | "in">("in");
  const [country, setCountry] = useState<string>("DE");
  const [intent, setIntent] = useState<string>("work");

  function handleGo() {
    const intentObj = WIZARD_INTENTS.find((item) => item.id === intent);
    const params = new URLSearchParams();
    if (country && country !== "ALL") params.set("country", country);
    if (intentObj?.categories[0]) {
      params.set("category", intentObj.categories[0]);
    }
    if (stage === "pre") {
      params.set("stage", "pre");
    }
    router.push(`/policies?${params.toString()}`);
  }

  return (
    <section className="overflow-hidden rounded-panel border border-line bg-white p-4 shadow-card sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-policy-green-soft text-policy-green">
            <Sparkles className="h-4 w-4" />
          </span>
          <div>
            <h2 className="text-sm font-extrabold text-ink sm:text-base">3 秒定位必看政策</h2>
            <p className="text-xs text-sub">选国家 + 目的，直接筛出对口官方指南</p>
          </div>
        </div>

        <div className="inline-flex rounded-full bg-paper p-0.5 text-xs font-bold">
          <button
            type="button"
            onClick={() => setStage("pre")}
            className={`rounded-full px-3 py-1 transition ${
              stage === "pre" ? "bg-ink text-white" : "text-sub hover:text-ink"
            }`}
          >
            准备来欧洲
          </button>
          <button
            type="button"
            onClick={() => setStage("in")}
            className={`rounded-full px-3 py-1 transition ${
              stage === "in" ? "bg-ink text-white" : "text-sub hover:text-ink"
            }`}
          >
            已在欧洲
          </button>
        </div>
      </div>

      {/* 选国家 */}
      <div className="mt-3.5">
        <p className="text-xs font-bold text-sub">1. 目标国家 / 区域</p>
        <div className="no-scrollbar mt-1.5 flex gap-1.5 overflow-x-auto pb-1">
          {availableCountries.map((c) => (
            <button
              key={c.code}
              type="button"
              onClick={() => setCountry(c.code)}
              className={`shrink-0 rounded-full border px-3 py-1.5 text-xs font-bold transition ${
                country === c.code
                  ? "border-ink bg-ink text-white"
                  : "border-line bg-paper/70 text-ink hover:border-line-strong"
              }`}
            >
              {c.flag} {c.name}
            </button>
          ))}
        </div>
      </div>

      {/* 选目的 */}
      <div className="mt-3">
        <p className="text-xs font-bold text-sub">2. 你现在最关心的事</p>
        <div className="mt-1.5 flex flex-wrap gap-1.5">
          {WIZARD_INTENTS.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setIntent(item.id)}
              className={`rounded-full border px-3 py-1.5 text-xs font-bold transition ${
                intent === item.id
                  ? "border-policy-green bg-policy-green text-white"
                  : "border-line bg-paper/70 text-ink hover:border-policy-green"
              }`}
            >
              {item.icon} {item.label}
            </button>
          ))}
        </div>
      </div>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => router.push(`/countries/${country}`)}
          className="text-xs font-bold text-policy-blue hover:underline"
        >
          或者直接看该国完整落地时间轴 →
        </button>
        <button
          type="button"
          onClick={handleGo}
          className="focus-ring inline-flex items-center gap-1.5 rounded-xl bg-ink px-4 py-2 text-xs font-extrabold text-white transition hover:bg-policy-green sm:text-sm"
        >
          查看专属政策清单
          <ArrowRight className="h-4 w-4" />
        </button>
      </div>
    </section>
  );
}
