import Link from "next/link";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Cinematic Wedding Experiences",
  description: "Fotryx gives photographers a secure, premium platform for delivering wedding microsites, guest galleries, and couple portals.",
};

const pillars = [
  {
    title: "Security by default",
    body: "Scoped access, private delivery paths, hardened headers, and operational guardrails built into the platform shell.",
  },
  {
    title: "Brand-first presentation",
    body: "Photographers lead with their voice while every couple receives a tailored, editorial wedding experience.",
  },
  {
    title: "Clean operational flow",
    body: "From portal login to galleries, RSVPs, wishes, and reminders, the experience stays calm, clear, and premium.",
  },
];

const workflow = [
  "Photographer launches a branded experience and publishes event content.",
  "Couple collaborates from a protected dashboard with polished content controls.",
  "Guests enter a curated microsite with RSVP, galleries, announcements, and sharing in one elegant flow.",
];

export default function MarketingPage() {
  return (
    <main className="premium-shell min-h-screen text-[var(--foreground)]">
      <section className="mx-auto flex min-h-screen w-full max-w-7xl flex-col px-6 pb-16 pt-8 md:px-10 lg:px-12">
        <header className="animate-fade-up glass-panel flex items-center justify-between rounded-full px-5 py-3">
          <div>
            <p className="eyebrow text-[11px]">Fotryx</p>
          </div>
          <nav className="flex items-center gap-2 text-sm">
            <Link href="/photographer/login" className="rounded-full px-4 py-2 text-[var(--ink-soft)] hover:-translate-y-0.5 hover:text-[var(--foreground)]">
              Photographer
            </Link>
            <Link href="/couple/login" className="rounded-full px-4 py-2 text-[var(--ink-soft)] hover:-translate-y-0.5 hover:text-[var(--foreground)]">
              Couple
            </Link>
            <Link href="/admin/login" className="rounded-full border border-[var(--border)] bg-[var(--foreground)] px-4 py-2 text-white hover:-translate-y-0.5 hover:opacity-90">
              Admin
            </Link>
          </nav>
        </header>

        <div className="grid flex-1 items-center gap-10 py-14 lg:grid-cols-[1.2fr_0.8fr] lg:py-20">
          <section className="animate-fade-up">
            <p className="eyebrow text-xs">Production-ready wedding platform</p>
            <h1 className="mt-5 max-w-4xl text-5xl leading-[0.94] md:text-7xl lg:text-[5.6rem]">
              Secure system flow with an editorial, ultra-premium guest experience.
            </h1>
            <p className="mt-6 max-w-2xl text-lg leading-8 text-[var(--ink-soft)] md:text-xl">
              Fotryx combines photographer control, couple collaboration, and guest delight in a platform shaped for real-world operations, private access, and luxury presentation.
            </p>
            <div className="mt-10 flex flex-wrap gap-4">
              <Link
                href="/photographer/login"
                className="rounded-full bg-[var(--foreground)] px-6 py-3 text-sm uppercase tracking-[0.16em] text-white hover:-translate-y-0.5 hover:opacity-90"
              >
                Enter Photographer Portal
              </Link>
              <Link
                href="/couple/login"
                className="rounded-full border border-[var(--border)] bg-white/50 px-6 py-3 text-sm uppercase tracking-[0.16em] text-[var(--foreground)] hover:-translate-y-0.5 hover:border-[var(--gold)]"
              >
                Open Couple Portal
              </Link>
            </div>
          </section>

          <aside className="animate-fade-up glass-panel rounded-[2rem] p-6 md:p-8">
            <p className="eyebrow text-[11px]">System Flow</p>
            <div className="mt-5 space-y-4">
              {workflow.map((step, index) => (
                <div key={step} className="rounded-[1.5rem] border border-[var(--border)] bg-white/50 p-5">
                  <p className="text-xs uppercase tracking-[0.22em] text-[var(--accent)]">Stage {index + 1}</p>
                  <p className="mt-2 text-base leading-7 text-[var(--foreground)]">{step}</p>
                </div>
              ))}
            </div>
          </aside>
        </div>

        <div className="section-divider" />

        <section className="grid gap-6 py-14 md:grid-cols-3">
          {pillars.map((pillar, index) => (
            <article
              key={pillar.title}
              className="animate-fade-up glass-panel rounded-[1.75rem] p-6"
              style={{ animationDelay: `${index * 110}ms` }}
            >
              <p className="eyebrow text-[11px]">0{index + 1}</p>
              <h2 className="mt-4 text-3xl">{pillar.title}</h2>
              <p className="mt-3 text-base leading-7 text-[var(--ink-soft)]">{pillar.body}</p>
            </article>
          ))}
        </section>
      </section>
    </main>
  );
}
