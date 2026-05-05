import { cookies } from "next/headers";

import { COUPLE_ACCESS_COOKIE } from "@/lib/adminAuth";
import { backendFetch, getAuthCookieOptions, getSecureCookieFlag } from "@/lib/adminServer";

export { backendFetch, getAuthCookieOptions, getSecureCookieFlag };

export async function getCoupleAccessTokenFromCookie(): Promise<string | null> {
  return (await cookies()).get(COUPLE_ACCESS_COOKIE)?.value || null;
}

