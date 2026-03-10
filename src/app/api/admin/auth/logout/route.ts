import { NextResponse } from "next/server";

import { ADMIN_ACCESS_COOKIE } from "@/lib/adminAuth";
import { getSecureCookieFlag } from "@/lib/adminServer";

export async function POST(): Promise<NextResponse> {
  const response = NextResponse.json({ ok: true });
  response.cookies.set({
    name: ADMIN_ACCESS_COOKIE,
    value: "",
    httpOnly: true,
    secure: getSecureCookieFlag(),
    sameSite: "lax",
    path: "/",
    maxAge: 0,
  });
  return response;
}
