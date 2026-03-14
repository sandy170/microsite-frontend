import { NextRequest, NextResponse } from "next/server";

import { getReservedHostRedirect, isReservedControlPlaneHost } from "@/config/hosts";

export function proxy(request: NextRequest) {
  const hostname = request.headers.get("x-forwarded-host") || request.headers.get("host");
  if (!isReservedControlPlaneHost(hostname)) {
    return NextResponse.next();
  }

  const target = getReservedHostRedirect(hostname);
  if (!target) {
    return new NextResponse("Not Found", { status: 404 });
  }

  const redirectUrl = new URL(target);
  redirectUrl.pathname = request.nextUrl.pathname === "/" ? redirectUrl.pathname : request.nextUrl.pathname;
  redirectUrl.search = request.nextUrl.search;
  return NextResponse.redirect(redirectUrl);
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|.*\\..*).*)"],
};
