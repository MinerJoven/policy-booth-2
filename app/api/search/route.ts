import { NextRequest, NextResponse } from "next/server";
import { listPoliciesData, parseFiltersFromUrl } from "@/lib/data-v2";

export async function GET(request: NextRequest) {
  const url = new URL(request.url);
  const filters = parseFiltersFromUrl(url);

  if (!filters.query) {
    return NextResponse.json({ data: [], total: 0, query: "" });
  }

  const result = await listPoliciesData(filters);

  return NextResponse.json({
    data: result.data.map((policy) => ({
      id: policy.id,
      slug: policy.slug,
      countryCode: policy.countryCode,
      titleZh: policy.titleZh,
      titleOrig: policy.titleOrig,
      summaryZh: policy.summaryZh,
      regionName: policy.regionName,
      category: policy.category,
      feesZh: policy.feesZh,
      durationZh: policy.durationZh,
      sourceUrl: policy.sourceUrl,
      updatedAt: policy.updatedAt
    })),
    total: result.total,
    query: filters.query
  });
}
