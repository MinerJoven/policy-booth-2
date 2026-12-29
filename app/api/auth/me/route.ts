import { NextResponse } from "next/server";
import { createSupabaseServerClient, getCurrentUser, isAdminEmail } from "@/lib/auth";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ user: null });
  }
  const meta = (user.user_metadata ?? {}) as Record<string, unknown>;
  const nickname =
    String(meta.nickname || meta.display_name || meta.username || "").trim() ||
    user.email?.split("@")[0] ||
    "用户";

  return NextResponse.json({
    user: {
      id: user.id,
      email: user.email ?? "",
      nickname,
      isAdmin: isAdminEmail(user.email)
    }
  });
}

export async function DELETE() {
  const supabase = await createSupabaseServerClient();
  if (supabase) {
    await supabase.auth.signOut({ scope: "local" });
  }
  return NextResponse.json({ ok: true });
}
