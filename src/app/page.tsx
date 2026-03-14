import { headers } from "next/headers";
import { redirect } from "next/navigation";

import { MicrositeExperience } from "@/components/microsite/MicrositeExperience";
import { resolveMicrositeByHost } from "@/lib/micrositeDomainServer";
import { getCanonicalRedirectUrl } from "@/lib/micrositeRouting";

export default async function Home() {
  const headerStore = await headers();
  const hostname = headerStore.get("x-forwarded-host") || headerStore.get("host");
  const resolved = await resolveMicrositeByHost(hostname);

  if (resolved) {
    const canonicalRedirect = getCanonicalRedirectUrl(resolved);
    if (canonicalRedirect) {
      redirect(canonicalRedirect);
    }
    return <MicrositeExperience slug={resolved.slug} publicBasePath="" />;
  }

  redirect("/sudharshan-weds-renusree");
}
