import Link from "next/link";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Fotryx - Cinematic Wedding Experiences",
  description: "Fotryx helps photographers deliver stunning wedding microsites for their couples.",
};

// Marketing homepage - full design is Phase 2.
export default function MarketingPage() {
  return (
    <main className="min-h-screen bg-black text-white">
      <section className="mx-auto flex min-h-screen max-w-5xl flex-col justify-center px-6 py-20">
        <p className="text-sm uppercase tracking-[0.22em] text-white/45">Fotryx</p>
        <h1 className="mt-4 max-w-3xl font-serif text-5xl leading-tight md:text-7xl">
          Cinematic wedding experiences for photographers and couples.
        </h1>
        <p className="mt-6 max-w-2xl text-lg leading-8 text-white/68">
          Fotryx gives photographers a home for their brand and their couples a beautiful, private
          space to relive every moment.
        </p>
        <div className="mt-10 flex flex-wrap gap-4">
          <Link
            href="/photographer/login"
            className="rounded-full border border-white/20 px-5 py-3 text-sm uppercase tracking-[0.14em] text-white transition hover:border-white/50"
          >
            Photographer Portal
          </Link>
          <Link
            href="/couple/login"
            className="rounded-full border border-white/20 px-5 py-3 text-sm uppercase tracking-[0.14em] text-white transition hover:border-white/50"
          >
            Couple Portal
          </Link>
        </div>
      </section>
    </main>
  );
}
