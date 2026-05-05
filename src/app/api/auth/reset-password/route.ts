import { NextRequest, NextResponse } from "next/server";

import { backendFetch } from "@/lib/adminServer";
import { enforceTrustedOrigin } from "@/lib/serverSecurity";

export async function POST(request: NextRequest): Promise<NextResponse> {
  const blocked = enforceTrustedOrigin(request);
  if (blocked) return blocked;

  const payload = (await request.json()) as { token: string; new_password: string };
  const backendResponse = await backendFetch("/api/auth/reset-password", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-frontend-origin": request.nextUrl.origin,
    },
    body: JSON.stringify(payload),
  });

  const text = await backendResponse.text();
  return new NextResponse(text, { status: backendResponse.status });
}
