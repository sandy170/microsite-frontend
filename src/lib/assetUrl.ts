const API_URL = process.env.NEXT_PUBLIC_API_URL || (process.env.NODE_ENV === "production" ? "https://api.fotryx.com" : "http://127.0.0.1:8000");

function normalizePublicUrl(url: string): string {
  return encodeURI(url);
}

function getUploadsPathname(url: string): string | null {
  try {
    const parsed = new URL(url, API_URL);
    const marker = "/uploads/";
    const markerIndex = parsed.pathname.indexOf(marker);
    if (markerIndex === -1) {
      return null;
    }
    return parsed.pathname.slice(markerIndex);
  } catch {
    return null;
  }
}

export function getBackendBaseUrl(): string {
  return API_URL;
}

export function resolveAssetUrl(url: string): string {
  if (url.startsWith("http://") || url.startsWith("https://")) {
    return normalizePublicUrl(url);
  }
  if (url.startsWith("/")) {
    return normalizePublicUrl(`${API_URL}${url}`);
  }
  return normalizePublicUrl(`${API_URL}/${url}`);
}

export function getLocalUploadFallbackUrl(url: string): string | null {
  const pathname = getUploadsPathname(url);
  return pathname ? normalizePublicUrl(`${API_URL}${pathname}`) : null;
}
