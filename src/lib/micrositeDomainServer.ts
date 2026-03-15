import { ApiMicrositeDomainResolve, ApiError } from "@/lib/api";

const API_URL = process.env.NEXT_PUBLIC_API_URL || (process.env.NODE_ENV === "production" ? "https://api.fotryx.com" : "http://127.0.0.1:8000");

function normalizeHostname(value: string | null): string | null {
  if (!value) return null;
  const trimmed = value.trim().toLowerCase();
  if (!trimmed) return null;
  return trimmed.split(":")[0] || null;
}

export async function resolveMicrositeByHost(hostname: string | null): Promise<ApiMicrositeDomainResolve | null> {
  const normalized = normalizeHostname(hostname);
  if (!normalized) return null;

  const response = await fetch(`${API_URL}/api/microsites/resolve-domain?hostname=${encodeURIComponent(normalized)}`, {
    cache: "no-store",
  });

  if (response.status === 404) {
    return null;
  }

  if (!response.ok) {
    throw new ApiError(response.status, `Domain resolution failed (${response.status}) for ${normalized}`);
  }

  return (await response.json()) as ApiMicrositeDomainResolve;
}
