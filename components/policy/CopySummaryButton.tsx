"use client";

import { useState } from "react";
import { Check, Share2 } from "lucide-react";

interface CopySummaryButtonProps {
  countryFlag: string;
  countryName: string;
  titleZh: string;
  feesZh: string;
  durationZh: string;
  requirements: string[];
  sourceUrl: string;
}

export function CopySummaryButton({
  countryFlag,
  countryName,
  titleZh,
  feesZh,
  durationZh,
  requirements,
  sourceUrl
}: CopySummaryButtonProps) {
  const [copied, setCopied] = useState(false);

  async function handleCopy() {
    const lines = [
      `${countryFlag}【${countryName}】${titleZh}`,
      feesZh && feesZh !== "未查到" ? `💰 官方费用：${feesZh}` : "",
      durationZh && durationZh !== "未查到" ? `⏱️ 办理周期：${durationZh}` : "",
      requirements.length > 0
        ? `📋 核心材料：\n${requirements.slice(0, 8).map((r, i) => `${i + 1}. ${r}`).join("\n")}`
        : "",
      `🔗 官方原文：${sourceUrl}`,
      `📌 来源：欧洲政策展台 (${typeof window !== "undefined" ? window.location.href : ""})`
    ].filter(Boolean);

    try {
      await navigator.clipboard.writeText(lines.join("\n"));
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard blocked
    }
  }

  return (
    <button
      type="button"
      onClick={handleCopy}
      className="focus-ring inline-flex items-center gap-1.5 rounded-full border border-line bg-white px-3.5 py-2 text-xs font-bold text-ink transition hover:border-policy-blue hover:text-policy-blue"
    >
      {copied ? (
        <>
          <Check className="h-3.5 w-3.5 text-policy-green" />
          已复制办事备忘录
        </>
      ) : (
        <>
          <Share2 className="h-3.5 w-3.5" />
          复制清单发微信
        </>
      )}
    </button>
  );
}
