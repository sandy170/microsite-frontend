const DEFAULT_MAIN_HOST = "fotryx.com";
const DEFAULT_ADMIN_HOST = "admin.fotryx.com";
const DEFAULT_COUPLE_HOST = "couple.fotryx.com";
const DEFAULT_PHOTOGRAPHER_HOST = "photographer.fotryx.com";
const DEFAULT_API_HOST = "api.fotryx.com";

function normalizeHostname(value: string | null | undefined): string {
  return (value || "").trim().toLowerCase().split(":")[0] || "";
}

function resolvePublicHost(envName: string, fallback: string): string {
  const value = normalizeHostname(process.env[envName] || fallback);
  if (process.env.NODE_ENV === "production" && (!value || value === "localhost" || value === "127.0.0.1")) {
    throw new Error(`${envName} must be set to a production hostname`);
  }
  return value;
}

export function getMicrositeHostConfig() {
  return {
    marketingHost: resolvePublicHost("NEXT_PUBLIC_MAIN_HOST", DEFAULT_MAIN_HOST),
    adminHost: resolvePublicHost("NEXT_PUBLIC_ADMIN_HOST", DEFAULT_ADMIN_HOST),
    coupleHost: resolvePublicHost("NEXT_PUBLIC_COUPLE_HOST", DEFAULT_COUPLE_HOST),
    photographerHost: resolvePublicHost("NEXT_PUBLIC_PHOTOGRAPHER_HOST", DEFAULT_PHOTOGRAPHER_HOST),
    apiHost: resolvePublicHost("NEXT_PUBLIC_API_HOSTNAME", DEFAULT_API_HOST),
  };
}

export function isReservedControlPlaneHost(hostname: string | null | undefined): boolean {
  const normalized = normalizeHostname(hostname);
  if (!normalized || normalized === "localhost" || normalized === "127.0.0.1") {
    return false;
  }
  const config = getMicrositeHostConfig();
  return [config.marketingHost, config.adminHost, config.coupleHost, config.photographerHost, config.apiHost].includes(
    normalized
  );
}

export function getReservedHostRedirect(hostname: string | null | undefined): string | null {
  const normalized = normalizeHostname(hostname);
  if (!normalized) return null;
  const config = getMicrositeHostConfig();
  if (normalized === config.marketingHost) return `https://${config.marketingHost}`;
  if (normalized === config.adminHost) return `https://${config.adminHost}/admin/login`;
  if (normalized === config.coupleHost) return `https://${config.coupleHost}/couple/login`;
  if (normalized === config.photographerHost) return `https://${config.photographerHost}/photographer/login`;
  return null;
}
