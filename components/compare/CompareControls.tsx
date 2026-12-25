"use client";

import { useRouter } from "next/navigation";
import { CATEGORIES, COUNTRIES } from "@/lib/constants";

interface CompareControlsProps {
  selectedCountries: string[];
  selectedCategory: string;
  countryCounts: Record<string, number>;
}

export function CompareControls({
  selectedCountries,
  selectedCategory,
  countryCounts
}: CompareControlsProps) {
  const router = useRouter();
  const options = COUNTRIES.filter((c) => (countryCounts[c.code] ?? 0) > 0 || c.tier <= 1);

  function pushNext(countries: string[], category: string) {
    const params = new URLSearchParams();
    if (countries.length > 0) params.set("countries", countries.join(","));
    if (category) params.set("category", category);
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
    pushNext(next, selectedCategory);
  }

  return (
    <div className="rounded-panel border border-line bg-white p-4 shadow-card sm:p-5 space-y-3.5">
      <div>
        <p className="text-xs font-bold text-sub">选择 2–3 个国家并排对比（最多选 3 个）</p>
        <div className="mt-2 flex flex-wrap gap-2">
          {options.map((c) => {
            const on = selectedCountries.includes(c.code);
            const cnt = countryCounts[c.code] ?? 0;
            return (
              <button
                key={c.code}
                type="button"
                onClick={() => toggleCountry(c.code)}
                className={`rounded-full border px-3.5 py-1.5 text-xs font-bold transition ${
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
      </div>

      <div>
        <p className="text-xs font-bold text-sub">选择对比主题</p>
        <div className="mt-2 flex flex-wrap gap-1.5">
          {CATEGORIES.filter((c) => c.value !== "其他").map((cat) => {
            const on = selectedCategory === cat.value;
            return (
              <button
                key={cat.value}
                type="button"
                onClick={() => pushNext(selectedCountries, cat.value)}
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
    </div>
  );
}
