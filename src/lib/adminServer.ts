import { cookies } from "next/headers";

import { ADMIN_ACCESS_COOKIE } from "@/lib/adminAuth";

const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://127.0.0.1:8000";

export async function backendFetch(path: string, init?: RequestInit): Promise<Response> {
  return fetch(`${API_URL}${path}`, {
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

export function getAuthCookieOptions(maxAge: number) {
  return {
    httpOnly: true,
    secure: getSecureCookieFlag(),
    sameSite: "strict" as const,
    path: "/",
    maxAge,
    priority: "high" as const,
  };
}
