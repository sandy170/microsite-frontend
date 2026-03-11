import { NextRequest, NextResponse } from "next/server";

import { backendFetch, getPhotographerAccessTokenFromCookie } from "@/lib/photographerServer";

export async function POST(request: NextRequest): Promise<NextResponse> {
  const token = await getPhotographerAccessTokenFromCookie();
  if (!token) {
    return NextResponse.json({ detail: "Unauthorized" }, { status: 401 });
  }

  const payload = (await request.json()) as { current_password: string; new_password: string };
  const backendResponse = await backendFetch("/api/auth/change-password", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(payload),
  });

  const text = await backendResponse.text();
  return new NextResponse(text, { status: backendResponse.status });
}
