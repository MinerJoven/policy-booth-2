"use client";

import { useEffect, useState } from "react";
import { Check, CheckSquare, StickyNote } from "lucide-react";
import { readLocalBookmarks, saveChecklistClient } from "@/lib/bookmarks-client";

interface InteractiveChecklistProps {
  policyId: string;
  slug: string;
  titleZh: string;
  countryCode: string;
  requirements: string[];
}

export function InteractiveChecklist({
  policyId,
  slug,
  titleZh,
  countryCode,
  requirements
}: InteractiveChecklistProps) {
  const [checked, setChecked] = useState<number[]>([]);
  const [note, setNote] = useState("");
  const [savedHint, setSavedHint] = useState(false);

  // 上报浏览量（每个会话对同一政策只计一次）
  useEffect(() => {
    const viewKey = `dyg.viewed.${slug}`;
    if (typeof window !== "undefined" && !sessionStorage.getItem(viewKey)) {
      sessionStorage.setItem(viewKey, "1");
      fetch(`/api/policies/${encodeURIComponent(slug)}/view`, { method: "POST" }).catch(() => {});
    }
  }, [slug]);

  useEffect(() => {
    const map = readLocalBookmarks();
    const existing = map[policyId];
    if (existing) {
      setChecked(existing.checkedRequirements ?? []);
      setNote(existing.note ?? "");
    }
  }, [policyId]);

  async function toggleItem(index: number) {
    const next = checked.includes(index)
      ? checked.filter((i) => i !== index)
      : [...checked, index].sort((a, b) => a - b);
    setChecked(next);
    await saveChecklistClient({
      policyId,
      slug,
      titleZh,
      countryCode,
      checkedRequirements: next,
      note
    });
    setSavedHint(true);
    setTimeout(() => setSavedHint(false), 1500);
  }

  async function saveNote() {
    await saveChecklistClient({
      policyId,
      slug,
      titleZh,
      countryCode,
      checkedRequirements: checked,
      note
    });
    setSavedHint(true);
    setTimeout(() => setSavedHint(false), 1500);
  }

  const total = requirements.length;
  const doneCount = checked.filter((i) => i < total).length;
  const pct = total > 0 ? Math.round((doneCount / total) * 100) : 0;

  return (
    <div className="space-y-4">
      {total > 0 ? (
        <div className="rounded-card border border-line bg-white p-4 shadow-card">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="flex items-center gap-2 text-sm font-extrabold text-ink">
              <CheckSquare className="h-4 w-4 text-policy-green" />
              所需材料（可勾选进度）
            </h3>
            <span className="text-xs font-bold text-policy-green">
              已备齐 {doneCount} / {total} 项
              {savedHint ? " · 已保存" : ""}
            </span>
          </div>

          {/* 进度条 */}
          <div className="mt-2.5 h-2 w-full overflow-hidden rounded-full bg-paper">
            <div
              className="h-full rounded-full bg-policy-green transition-all duration-300"
              style={{ width: `${pct}%` }}
            />
          </div>

          <ul className="mt-3.5 space-y-2">
            {requirements.map((req, idx) => {
              const isDone = checked.includes(idx);
              return (
                <li key={idx}>
                  <button
                    type="button"
                    onClick={() => toggleItem(idx)}
                    className={`focus-ring flex w-full items-start gap-3 rounded-xl border px-3.5 py-2.5 text-left text-sm leading-relaxed transition ${
                      isDone
                        ? "border-policy-green/40 bg-policy-green-soft/60 text-sub line-through"
                        : "border-line bg-paper/50 text-ink hover:border-line-strong hover:bg-paper"
                    }`}
                  >
                    <span
                      className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-md border text-xs font-bold transition ${
                        isDone
                          ? "border-policy-green bg-policy-green text-white"
                          : "border-line-strong bg-white text-transparent"
                      }`}
                    >
                      <Check className="h-3.5 w-3.5" />
                    </span>
                    <span className="flex-1">{req}</span>
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
      ) : null}

      {/* 个人办理备注 */}
      <div className="rounded-card border border-line bg-white p-4 shadow-card">
        <div className="flex items-center justify-between gap-2">
          <label
            htmlFor="policy-personal-note"
            className="flex items-center gap-2 text-xs font-bold text-sub"
          >
            <StickyNote className="h-3.5 w-3.5 text-policy-gold" />
            我的办理备注（自动加入「我的清单」，登录后云端同步）
          </label>
          {savedHint ? <span className="text-xs font-semibold text-policy-green">已保存</span> : null}
        </div>
        <div className="mt-2 flex flex-col gap-2 sm:flex-row">
          <input
            id="policy-personal-note"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            onBlur={saveNote}
            placeholder="例如：已预约 3 月 12 日外管局、还差银行流水原件..."
            className="focus-ring flex-1 rounded-xl border border-line bg-paper/60 px-3 py-2 text-sm text-ink placeholder:text-sub/60"
          />
          <button
            type="button"
            onClick={saveNote}
            className="focus-ring shrink-0 rounded-xl border border-line bg-paper px-3.5 py-2 text-xs font-bold text-ink transition hover:border-policy-green hover:text-policy-green"
          >
            保存备注
          </button>
        </div>
      </div>
    </div>
  );
}
