import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { getServiceClient } from "@/lib/data-v2";

const ALLOWED_REASONS = new Set(["官方已更新/涨价", "链接失效或404", "翻译或要点有误", "其他补充"]);

export async function POST(request: NextRequest) {
  const body = (await request.json()) as {
    policy_id?: string;
    reason?: string;
    detail?: string;
  };

  const policyId = String(body.policy_id || "").trim();
  const reason = String(body.reason || "").trim();
  const detail = String(body.detail || "").trim().slice(0, 500);

  if (!policyId || !ALLOWED_REASONS.has(reason)) {
    return NextResponse.json({ error: "参数无效" }, { status: 400 });
  }

  const service = getServiceClient();
  if (!service) {
    return NextResponse.json({ error: "服务端写入未配置" }, { status: 503 });
  }

  const user = await getCurrentUser();
  const { error } = await service.from("policy_feedback").insert({
    policy_id: policyId,
    reason,
    detail,
    user_email: user?.email ?? null
  });

  if (error) {
    return NextResponse.json({ error: "提交失败，请稍后重试" }, { status: 500 });
  }

  return NextResponse.json({ ok: true }, { status: 201 });
}
