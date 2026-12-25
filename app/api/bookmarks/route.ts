import { NextRequest, NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/lib/auth";

export async function GET() {
  const supabase = await createSupabaseServerClient();
  if (!supabase) return NextResponse.json({ data: [] });

  const {
    data: { user }
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ data: [], authenticated: false });

  const { data, error } = await supabase
    .from("user_policy_bookmarks")
    .select("policy_id, checked_requirements, note, updated_at")
    .eq("user_id", user.id)
    .order("updated_at", { ascending: false });

  if (error) {
    return NextResponse.json({ data: [], authenticated: true });
  }

  return NextResponse.json({ data: data ?? [], authenticated: true });
}

export async function POST(request: NextRequest) {
  const supabase = await createSupabaseServerClient();
  if (!supabase) return NextResponse.json({ error: "Auth unavailable" }, { status: 503 });

  const {
    data: { user }
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = (await request.json()) as {
    policy_id?: string;
    checked_requirements?: number[];
    note?: string;
  };
  const policyId = String(body.policy_id || "").trim();
  if (!policyId) {
    return NextResponse.json({ error: "policy_id required" }, { status: 400 });
  }

  const checked = Array.isArray(body.checked_requirements)
    ? body.checked_requirements.filter((n) => Number.isInteger(n) && n >= 0).slice(0, 50)
    : [];
  const note = String(body.note || "").slice(0, 500);

  const { error } = await supabase.from("user_policy_bookmarks").upsert(
    {
      user_id: user.id,
      policy_id: policyId,
      checked_requirements: checked,
      note
    },
    { onConflict: "user_id,policy_id" }
  );

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ ok: true });
}

export async function DELETE(request: NextRequest) {
  const supabase = await createSupabaseServerClient();
  if (!supabase) return NextResponse.json({ error: "Auth unavailable" }, { status: 503 });

  const {
    data: { user }
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const policyId = new URL(request.url).searchParams.get("policy_id");
  if (!policyId) {
    return NextResponse.json({ error: "policy_id required" }, { status: 400 });
  }

  await supabase
    .from("user_policy_bookmarks")
    .delete()
    .eq("user_id", user.id)
    .eq("policy_id", policyId);

  return NextResponse.json({ ok: true });
}
