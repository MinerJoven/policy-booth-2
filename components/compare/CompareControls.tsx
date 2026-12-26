"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { Search, Sparkles, X } from "lucide-react";
import { CATEGORIES, COUNTRIES, EUROPE_SUBREGIONS } from "@/lib/constants";

interface CompareControlsProps {
  selectedCountries: string[];
  selectedCategory: string;
  keyword: string;
  countryCounts: Record<string, number>;
}

const COMPARE_PRESETS = [
  { label: "德 / 英 / 荷 · 工签蓝卡", countries: ["DE", "UK", "NL"], category: "工作与蓝卡", q: "" },
  { label: "德 / 瑞 / 奥 · 永居入籍", countries: ["DE", "CH", "AT"], category: "入籍与长期居留", q: "" },
  { label: "北欧三强 · 居留与税务", countries: ["SE", "FI", "DK"], category: "税务与社保", q: "" },
  { label: "德 / 法 / 西 · 换驾照", countries: ["DE", "FR", "ES"], category: "交通与驾照", q: "" }
];

export function CompareControls({
  selectedCountries,
  selectedCategory,
  keyword,
  countryCounts
}: CompareControlsProps) {
  const router = useRouter();
  const [kwInput, setKwInput] = useState(keyword);

  function pushNext(countries: string[], category: string, q: string) {
    const params = new URLSearchParams();
    if (countries.length > 0) params.set("countries", countries.join(","));
    if (category) params.set("category", category);
    if (q.trim()) params.set("q", q.trim());
    router.replace(`/compare?${params.toString()}`);
  }

  function toggleCountry(code: string) {
    let next: string[];
    if (selectedCountries.includes(code)) {
      if (selectedCountries.length <= 1) return;
      next = selectedCountries.filter((c) => c !== code);
    } else {
      next = [...selectedCountries, code].slice(-3);
    }
    pushNext(next, selectedCategory, kwInput);
  }

  function handleKeywordSubmit(e: FormEvent) {
    e.preventDefault();
    pushNext(selectedCountries, selectedCategory, kwInput);
  }

  return (
    <div className="space-y-4 rounded-panel border border-line bg-white p-4 shadow-card sm:p-5">
      {/* 快捷对比组合 */}
      <div className="flex flex-wrap items-center gap-1.5">
        <span className="inline-flex items-center gap-1 text-xs font-bold text-sub">
          <Sparkles className="h-3.5 w-3.5 text-policy-gold" />
          热门组合：
        </span>
        {COMPARE_PRESETS.map((preset) => (
          <button
            key={preset.label}
            type="button"
            onClick={() => {
              setKwInput(preset.q);
              pushNext(preset.countries, preset.category, preset.q);
            }}
            className="rounded-full border border-line bg-paper px-2.5 py-1 text-xs font-semibold text-ink transition hover:border-policy-blue hover:bg-white hover:text-policy-blue"
          >
            {preset.label}
          </button>
        ))}
      </div>

      {/* 按区域分组选 2–3 个国家 */}
      <div>
        <p className="text-xs font-bold text-sub">
          1. 选择 2–3 个国家并排对比（已选 {selectedCountries.length} / 3）
        </p>
        <div className="mt-2 space-y-2">
          {EUROPE_SUBREGIONS.map((grp) => {
            const grpCountries = COUNTRIES.filter((c) => c.regionGroup === grp.id);
            return (
              <div key={grp.id} className="flex flex-wrap items-center gap-1.5">
                <span className="w-20 shrink-0 text-[11px] font-bold text-sub">{grp.label}</span>
                {grpCountries.map((c) => {
                  const on = selectedCountries.includes(c.code);
                  const cnt = countryCounts[c.code] ?? 0;
                  return (
                    <button
                      key={c.code}
                      type="button"
                      onClick={() => toggleCountry(c.code)}
                      className={`rounded-full border px-3 py-1 text-xs font-bold transition ${
                        on
                          ? "border-ink bg-ink text-white"
                          : "border-line bg-paper text-ink hover:border-policy-green"
                      }`}
                    >
                      {c.flag} {c.name} {cnt > 0 ? `(${cnt})` : ""}
                    </button>
                  );
                })}
              </div>
            );
          })}
        </div>
      </div>

      {/* 选主题 + 关键词精筛 */}
      <div className="grid gap-3.5 border-t border-line pt-3.5 lg:grid-cols-[1fr_280px]">
        <div>
          <p className="text-xs font-bold text-sub">2. 选择对比主题</p>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {CATEGORIES.filter((c) => c.value !== "其他").map((cat) => {
              const on = selectedCategory === cat.value;
              return (
                <button
                  key={cat.value}
                  type="button"
                  onClick={() => pushNext(selectedCountries, cat.value, kwInput)}
                  className={`rounded-full border px-3 py-1.5 text-xs font-bold transition ${
                    on
                      ? "border-policy-green bg-policy-green text-white"
                      : "border-line bg-paper/70 text-ink hover:border-policy-green"
                  }`}
                >
                  {cat.icon} {cat.short}
                </button>
              );
            })}
          </div>
        </div>

        <form onSubmit={handleKeywordSubmit}>
          <p className="text-xs font-bold text-sub">3. 主题内关键词聚焦（可选）</p>
          <div className="mt-2 flex items-center gap-1.5 rounded-xl border border-line bg-paper/60 px-2.5 py-1">
            <Search className="h-3.5 w-3.5 shrink-0 text-sub" />
            <input
              type="text"
              value={kwInput}
              onChange={(e) => setKwInput(e.target.value)}
              placeholder="如：蓝卡 / 退税 / 驾照"
              className="h-8 min-w-0 flex-1 bg-transparent text-xs text-ink outline-none placeholder:text-sub/70"
            />
            {kwInput ? (
              <button
                type="button"
                aria-label="清空关键词"
                onClick={() => {
                  setKwInput("");
                  pushNext(selectedCountries, selectedCategory, "");
                }}
                className="text-sub hover:text-ink"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            ) : null}
            <button
              type="submit"
              className="rounded-lg bg-ink px-2.5 py-1 text-xs font-bold text-white hover:bg-policy-green"
            >
              筛选
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
