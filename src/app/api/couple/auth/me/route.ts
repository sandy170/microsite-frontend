import { NextResponse } from "next/server";

import { backendFetch, getCoupleAccessTokenFromCookie } from "@/lib/coupleServer";

export async function GET(): Promise<NextResponse> {
  const token = await getCoupleAccessTokenFromCookie();
  if (!token) {
    return NextResponse.json({ detail: "Unauthorized" }, { status: 401 });
  }

  const backendResponse = await backendFetch("/api/auth/me", {
    headers: {
      Authorization: `Bearer ${token}`,
    },
  });

  const text = await backendResponse.text();
  return new NextResponse(text, { status: backendResponse.status });
}

