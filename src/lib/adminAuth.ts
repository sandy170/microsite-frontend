export const ADMIN_ACCESS_COOKIE = "fotryx_admin_at";
export const COUPLE_ACCESS_COOKIE = "fotryx_couple_at";
export const PHOTOGRAPHER_ACCESS_COOKIE = "fotryx_photographer_at";

export function decodeJwtExp(token: string): number | null {
  try {
    const payloadBase64 = token.split(".")[1];
    if (!payloadBase64) return null;
    const normalized = payloadBase64.replace(/-/g, "+").replace(/_/g, "/");
    const payload = JSON.parse(atob(normalized)) as { exp?: number };
    return typeof payload.exp === "number" ? payload.exp : null;
  } catch {
    return null;
  }
}
