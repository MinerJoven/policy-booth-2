import { NextRequest, NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { getSupabaseUrl } from "@/lib/supabase-config";

async function isAuthorizedAdminToken(token: string): Promise<boolean> {
  if (!token) return false;

  const expected =
    process.env.REVALIDATE_SECRET ||
    process.env.SUPABASE_SECRET_KEY ||
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    "";

  if (expected && token === expected) {
    return true;
  }

  // Fallback: verify caller's Supabase secret/service_role key directly against project Admin API
  // (anon/publishable keys are rejected by /auth/v1/admin/users with 401/403).
  const supabaseUrl = getSupabaseUrl().replace(/\/+$/, "");
  if (!supabaseUrl) return false;

  try {
    const res = await fetch(`${supabaseUrl}/auth/v1/admin/users?per_page=1`, {
      method: "GET",
      headers: {
        apikey: token,
        Authorization: `Bearer ${token}`
      },
      cache: "no-store"
    });
    return res.status === 200;
  } catch {
    return false;
  }
}

export async function POST(request: NextRequest) {
  const authHeader = request.headers.get("authorization") || "";
  const token = authHeader.replace(/^Bearer\s+/i, "").trim();

  if (!(await isAuthorizedAdminToken(token))) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  let slugs: string[] = [];
  try {
    const body = (await request.json()) as { slugs?: string[] };
    if (Array.isArray(body?.slugs)) {
      slugs = body.slugs.map((s) => String(s)).filter(Boolean).slice(0, 100);
    }
  } catch {
    // Optional JSON body
  }

  const paths = ["/", "/policies", "/updates", "/compare", "/search", "/sitemap.xml"];
  for (const p of paths) {
    revalidatePath(p);
  }
  revalidatePath("/countries/[code]", "page");
  for (const slug of slugs) {
    revalidatePath(`/policies/${slug}`);
  }

  return NextResponse.json({
    ok: true,
    revalidated: paths.length + slugs.length,
    at: new Date().toISOString()
  });
}
