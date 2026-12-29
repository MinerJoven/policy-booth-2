import { NextRequest, NextResponse } from "next/server";
import { createSupabaseServerClient, hasAdminAccess } from "@/lib/auth";

export async function POST(request: NextRequest) {
  const supabase = await createSupabaseServerClient();

  if (!supabase) {
    return NextResponse.json({ error: "missing_config" }, { status: 503 });
  }

  const body = await request.json().catch(() => null);
  const accessToken = String(body?.access_token ?? "");
  const refreshToken = String(body?.refresh_token ?? "");
  const requireAdmin = Boolean(body?.requireAdmin);
  const next = safeNextPath(String(body?.next ?? "/"));

  if (!accessToken || !refreshToken) {
    return NextResponse.json({ error: "missing_session" }, { status: 400 });
  }

  const { data, error } = await supabase.auth.setSession({
    access_token: accessToken,
    refresh_token: refreshToken
  });

  if (error || !data.user) {
    return NextResponse.json({ error: "invalid_session" }, { status: 401 });
  }

  const isAdmin = await hasAdminAccess(data.user.email);

  // 仅后台登录桥接才要求管理员权限；绝不调用全局 signOut()，避免把入口站/驾考站同一账号踢下线
  if (requireAdmin && !isAdmin) {
    return NextResponse.json({ error: "not_admin" }, { status: 403 });
  }

  return NextResponse.json({
    ok: true,
    isAdmin,
    redirectTo: requireAdmin ? safeAdminNextPath(next) : next
  });
}

function safeNextPath(value: string) {
  if (!value.startsWith("/") || value.startsWith("//")) {
    return "/";
  }
  return value;
}

function safeAdminNextPath(value: string) {
  if (!value.startsWith("/admin") || value.startsWith("/admin/login")) {
    return "/admin";
  }
  return value;
}
