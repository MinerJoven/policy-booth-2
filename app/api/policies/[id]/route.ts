import { NextRequest, NextResponse } from "next/server";
import { getPolicyByIdData, getPolicyBySlugData } from "@/lib/data-v2";

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const policy = (await getPolicyBySlugData(id)) ?? (await getPolicyByIdData(id));

  if (!policy) {
    return NextResponse.json({ error: "Policy not found" }, { status: 404 });
  }

  return NextResponse.json({ data: policy });
}
