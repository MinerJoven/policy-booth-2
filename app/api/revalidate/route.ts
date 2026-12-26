import { NextRequest, NextResponse } from "next/server";
import { revalidatePath } from "next/cache";

export async function POST(request: NextRequest) {
  const expected =
    process.env.REVALIDATE_SECRET ||
    process.env.SUPABASE_SECRET_KEY ||
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    "";
  const authHeader = request.headers.get("authorization") || "";
  const token = authHeader.replace(/^Bearer\s+/i, "").trim();

  if (!expected || token !== expected) {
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
  for (const slug of slugs) {
    revalidatePath(`/policies/${slug}`);
  }

  return NextResponse.json({
    ok: true,
    revalidated: paths.length + slugs.length,
    at: new Date().toISOString()
  });
}
