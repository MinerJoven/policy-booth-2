"use client";

import { useEffect, useState } from "react";
import { Star } from "lucide-react";
import { readLocalBookmarks, toggleBookmarkClient } from "@/lib/bookmarks-client";

interface BookmarkButtonProps {
  policyId: string;
  slug: string;
  titleZh: string;
  countryCode: string;
  withLabel?: boolean;
}

export function BookmarkButton({
  policyId,
  slug,
  titleZh,
  countryCode,
  withLabel = false
}: BookmarkButtonProps) {
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    const sync = () => {
      const map = readLocalBookmarks();
      setSaved(Boolean(map[policyId]));
    };
    sync();
    window.addEventListener("dyg-bookmarks-changed", sync);
    return () => window.removeEventListener("dyg-bookmarks-changed", sync);
  }, [policyId]);

  async function onToggle(e: React.MouseEvent) {
    e.preventDefault();
    e.stopPropagation();
    const next = await toggleBookmarkClient({ policyId, slug, titleZh, countryCode });
    setSaved(next);
  }

  if (withLabel) {
    return (
      <button
        type="button"
        onClick={onToggle}
        className={`focus-ring inline-flex items-center gap-1.5 rounded-full border px-3.5 py-2 text-xs font-bold transition ${
          saved
            ? "border-amber-300 bg-policy-gold-soft text-policy-gold"
            : "border-line bg-white text-ink hover:border-policy-green"
        }`}
      >
        <Star className={`h-4 w-4 ${saved ? "fill-amber-400 text-amber-500" : ""}`} />
        {saved ? "已加入我的清单" : "加入清单"}
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={onToggle}
      aria-label={saved ? "取消收藏" : "加入清单"}
      title={saved ? "已加入我的清单" : "加入我的清单"}
      className="focus-ring shrink-0 rounded-full p-1.5 text-sub/60 transition hover:bg-paper hover:text-amber-500"
    >
      <Star className={`h-4 w-4 ${saved ? "fill-amber-400 text-amber-500" : ""}`} />
    </button>
  );
}
