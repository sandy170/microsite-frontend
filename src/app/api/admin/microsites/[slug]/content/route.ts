import { NextRequest, NextResponse } from "next/server";

import { backendFetch, getAccessTokenFromCookie } from "@/lib/adminServer";
import { buildProxyResponse } from "@/lib/serverSecurity";

type Params = { params: Promise<{ slug: string }> };

export async function GET(_: NextRequest, { params }: Params): Promise<NextResponse> {
  const token = await getAccessTokenFromCookie();
  if (!token) {
    return NextResponse.json({ detail: "Unauthorized" }, { status: 401 });
  }
  const { slug } = await params;
  const backendResponse = await backendFetch(`/api/microsites/${slug}/content`);
  return buildProxyResponse(backendResponse);
}
