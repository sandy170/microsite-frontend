import { NextRequest, NextResponse } from "next/server";

import { COUPLE_ACCESS_COOKIE } from "@/lib/adminAuth";
import { backendFetch, getSecureCookieFlag } from "@/lib/coupleServer";
import type { ApiAuthLoginResponse } from "@/lib/api";

export async function POST(request: NextRequest): Promise<NextResponse> {
  const payload = (await request.json()) as { email: string; password: string };
  let backendResponse: Response;
  try {
    backendResponse = await backendFetch("/api/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
  } catch {
    return NextResponse.json(
      { detail: "Backend unavailable. Verify API server is running and NEXT_PUBLIC_API_URL is correct." },
      { status: 503 }
    );
  }

  if (!backendResponse.ok) {
    const text = await backendResponse.text();
    return new NextResponse(text, { status: backendResponse.status });
  }

  const data = (await backendResponse.json()) as ApiAuthLoginResponse;
  if (data.user.role !== "couple") {
    return NextResponse.json({ detail: "Couple account required" }, { status: 403 });
  }
  const response = NextResponse.json({ user: data.user });
  response.cookies.set({
    name: COUPLE_ACCESS_COOKIE,
    value: data.access_token,
    httpOnly: true,
    secure: getSecureCookieFlag(),
    sameSite: "lax",
    path: "/",
    maxAge: data.expires_in,
  });
  return response;
}
