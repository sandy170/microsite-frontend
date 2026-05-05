import { NextRequest, NextResponse } from "next/server";

import { ADMIN_ACCESS_COOKIE } from "@/lib/adminAuth";
import { backendFetch, getAuthCookieOptions } from "@/lib/adminServer";
import type { ApiAuthLoginResponse } from "@/lib/api";
import { enforceTrustedOrigin } from "@/lib/serverSecurity";

export async function POST(request: NextRequest): Promise<NextResponse> {
  const blocked = enforceTrustedOrigin(request);
  if (blocked) return blocked;

  const payload = (await request.json()) as { email: string; password: string };
  const backendResponse = await backendFetch("/api/auth/login", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-frontend-origin": request.nextUrl.origin,
    },
    body: JSON.stringify(payload),
  });

  if (!backendResponse.ok) {
    const text = await backendResponse.text();
    return new NextResponse(text, { status: backendResponse.status });
  }

  const data = (await backendResponse.json()) as ApiAuthLoginResponse;
  const response = NextResponse.json({ user: data.user });
  response.cookies.set({
    name: ADMIN_ACCESS_COOKIE,
    value: data.access_token,
    ...getAuthCookieOptions(data.expires_in),
  });
  return response;
}
