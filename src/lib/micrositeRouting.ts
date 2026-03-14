import type { ApiMicrosite, ApiMicrositeDomainResolve } from "@/lib/api";

export function normalizePublicBasePath(publicBasePath?: string): string {
  if (!publicBasePath || publicBasePath === "/") return "";
  const trimmed = publicBasePath.trim().replace(/\/+$/, "");
  if (!trimmed) return "";
  return trimmed.startsWith("/") ? trimmed : `/${trimmed}`;
}

export function buildMicrositeHref(publicBasePath: string | undefined, suffix = ""): string {
  const base = normalizePublicBasePath(publicBasePath);
  if (!suffix) {
    return base || "/";
  }
  if (suffix.startsWith("#") || suffix.startsWith("?")) {
    return `${base || "/"}${suffix}`;
  }
  const normalizedSuffix = suffix.startsWith("/") ? suffix : `/${suffix}`;
  return `${base}${normalizedSuffix}` || normalizedSuffix;
}

export function buildMicrositePublicUrl(microsite: Pick<ApiMicrosite, "canonical_domain" | "slug">, origin?: string): string {
  if (microsite.canonical_domain) {
    return `https://${microsite.canonical_domain}`;
  }
  if (!origin) {
    return `/${microsite.slug}`;
  }
  return `${origin.replace(/\/+$/, "")}/${microsite.slug}`;
}

export function getCanonicalRedirectUrl(resolved: ApiMicrositeDomainResolve): string | null {
  if (!resolved.redirect_to_canonical || !resolved.canonical_url) {
    return null;
  }
  return resolved.canonical_url;
}
