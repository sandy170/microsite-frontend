import { NextRequest, NextResponse } from "next/server";

import { backendFetch, getPhotographerAccessTokenFromCookie } from "@/lib/photographerServer";
import {
  buildProxyRequestHeaders,
  buildProxyResponse,
  enforceTrustedOrigin,
  readProxyBody,
} from "@/lib/serverSecurity";

type Params = { params: Promise<{ path: string[] }> };

async function handle(request: NextRequest, params: Promise<{ path: string[] }>, method: string) {
  const blocked = enforceTrustedOrigin(request);
  if (blocked) {
    return blocked;
  }

  const token = await getPhotographerAccessTokenFromCookie();
  if (!token) {
    return NextResponse.json({ detail: "Unauthorized" }, { status: 401 });
  }

  const resolved = await params;
  const backendPath = `/${resolved.path.join("/")}`;
  const search = new URL(request.url).search;
  const targetPath = `/api${backendPath}${search}`;

  const body = await readProxyBody(request, method);

  const backendResponse = await backendFetch(targetPath, {
    method,
    headers: buildProxyRequestHeaders(request, token),
    body,
  });
  return buildProxyResponse(backendResponse);
}

export async function GET(request: NextRequest, { params }: Params): Promise<NextResponse> {
  return handle(request, params, "GET");
}

export async function POST(request: NextRequest, { params }: Params): Promise<NextResponse> {
  return handle(request, params, "POST");
}

export async function PATCH(request: NextRequest, { params }: Params): Promise<NextResponse> {
  return handle(request, params, "PATCH");
}

export async function DELETE(request: NextRequest, { params }: Params): Promise<NextResponse> {
  return handle(request, params, "DELETE");
}

