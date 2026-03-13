import { NextResponse } from "next/server";

import { COUPLE_ACCESS_COOKIE } from "@/lib/adminAuth";
import { backendFetch, getCoupleAccessTokenFromCookie, getSecureCookieFlag } from "@/lib/coupleServer";
import type { ApiAuthLoginResponse } from "@/lib/api";

export async function POST(): Promise<NextResponse> {
  const token = await getCoupleAccessTokenFromCookie();
  if (!token) {
    return NextResponse.json({ detail: "Unauthorized" }, { status: 401 });
  }

  let backendResponse: Response;
  try {
    backendResponse = await backendFetch("/api/auth/refresh", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
      },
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
  const response = NextResponse.json({ ok: true });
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
