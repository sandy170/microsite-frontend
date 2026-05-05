import { cookies } from "next/headers";

import { PHOTOGRAPHER_ACCESS_COOKIE } from "@/lib/adminAuth";
import { backendFetch, getAuthCookieOptions, getSecureCookieFlag } from "@/lib/adminServer";

export { backendFetch, getAuthCookieOptions, getSecureCookieFlag };

export async function getPhotographerAccessTokenFromCookie(): Promise<string | null> {
  return (await cookies()).get(PHOTOGRAPHER_ACCESS_COOKIE)?.value || null;
}

