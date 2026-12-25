import { NextRequest, NextResponse } from "next/server";
import { getPoliciesByIdsData, listPoliciesData, parseFiltersFromUrl } from "@/lib/data-v2";

export async function GET(request: NextRequest) {
  const url = new URL(request.url);
  const idsParam = url.searchParams.get("ids");

  if (idsParam) {
    const ids = idsParam
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    const data = await getPoliciesByIdsData(ids);
    return NextResponse.json({ data, total: data.length });
  }

  const filters = parseFiltersFromUrl(url);
  const result = await listPoliciesData(filters);

  return NextResponse.json({
    data: result.data,
    total: result.total,
    page: result.page,
    page_size: result.pageSize
  });
}
