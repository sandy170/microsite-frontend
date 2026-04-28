import { NextRequest, NextResponse } from "next/server";

import {
  ADMIN_ACCESS_COOKIE,
  COUPLE_ACCESS_COOKIE,
  PHOTOGRAPHER_ACCESS_COOKIE,
  decodeJwtExp,
} from "@/lib/adminAuth";
import { isKnownFotryxHost, normalizeHostname, resolveDomainHost } from "@/lib/domainRouting";

export async function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  const hostname = normalizeHostname(request.headers.get("x-forwarded-host") || request.headers.get("host"));

  if (!isKnownFotryxHost(hostname)) {
    return resolveCustomDomainRequest(request, hostname, pathname);
  }

  const protectedScopes = [
    { prefix: "/admin", login: "/admin/login", cookie: ADMIN_ACCESS_COOKIE },
    { prefix: "/couple", login: "/couple/login", cookie: COUPLE_ACCESS_COOKIE },
    { prefix: "/photographer", login: "/photographer/login", cookie: PHOTOGRAPHER_ACCESS_COOKIE },
  ];

  const matched = protectedScopes.find((scope) => pathname.startsWith(scope.prefix));
  const forgotPath = matched?.login.replace("/login", "/forgot-password");
  if (!matched || pathname === matched.login || pathname === forgotPath) return NextResponse.next();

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

async function resolveCustomDomainRequest(request: NextRequest, hostname: string, pathname: string) {
  try {
    const resolved = await resolveDomainHost(hostname);
    if (!resolved) {
      return NextResponse.next();
    }

    const rewriteUrl = request.nextUrl.clone();
    if (resolved.target_type === "microsite") {
      if (/^\/gallery\/\d+\/?$/.test(pathname)) {
        rewriteUrl.pathname = `/__microsite/${resolved.slug}${pathname.replace(/\/+$/, "")}`;
      } else {
        rewriteUrl.pathname = `/__microsite/${resolved.slug}`;
      }
      return NextResponse.rewrite(rewriteUrl);
    }

    rewriteUrl.pathname = `/__photographer/${resolved.slug}`;
    return NextResponse.rewrite(rewriteUrl);
  } catch {
    return NextResponse.next();
  }
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|.*\\..*).*)"],
};
