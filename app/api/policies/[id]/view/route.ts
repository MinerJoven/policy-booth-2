import { NextRequest, NextResponse } from "next/server";
import { getSupabasePublishableKey, getSupabaseUrl } from "@/lib/supabase-config";
import { createClient } from "@supabase/supabase-js";

export async function POST(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id: slug } = await context.params;
  const url = getSupabaseUrl();
  const key = getSupabasePublishableKey();
  if (!url || !key || !slug) {
    return NextResponse.json({ ok: false }, { status: 200 });
  }

  try {
    const sb = createClient(url, key, {
      auth: { persistSession: false, autoRefreshToken: false }
    });
    await sb.rpc("increment_policy_view", { p_slug: slug });
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ ok: false }, { status: 200 });
  }
}
