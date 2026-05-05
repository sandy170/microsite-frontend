import { NextRequest, NextResponse } from "next/server";

import { COUPLE_ACCESS_COOKIE } from "@/lib/adminAuth";
import { backendFetch, getAuthCookieOptions } from "@/lib/coupleServer";
import type { ApiAuthLoginResponse } from "@/lib/api";
import { enforceTrustedOrigin } from "@/lib/serverSecurity";

export async function POST(request: NextRequest): Promise<NextResponse> {
  const blocked = enforceTrustedOrigin(request);
  if (blocked) return blocked;

  const payload = (await request.json()) as { email: string; password: string };
  let backendResponse: Response;
  try {
    backendResponse = await backendFetch("/api/auth/login", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-frontend-origin": request.nextUrl.origin,
      },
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
    ...getAuthCookieOptions(data.expires_in),
  });
  return response;
}
