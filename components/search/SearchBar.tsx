"use client";

import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";
import { Search, X } from "lucide-react";

interface SearchBarProps {
  defaultValue?: string;
  countryCode?: string;
  compact?: boolean;
  placeholder?: string;
}

export function SearchBar({
  defaultValue = "",
  countryCode,
  compact = false,
  placeholder = "搜蓝卡、永居、PSW、IND、CAF、犬税、外文原词..."
}: SearchBarProps) {
  const router = useRouter();
  const [query, setQuery] = useState(defaultValue);

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmed = query.trim();
    const params = new URLSearchParams();
    if (trimmed) params.set("q", trimmed);
    if (countryCode) params.set("country", countryCode);
    const qs = params.toString();
    router.push(qs ? `/policies?${qs}` : "/policies");
  }

  return (
    <form onSubmit={handleSubmit} className="flex w-full items-center gap-2">
      <label className="relative flex-1">
        <span className="sr-only">搜索欧洲政策</span>
        <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-sub" />
        <input
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder={placeholder}
          className="focus-ring h-11 w-full rounded-xl border border-line bg-white pl-10 pr-9 text-sm text-ink shadow-card placeholder:text-sub/70"
        />
        {query ? (
          <button
            type="button"
            onClick={() => setQuery("")}
            aria-label="清空搜索"
            className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-full p-1 text-sub hover:bg-paper hover:text-ink"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        ) : null}
      </label>
      <button
        type="submit"
        className="focus-ring inline-flex h-11 shrink-0 items-center justify-center rounded-xl bg-ink px-4 text-sm font-bold text-white shadow-card transition hover:bg-policy-green"
      >
        {compact ? "搜索" : "查政策"}
      </button>
    </form>
  );
}
