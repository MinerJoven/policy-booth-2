"use client";

import { useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { SlidersHorizontal, X } from "lucide-react";
import { CATEGORIES, COUNTRIES, REGION_LEVELS, TARGET_GROUPS } from "@/lib/constants";

const sortOptions = [
  { value: "updated_at", label: "最近更新优先" },
  { value: "last_fetched", label: "最新同步优先" },
  { value: "view_count", label: "热门浏览优先" }
];

export function FilterPanel({ countryCounts = {} }: { countryCounts?: Record<string, number> }) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [mobileOpen, setMobileOpen] = useState(false);

  const country = searchParams.get("country") ?? "";
  const category = searchParams.get("category") ?? "";
  const regionLevel = searchParams.get("region_level") ?? "";
  const targetGroup = searchParams.get("target_group") ?? "";
  const hasGuide = searchParams.get("has_guide") === "1";
  const sort = searchParams.get("sort") ?? "updated_at";

  const activeCount = [country, category, regionLevel, targetGroup, hasGuide ? "1" : ""].filter(Boolean).length;

  function updateParam(key: string, value: string) {
    const params = new URLSearchParams(searchParams.toString());
    if (value) {
      params.set(key, value);
    } else {
      params.delete(key);
    }
    params.delete("page");
    const qs = params.toString();
    router.replace(qs ? `${pathname}?${qs}` : pathname);
  }

  function resetFilters() {
    router.replace(pathname);
    setMobileOpen(false);
  }

  const formContent = (
    <div className="grid gap-3.5">
      <SelectField
        label="国家 / 区域"
        value={country}
        onChange={(v) => updateParam("country", v)}
        options={[
          { value: "", label: "全部国家与欧盟" },
          ...COUNTRIES.filter((c) => (countryCounts[c.code] ?? 0) > 0 || c.tier <= 1).map((c) => ({
            value: c.code,
            label: `${c.flag} ${c.name}${countryCounts[c.code] ? ` (${countryCounts[c.code]})` : ""}`
          }))
        ]}
      />

      <SelectField
        label="政策主题"
        value={category}
        onChange={(v) => updateParam("category", v)}
        options={[
          { value: "", label: "全部主题" },
          ...CATEGORIES.map((c) => ({ value: c.value, label: `${c.icon} ${c.label}` }))
        ]}
      />

      <SelectField
        label="行政层级"
        value={regionLevel}
        onChange={(v) => updateParam("region_level", v)}
        options={[
          { value: "", label: "全部层级" },
          ...REGION_LEVELS.map((lv) => ({ value: lv, label: lv }))
        ]}
      />

      <SelectField
        label="适用人群"
        value={targetGroup}
        onChange={(v) => updateParam("target_group", v)}
        options={[
          { value: "", label: "全部人群" },
          ...TARGET_GROUPS.map((g) => ({ value: g, label: g }))
        ]}
      />

      <SelectField
        label="排序方式"
        value={sort}
        onChange={(v) => updateParam("sort", v)}
        options={sortOptions}
      />

      <label className="flex cursor-pointer items-center justify-between rounded-xl border border-line bg-paper/60 px-3 py-2.5 text-xs font-bold text-ink">
        <span>仅看含费用/材料办事指南</span>
        <input
          type="checkbox"
          checked={hasGuide}
          onChange={(e) => updateParam("has_guide", e.target.checked ? "1" : "")}
          className="h-4 w-4 accent-policy-green"
        />
      </label>
    </div>
  );

  return (
    <>
      {/* 移动端紧凑筛选按钮（弹出底部 Sheet） */}
      <div className="lg:hidden">
        <button
          type="button"
          onClick={() => setMobileOpen(true)}
          className="focus-ring inline-flex w-full items-center justify-center gap-2 rounded-xl border border-line bg-white px-4 py-2.5 text-sm font-bold text-ink shadow-card"
        >
          <SlidersHorizontal className="h-4 w-4 text-policy-green" />
          筛选条件
          {activeCount > 0 ? (
            <span className="rounded-full bg-policy-red px-2 py-0.5 text-[11px] font-bold text-white">
              {activeCount}
            </span>
          ) : null}
        </button>

        {mobileOpen ? (
          <div
            className="fixed inset-0 z-50 flex items-end bg-ink/45 backdrop-blur-xs"
            onClick={() => setMobileOpen(false)}
          >
            <div
              className="max-h-[85vh] w-full overflow-y-auto rounded-t-2xl bg-paper p-5 pb-8"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="mb-4 flex items-center justify-between">
                <h2 className="text-base font-extrabold text-ink">筛选欧洲政策</h2>
                <button
                  type="button"
                  onClick={() => setMobileOpen(false)}
                  className="rounded-full bg-white p-1.5 text-sub"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              {formContent}
              <div className="mt-5 flex gap-2">
                <button
                  type="button"
                  onClick={resetFilters}
                  className="flex-1 rounded-xl border border-line bg-white py-2.5 text-sm font-bold text-ink"
                >
                  清空
                </button>
                <button
                  type="button"
                  onClick={() => setMobileOpen(false)}
                  className="flex-1 rounded-xl bg-ink py-2.5 text-sm font-bold text-white"
                >
                  看结果
                </button>
              </div>
            </div>
          </div>
        ) : null}
      </div>

      {/* 桌面端侧栏 */}
      <aside className="hidden h-fit rounded-panel border border-line bg-white p-4 shadow-card lg:sticky lg:top-20 lg:block">
        <div className="mb-3.5 flex items-center justify-between">
          <h2 className="flex items-center gap-1.5 text-sm font-extrabold text-ink">
            <SlidersHorizontal className="h-4 w-4 text-policy-green" />
            筛选条件
          </h2>
          {activeCount > 0 ? (
            <button
              type="button"
              onClick={resetFilters}
              className="rounded-full px-2 py-0.5 text-xs font-semibold text-policy-red hover:bg-policy-red-soft"
            >
              清空({activeCount})
            </button>
          ) : null}
        </div>
        {formContent}
      </aside>
    </>
  );
}

function SelectField({
  label,
  value,
  options,
  onChange
}: {
  label: string;
  value: string;
  options: { value: string; label: string }[];
  onChange: (value: string) => void;
}) {
  return (
    <label className="grid gap-1 text-xs">
      <span className="font-bold text-sub">{label}</span>
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="focus-ring h-10 rounded-xl border border-line bg-paper/60 px-3 text-sm font-medium text-ink"
      >
        {options.map((opt) => (
          <option key={`${label}-${opt.value}`} value={opt.value}>
            {opt.label}
          </option>
        ))}
      </select>
    </label>
  );
}
