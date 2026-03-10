import { NextResponse } from "next/server";

import { backendFetch, getAccessTokenFromCookie } from "@/lib/adminServer";

type Params = { params: Promise<{ slug: string }> };

export async function GET(_: Request, { params }: Params): Promise<NextResponse> {
  const token = await getAccessTokenFromCookie();
  if (!token) {
    return NextResponse.json({ detail: "Unauthorized" }, { status: 401 });
  }
  const { slug } = await params;
  const backendResponse = await backendFetch(`/api/microsites/${slug}/content`);
  const text = await backendResponse.text();
  return new NextResponse(text, { status: backendResponse.status });
}
