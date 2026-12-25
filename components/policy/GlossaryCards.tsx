"use client";

import { useState } from "react";
import { BookA, Check, Copy } from "lucide-react";
import type { PolicyGlossaryItem } from "@/lib/types-v2";

export function GlossaryCards({ items }: { items: PolicyGlossaryItem[] }) {
  const [copiedTerm, setCopiedTerm] = useState<string | null>(null);

  if (!items || items.length === 0) return null;

  async function copyTerm(term: string) {
    try {
      await navigator.clipboard.writeText(term);
      setCopiedTerm(term);
      setTimeout(() => setCopiedTerm(null), 1500);
    } catch {
      // Clipboard blocked
    }
  }

  return (
    <section className="rounded-card border border-line bg-white p-4 shadow-card sm:p-5">
      <div className="flex items-center justify-between gap-2">
        <h2 className="flex items-center gap-2 text-base font-extrabold text-ink">
          <BookA className="h-4 w-4 text-policy-blue" />
          官方原词速查（点词复制，填表/预约直接用）
        </h2>
      </div>
      <div className="mt-3 grid gap-2.5 sm:grid-cols-2">
        {items.map((item) => {
          const copied = copiedTerm === item.term;
          return (
            <button
              key={item.term}
              type="button"
              onClick={() => copyTerm(item.term)}
              className="focus-ring flex items-start justify-between gap-2 rounded-xl border border-line bg-paper/60 p-3 text-left transition hover:border-policy-blue hover:bg-policy-blue-soft/30"
            >
              <div className="min-w-0">
                <p className="truncate font-bold text-ink">{item.term}</p>
                <p className="mt-0.5 text-xs font-semibold text-policy-blue">{item.zh}</p>
                {item.note ? <p className="mt-1 text-xs text-sub">{item.note}</p> : null}
              </div>
              <span className="shrink-0 rounded-lg bg-white p-1.5 text-sub shadow-sm">
                {copied ? <Check className="h-3.5 w-3.5 text-policy-green" /> : <Copy className="h-3.5 w-3.5" />}
              </span>
            </button>
          );
        })}
      </div>
    </section>
  );
}
