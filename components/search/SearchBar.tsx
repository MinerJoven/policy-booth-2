"use client";

import { FormEvent, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Clock, Search, X } from "lucide-react";

const HISTORY_KEY = "dyg.euPolicy.searchHistory.v1";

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
  placeholder = "搜蓝卡、换驾照、NHS、IND、CAF、犬税、带宠物入境..."
}: SearchBarProps) {
  const router = useRouter();
  const [query, setQuery] = useState(defaultValue);
  const [history, setHistory] = useState<string[]>([]);
  const [focused, setFocused] = useState(false);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(HISTORY_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) setHistory(parsed.slice(0, 5));
      }
    } catch {
      // Ignore storage error
    }
  }, []);

  function saveHistory(term: string) {
    if (!term) return;
    const next = [term, ...history.filter((h) => h !== term)].slice(0, 5);
    setHistory(next);
    try {
      localStorage.setItem(HISTORY_KEY, JSON.stringify(next));
    } catch {
      // Ignore
    }
  }

  function clearHistory() {
    setHistory([]);
    try {
      localStorage.removeItem(HISTORY_KEY);
    } catch {
      // Ignore
    }
  }

  function go(term: string) {
    const trimmed = term.trim();
    if (trimmed) saveHistory(trimmed);
    const params = new URLSearchParams();
    if (trimmed) params.set("q", trimmed);
    if (countryCode) params.set("country", countryCode);
    const qs = params.toString();
    setFocused(false);
    router.push(qs ? `/policies?${qs}` : "/policies");
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    go(query);
  }

  return (
    <div className="relative w-full">
      <form onSubmit={handleSubmit} className="flex w-full items-center gap-2">
        <label className="relative flex-1">
          <span className="sr-only">搜索欧洲政策</span>
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-sub" />
          <input
            value={query}
            onFocus={() => setFocused(true)}
            onBlur={() => setTimeout(() => setFocused(false), 160)}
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

      {/* 最近搜索记录快捷回点 */}
      {focused && history.length > 0 && !query ? (
        <div className="absolute left-0 right-0 top-12 z-30 rounded-xl border border-line bg-white p-3 shadow-soft">
          <div className="mb-2 flex items-center justify-between text-[11px] font-bold text-sub">
            <span className="flex items-center gap-1">
              <Clock className="h-3 w-3" /> 最近搜过
            </span>
            <button type="button" onMouseDown={clearHistory} className="hover:text-policy-red">
              清空
            </button>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {history.map((term) => (
              <button
                key={term}
                type="button"
                onMouseDown={() => {
                  setQuery(term);
                  go(term);
                }}
                className="rounded-full border border-line bg-paper px-3 py-1 text-xs font-semibold text-ink hover:border-policy-green"
              >
                {term}
              </button>
            ))}
          </div>
        </div>
      ) : null}
    </div>
  );
}
