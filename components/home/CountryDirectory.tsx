"use client";

import { useState } from "react";
import Link from "next/link";
import { ChevronRight, Globe2 } from "lucide-react";
import { COUNTRIES, EUROPE_SUBREGIONS, type EuropeSubregion } from "@/lib/constants";

interface CountryDirectoryProps {
  countryCounts: Record<string, number>;
}

export function CountryDirectory({ countryCounts }: CountryDirectoryProps) {
  const [activeGroup, setActiveGroup] = useState<EuropeSubregion | "all">("all");

  const filtered =
    activeGroup === "all"
      ? COUNTRIES
      : COUNTRIES.filter((c) => c.regionGroup === activeGroup);

  const sorted = [...filtered].sort(
    (a, b) => (countryCounts[b.code] ?? 0) - (countryCounts[a.code] ?? 0)
  );

  return (
    <section className="overflow-hidden rounded-panel border border-line bg-white p-4 shadow-card sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-policy-blue-soft text-policy-blue">
            <Globe2 className="h-4 w-4" />
          </span>
          <div>
            <h2 className="text-sm font-extrabold text-ink sm:text-base">
              按国家进入落地指南（覆盖 17 国/区）
            </h2>
            <p className="text-xs text-sub">点进任意国家看“出发前 → 落地首月 → 稳定生活 → 永居入籍”全流程</p>
          </div>
        </div>
      </div>

      {/* 区域分组 Tab */}
      <div className="no-scrollbar mt-3 flex gap-1.5 overflow-x-auto pb-1">
        <button
          type="button"
          onClick={() => setActiveGroup("all")}
          className={`shrink-0 rounded-full border px-3 py-1 text-xs font-bold transition ${
            activeGroup === "all"
              ? "border-ink bg-ink text-white"
              : "border-line bg-paper text-sub hover:text-ink"
          }`}
        >
          全部 17 国/区
        </button>
        {EUROPE_SUBREGIONS.map((grp) => (
          <button
            key={grp.id}
            type="button"
            onClick={() => setActiveGroup(grp.id)}
            className={`shrink-0 rounded-full border px-3 py-1 text-xs font-bold transition ${
              activeGroup === grp.id
                ? "border-ink bg-ink text-white"
                : "border-line bg-paper text-sub hover:text-ink"
            }`}
          >
            {grp.label}
          </button>
        ))}
      </div>

      {/* 国家网格 */}
      <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">
        {sorted.map((c) => {
          const cnt = countryCounts[c.code] ?? 0;
          return (
            <Link
              key={c.code}
              href={`/countries/${c.code}`}
              className="focus-ring group flex items-center justify-between gap-1.5 rounded-xl border border-line bg-paper/65 px-3 py-2.5 transition hover:-translate-y-0.5 hover:border-policy-green hover:bg-white hover:shadow-card"
            >
              <div className="min-w-0">
                <p className="truncate text-sm font-extrabold text-ink group-hover:text-policy-green">
                  <span className="mr-1">{c.flag}</span>
                  {c.name}
                </p>
                <p className="mt-0.5 text-[11px] font-semibold text-sub">
                  {cnt > 0 ? `${cnt} 条指南` : "同步中"}
                </p>
              </div>
              <ChevronRight className="h-3.5 w-3.5 shrink-0 text-sub/60 transition group-hover:translate-x-0.5 group-hover:text-policy-green" />
            </Link>
          );
        })}
      </div>
    </section>
  );
}
