import { NextRequest, NextResponse } from "next/server";

import { backendFetch, getPhotographerAccessTokenFromCookie } from "@/lib/photographerServer";

type Params = { params: Promise<{ path: string[] }> };

async function handle(request: NextRequest, params: Promise<{ path: string[] }>, method: string) {
  const token = await getPhotographerAccessTokenFromCookie();
  if (!token) {
    return NextResponse.json({ detail: "Unauthorized" }, { status: 401 });
  }

  const resolved = await params;
  const backendPath = `/${resolved.path.join("/")}`;
  const search = new URL(request.url).search;
  const targetPath = `/api${backendPath}${search}`;

  const contentType = request.headers.get("content-type");
  let body: BodyInit | undefined;
  if (method !== "GET") {
    if (contentType?.includes("application/json")) {
      body = JSON.stringify(await request.json());
    } else if (contentType?.includes("multipart/form-data")) {
      body = await request.formData();
    } else {
      body = await request.text();
    }
  }

  const backendResponse = await backendFetch(targetPath, {
    method,
    headers: {
      Authorization: `Bearer ${token}`,
      ...(contentType?.includes("application/json") ? { "Content-Type": "application/json" } : {}),
    },
    body,
  });

  const text = await backendResponse.text();
  return new NextResponse(text, { status: backendResponse.status });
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

