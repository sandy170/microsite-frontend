import { redirect } from "next/navigation";

import type { ApiMicrosite } from "@/lib/api";
import { backendFetch, getCoupleAccessTokenFromCookie } from "@/lib/coupleServer";

export default async function CoupleDashboardRedirectPage() {
  const token = await getCoupleAccessTokenFromCookie();

  if (!token) {
    redirect("/couple/login?next=/couple/dashboard");
  }

  let response: Response;

  try {
    response = await backendFetch("/api/microsites/mine", {
      headers: {
        Authorization: `Bearer ${token}`,
      },
    });
  } catch {
    return (
      <main className="min-h-screen bg-[var(--background)] px-6 py-16 text-white">
        <div className="mx-auto max-w-xl rounded-2xl border border-[var(--border)] bg-[var(--card)] p-6">
          <p className="text-xs uppercase tracking-[0.16em] text-white/45">Couple Portal</p>
          <h1 className="mt-2 text-3xl font-serif">Website editor unavailable</h1>
          <p className="mt-3 text-sm text-white/65">
            The portal could not reach the backend to open your microsite dashboard. Verify the API server is running and try again.
          </p>
        </div>
      </main>
    );
  }

  if (response.status === 401) {
    redirect("/couple/login?next=/couple/dashboard");
  }

  if (!response.ok) {
    return (
      <main className="min-h-screen bg-[var(--background)] px-6 py-16 text-white">
        <div className="mx-auto max-w-xl rounded-2xl border border-[var(--border)] bg-[var(--card)] p-6">
          <p className="text-xs uppercase tracking-[0.16em] text-white/45">Couple Portal</p>
          <h1 className="mt-2 text-3xl font-serif">Unable to open dashboard</h1>
          <p className="mt-3 text-sm text-white/65">
            The portal found your session, but it could not load the microsite assigned to this couple account.
          </p>
        </div>
      </main>
    );
  }

  const microsites = (await response.json()) as ApiMicrosite[];
  const primaryMicrosite = microsites[0];

  if (!primaryMicrosite?.slug) {
    return (
      <main className="min-h-screen bg-[var(--background)] px-6 py-16 text-white">
        <div className="mx-auto max-w-xl rounded-2xl border border-[var(--border)] bg-[var(--card)] p-6">
          <p className="text-xs uppercase tracking-[0.16em] text-white/45">Couple Portal</p>
          <h1 className="mt-2 text-3xl font-serif">No microsite assigned</h1>
          <p className="mt-3 text-sm text-white/65">
            This couple account does not have a wedding microsite yet. Link a microsite first, then reopen the dashboard.
          </p>
        </div>
      </main>
    );
  }

  redirect(`/couple/${primaryMicrosite.slug}/dashboard`);
}
