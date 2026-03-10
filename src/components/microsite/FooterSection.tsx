export function FooterSection({
  coupleNames,
}: Readonly<{
  coupleNames: string;
}>) {
  return (
    <footer className="py-12 px-6 md:px-12 xl:px-24 bg-[var(--surface)] border-t border-[var(--border)]">
      <div className="max-w-5xl mx-auto text-center space-y-3">
        <p className="text-white text-2xl font-serif">{coupleNames}</p>
        <p className="text-xs uppercase tracking-[0.2em] text-white/55">
          Crafted with Fotryx
        </p>
        <p className="text-xs uppercase tracking-[0.18em] text-[rgba(212,175,55,0.9)]">
          Premium wedding microsites
        </p>
        <div className="flex flex-wrap items-center justify-center gap-4 pt-2 text-xs uppercase tracking-[0.14em] text-white/45">
          <span>Privacy</span>
          <span>Contact</span>
          <span>Powered by Fotryx</span>
        </div>
      </div>
    </footer>
  );
}
