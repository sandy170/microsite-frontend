import { cookies } from "next/headers";

import { ADMIN_ACCESS_COOKIE } from "@/lib/adminAuth";

const API_BASE_URL =
  process.env.API_BASE_URL ||
  process.env.NEXT_PUBLIC_API_BASE_URL ||
  "http://127.0.0.1:8000";

export async function backendFetch(path: string, init?: RequestInit): Promise<Response> {
  return fetch(`${API_BASE_URL}${path}`, {
    ...init,
    headers: {
      ...(init?.headers || {}),
    },
    cache: "no-store",
  });
}

export async function getAccessTokenFromCookie(): Promise<string | null> {
  return (await cookies()).get(ADMIN_ACCESS_COOKIE)?.value || null;
}

export function getSecureCookieFlag(): boolean {
  return process.env.NODE_ENV === "production";
}
