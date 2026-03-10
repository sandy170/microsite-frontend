import { NextResponse } from "next/server";

import { PHOTOGRAPHER_ACCESS_COOKIE } from "@/lib/adminAuth";
import { backendFetch, getPhotographerAccessTokenFromCookie, getSecureCookieFlag } from "@/lib/photographerServer";
import type { ApiAuthLoginResponse } from "@/lib/api";

export async function POST(): Promise<NextResponse> {
  const token = await getPhotographerAccessTokenFromCookie();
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
  if (data.user.role !== "photographer" && data.user.role !== "admin") {
    return NextResponse.json({ detail: "Photographer account required" }, { status: 403 });
  }
  const response = NextResponse.json({ ok: true });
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

