import type { ApiDomainResolve, ApiMicrosite } from "@/lib/api";

const DEFAULT_MAIN_HOST = "fotryx.com";
const DEFAULT_ADMIN_HOST = "admin.fotryx.com";
const DEFAULT_COUPLE_HOST = "couple.fotryx.com";
const DEFAULT_PHOTOGRAPHER_HOST = "photographer.fotryx.com";
const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://127.0.0.1:8000";

export function normalizeHostname(value: string | null | undefined): string {
  return (value || "").trim().toLowerCase().split(":")[0] || "";
}

export function getKnownFotryxHosts(): string[] {
  return [
    normalizeHostname(process.env.NEXT_PUBLIC_MAIN_HOST || DEFAULT_MAIN_HOST),
    normalizeHostname(process.env.NEXT_PUBLIC_ADMIN_HOST || DEFAULT_ADMIN_HOST),
    normalizeHostname(process.env.NEXT_PUBLIC_COUPLE_HOST || DEFAULT_COUPLE_HOST),
    normalizeHostname(process.env.NEXT_PUBLIC_PHOTOGRAPHER_HOST || DEFAULT_PHOTOGRAPHER_HOST),
  ].filter(Boolean);
}

export function isKnownFotryxHost(hostname: string | null | undefined): boolean {
  const normalized = normalizeHostname(hostname);
  if (!normalized || normalized === "localhost" || normalized === "127.0.0.1") {
    return true;
  }
  return getKnownFotryxHosts().includes(normalized);
}

export async function resolveDomainHost(hostname: string): Promise<ApiDomainResolve | null> {
  const normalized = normalizeHostname(hostname);
  if (!normalized || isKnownFotryxHost(normalized)) {
    return null;
  }

  const response = await fetch(`${API_URL}/api/domains/resolve?host=${encodeURIComponent(normalized)}`, {
    cache: "no-store",
  });
  if (response.status === 404) {
    return null;
  }
  if (!response.ok) {
    throw new Error(`Domain resolution failed (${response.status}) for ${normalized}`);
  }
  return (await response.json()) as ApiDomainResolve;
}

export function buildMicrositePublicUrl(microsite: Pick<ApiMicrosite, "custom_domain" | "slug">, origin?: string): string {
  if (microsite.custom_domain) {
    return `https://${microsite.custom_domain}`;
  }
  if (!origin) {
    return `/${microsite.slug}`;
  }
  return `${origin.replace(/\/+$/, "")}/${microsite.slug}`;
}
