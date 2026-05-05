import { NextRequest, NextResponse } from "next/server";

function normalizeLoopbackHostname(hostname: string): string {
  const value = hostname.trim().toLowerCase();
  if (value === "127.0.0.1" || value === "::1") {
    return "localhost";
  }
  return value;
}

function isTrustedSameOrigin(candidate: string, expected: string): boolean {
  try {
    const candidateUrl = new URL(candidate);
    const expectedUrl = new URL(expected);

    return (
      candidateUrl.protocol === expectedUrl.protocol &&
      candidateUrl.port === expectedUrl.port &&
      normalizeLoopbackHostname(candidateUrl.hostname) ===
        normalizeLoopbackHostname(expectedUrl.hostname)
    );
  } catch {
    return false;
  }
}

export function enforceTrustedOrigin(request: NextRequest): NextResponse | null {
  if (request.method === "GET" || request.method === "HEAD" || request.method === "OPTIONS") {
    return null;
  }

  const expectedOrigin = request.nextUrl.origin;
  const origin = request.headers.get("origin");
  if (origin && !isTrustedSameOrigin(origin, expectedOrigin)) {
    return NextResponse.json({ detail: "Cross-site request blocked" }, { status: 403 });
  }

  const referer = request.headers.get("referer");
  if (referer) {
    try {
      if (!isTrustedSameOrigin(referer, expectedOrigin)) {
        return NextResponse.json({ detail: "Cross-site request blocked" }, { status: 403 });
      }
    } catch {
      return NextResponse.json({ detail: "Invalid referer" }, { status: 403 });
    }
  }

  return null;
}

export async function readProxyBody(request: NextRequest, method: string): Promise<BodyInit | undefined> {
  if (method === "GET" || method === "HEAD") {
    return undefined;
  }

  const contentType = request.headers.get("content-type");
  if (contentType?.includes("application/json")) {
    return JSON.stringify(await request.json());
  }
  if (contentType?.includes("multipart/form-data")) {
    return await request.formData();
  }
  return await request.text();
}

export function buildProxyRequestHeaders(request: NextRequest, token: string): HeadersInit {
  const contentType = request.headers.get("content-type");
  return {
    Authorization: `Bearer ${token}`,
    "X-Frontend-Origin": request.nextUrl.origin,
    ...(contentType?.includes("application/json") ? { "Content-Type": "application/json" } : {}),
  };
}

export async function buildProxyResponse(backendResponse: Response): Promise<NextResponse> {
  const responseBody = await backendResponse.arrayBuffer();
  const responseHeaders = new Headers();
  const passthroughHeaders = [
    "cache-control",
    "content-disposition",
    "content-type",
    "pragma",
    "x-request-id",
  ];

  for (const headerName of passthroughHeaders) {
    const value = backendResponse.headers.get(headerName);
    if (value) {
      responseHeaders.set(headerName, value);
    }
  }

  return new NextResponse(responseBody, {
    status: backendResponse.status,
    headers: responseHeaders,
  });
}
