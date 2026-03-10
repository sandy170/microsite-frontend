import { NextRequest, NextResponse } from "next/server";

import {
  ADMIN_ACCESS_COOKIE,
  COUPLE_ACCESS_COOKIE,
  PHOTOGRAPHER_ACCESS_COOKIE,
  decodeJwtExp,
} from "@/lib/adminAuth";

export function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  const protectedScopes = [
    { prefix: "/admin", login: "/admin/login", cookie: ADMIN_ACCESS_COOKIE },
    { prefix: "/couple", login: "/couple/login", cookie: COUPLE_ACCESS_COOKIE },
    { prefix: "/photographer", login: "/photographer/login", cookie: PHOTOGRAPHER_ACCESS_COOKIE },
  ];

  const matched = protectedScopes.find((scope) => pathname.startsWith(scope.prefix));
  if (!matched || pathname === matched.login) return NextResponse.next();

  const token = request.cookies.get(matched.cookie)?.value;
  if (!token) {
    const loginUrl = new URL(matched.login, request.url);
    loginUrl.searchParams.set("next", `${pathname}${search}`);
    return NextResponse.redirect(loginUrl);
  }

  const exp = decodeJwtExp(token);
  if (!exp || exp * 1000 <= Date.now()) {
    const loginUrl = new URL(matched.login, request.url);
    loginUrl.searchParams.set("next", `${pathname}${search}`);
    const response = NextResponse.redirect(loginUrl);
    response.cookies.delete(matched.cookie);
    return response;
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/admin/:path*", "/couple/:path*", "/photographer/:path*"],
};
