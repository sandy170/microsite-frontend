import { NextRequest, NextResponse } from "next/server";

import { PHOTOGRAPHER_ACCESS_COOKIE } from "@/lib/adminAuth";
import { backendFetch, getSecureCookieFlag } from "@/lib/photographerServer";
import type { ApiAuthLoginResponse } from "@/lib/api";

export async function POST(request: NextRequest): Promise<NextResponse> {
  const payload = (await request.json()) as { email: string; password: string };
  const backendResponse = await backendFetch("/api/auth/login", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });

  if (!backendResponse.ok) {
    const text = await backendResponse.text();
    return new NextResponse(text, { status: backendResponse.status });
  }

  const data = (await backendResponse.json()) as ApiAuthLoginResponse;
  if (data.user.role !== "photographer" && data.user.role !== "admin") {
    return NextResponse.json({ detail: "Photographer account required" }, { status: 403 });
  }
  const response = NextResponse.json({ user: data.user });
  response.cookies.set({
    name: PHOTOGRAPHER_ACCESS_COOKIE,
    value: data.access_token,
    httpOnly: true,
    secure: getSecureCookieFlag(),
    sameSite: "lax",
    path: "/",
    maxAge: data.expires_in,
  });
  return response;
}

