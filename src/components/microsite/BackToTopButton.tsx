'use client';

import { useEffect, useState } from "react";

import { Button } from "@/components/ui/Button";

export function BackToTopButton({
  showRsvpCta = true,
}: Readonly<{
  showRsvpCta?: boolean;
}>) {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const onScroll = () => setVisible(window.scrollY > 500);
    onScroll();
    window.addEventListener("scroll", onScroll);
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  if (!visible) return null;

  return (
    <>
      {showRsvpCta ? (
        <div className="fixed left-4 bottom-6 z-40 md:hidden">
          <a href="#rsvp">
            <Button variant="primary" className="px-5 py-3 text-xs">RSVP Now</Button>
          </a>
        </div>
      ) : null}
      <div className="fixed right-6 bottom-6 z-40">
        <Button variant="outline" onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}>
          Back to Top
        </Button>
      </div>
    </>
  );
}
