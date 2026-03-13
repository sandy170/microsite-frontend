import { NextRequest, NextResponse } from "next/server";

import { backendFetch, getCoupleAccessTokenFromCookie } from "@/lib/coupleServer";

type Params = { params: Promise<{ path: string[] }> };

async function handle(request: NextRequest, params: Promise<{ path: string[] }>, method: string) {
  const token = await getCoupleAccessTokenFromCookie();
  if (!token) {
    return NextResponse.json({ detail: "Unauthorized" }, { status: 401 });
  }

  const resolved = await params;
  const backendPath = `/${resolved.path.join("/")}`;
  const search = new URL(request.url).search;
  const targetPath = `/api${backendPath}${search}`;

  const requestContentType = request.headers.get("content-type");
  let requestBody: BodyInit | undefined;
  if (method !== "GET") {
    if (requestContentType?.includes("application/json")) {
      requestBody = JSON.stringify(await request.json());
    } else if (requestContentType?.includes("multipart/form-data")) {
      requestBody = await request.formData();
    } else {
      requestBody = await request.text();
    }
  }

  let backendResponse: Response;
  try {
    backendResponse = await backendFetch(targetPath, {
      method,
      headers: {
        Authorization: `Bearer ${token}`,
        ...(requestContentType?.includes("application/json") ? { "Content-Type": "application/json" } : {}),
      },
      body: requestBody,
    });
  } catch {
    return NextResponse.json(
      { detail: "Backend unavailable. Verify API server is running and NEXT_PUBLIC_API_URL is correct." },
      { status: 503 }
    );
  }

  const responseBody = await backendResponse.arrayBuffer();
  const headers = new Headers();
  const responseContentType = backendResponse.headers.get("content-type");
  const contentDisposition = backendResponse.headers.get("content-disposition");
  const contentLength = backendResponse.headers.get("content-length");

  if (responseContentType) headers.set("content-type", responseContentType);
  if (contentDisposition) headers.set("content-disposition", contentDisposition);
  if (contentLength) headers.set("content-length", contentLength);

  return new NextResponse(responseBody, {
    status: backendResponse.status,
    headers,
  });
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
