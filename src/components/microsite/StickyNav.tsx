'use client';

import { useEffect, useMemo, useState } from "react";

const ITEMS = [
  { id: "story", label: "Story" },
  { id: "events", label: "Events" },
  { id: "gallery", label: "Gallery" },
  { id: "rsvp", label: "RSVP" },
  { id: "wishes", label: "Wishes" },
];

export function StickyNav({
  showGallery = true,
  showRsvp = true,
}: Readonly<{
  showGallery?: boolean;
  showRsvp?: boolean;
}>) {
  const links = useMemo(
    () =>
      ITEMS.filter((item) => {
        if (item.id === "gallery") return showGallery;
        if (item.id === "rsvp") return showRsvp;
        return true;
      }),
    [showGallery, showRsvp]
  );
  const [activeId, setActiveId] = useState<string>(ITEMS[0].id);
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((entry) => entry.isIntersecting)
          .sort((a, b) => b.intersectionRatio - a.intersectionRatio);
        if (visible[0]?.target?.id) {
          setActiveId(visible[0].target.id);
        }
      },
      {
        rootMargin: "-35% 0px -45% 0px",
        threshold: [0.1, 0.3, 0.6],
      }
    );

    links.forEach((item) => {
      const section = document.getElementById(item.id);
      if (section) observer.observe(section);
    });

    const onScroll = () => setScrolled(window.scrollY > 24);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });

    return () => {
      observer.disconnect();
      window.removeEventListener("scroll", onScroll);
    };
  }, [links]);

  return (
    <nav
      className={`sticky top-0 z-40 border-b transition-all duration-300 ${
        scrolled
          ? "backdrop-blur-md bg-[rgba(0,0,0,0.6)] border-[var(--border)]"
          : "bg-transparent border-transparent"
      }`}
    >
      <div className="max-w-6xl mx-auto flex items-center justify-center gap-3 overflow-x-auto px-3 py-3 md:gap-8 md:px-4">
        {links.map((item) => (
          <a
            key={item.id}
            href={`#${item.id}`}
            className={`text-xs md:text-sm uppercase tracking-[0.18em] whitespace-nowrap transition-colors ${
              activeId === item.id
                ? "text-[var(--gold)]"
                : "text-white/70 hover:text-white"
            }`}
          >
            {item.label}
          </a>
        ))}
      </div>
    </nav>
  );
}
