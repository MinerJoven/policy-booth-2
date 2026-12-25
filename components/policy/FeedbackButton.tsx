"use client";

import { useState } from "react";
import { Flag, CheckCircle2 } from "lucide-react";

const REASONS = ["官方已更新/涨价", "链接失效或404", "翻译或要点有误", "其他补充"] as const;

export function FeedbackButton({ policyId }: { policyId: string }) {
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState<string>(REASONS[0]);
  const [detail, setDetail] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState("");

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setError("");
    try {
      const res = await fetch("/api/feedback", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ policy_id: policyId, reason, detail })
      });
      if (!res.ok) {
        const j = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(j.error || "提交失败");
      }
      setDone(true);
      setOpen(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : "提交失败");
    } finally {
      setSubmitting(false);
    }
  }

  if (done) {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full bg-policy-green-soft px-3 py-1.5 text-xs font-bold text-policy-green">
        <CheckCircle2 className="h-3.5 w-3.5" />
        已记录，下次同步优先核验
      </span>
    );
  }

  return (
    <div>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="focus-ring inline-flex items-center gap-1.5 rounded-full border border-line bg-white px-3 py-1.5 text-xs font-semibold text-sub transition hover:border-policy-red hover:text-policy-red"
      >
        <Flag className="h-3.5 w-3.5" />
        发现过期 / 有误？
      </button>

      {open ? (
        <form onSubmit={submit} className="mt-3 rounded-card border border-line bg-paper p-3.5 space-y-2.5">
          <div className="flex flex-wrap gap-1.5">
            {REASONS.map((r) => (
              <button
                key={r}
                type="button"
                onClick={() => setReason(r)}
                className={`rounded-full px-3 py-1 text-xs font-semibold transition ${
                  reason === r
                    ? "bg-ink text-white"
                    : "border border-line bg-white text-sub hover:text-ink"
                }`}
              >
                {r}
              </button>
            ))}
          </div>
          <input
            value={detail}
            onChange={(e) => setDetail(e.target.value)}
            placeholder="可选：补充说明（如新费用、正确链接等）"
            className="focus-ring w-full rounded-xl border border-line bg-white px-3 py-2 text-xs text-ink"
          />
          {error ? <p className="text-xs text-policy-red">{error}</p> : null}
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="rounded-full px-3 py-1 text-xs font-semibold text-sub hover:text-ink"
            >
              取消
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="rounded-full bg-policy-green px-3.5 py-1 text-xs font-bold text-white disabled:opacity-50"
            >
              {submitting ? "提交中..." : "提交反馈"}
            </button>
          </div>
        </form>
      ) : null}
    </div>
  );
}
