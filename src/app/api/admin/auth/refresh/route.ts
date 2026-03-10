import { NextResponse } from "next/server";

import { ADMIN_ACCESS_COOKIE } from "@/lib/adminAuth";
import { backendFetch, getAccessTokenFromCookie, getSecureCookieFlag } from "@/lib/adminServer";
import type { ApiAuthLoginResponse } from "@/lib/api";

export async function POST(): Promise<NextResponse> {
  const token = await getAccessTokenFromCookie();
  if (!token) {
    return NextResponse.json({ detail: "Unauthorized" }, { status: 401 });
  }

  const backendResponse = await backendFetch("/api/auth/refresh", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
    },
  });

  if (!backendResponse.ok) {
    const text = await backendResponse.text();
    return new NextResponse(text, { status: backendResponse.status });
  }

  const data = (await backendResponse.json()) as ApiAuthLoginResponse;
  const response = NextResponse.json({ ok: true });
  response.cookies.set({
    name: ADMIN_ACCESS_COOKIE,
    value: data.access_token,
    httpOnly: true,
    secure: getSecureCookieFlag(),
    sameSite: "lax",
    path: "/",
    maxAge: data.expires_in,
  });
  return response;
}
