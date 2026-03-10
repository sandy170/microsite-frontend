'use client';

import { useMemo, useState } from "react";

import { Button } from "@/components/ui/Button";
import { SectionWrapper } from "@/components/ui/SectionWrapper";

export function QRShareSection() {
  const [copied, setCopied] = useState(false);
  const pageUrl = useMemo(
    () => (typeof window === "undefined" ? "" : window.location.href),
    []
  );
  const qrUrl = useMemo(() => {
    if (!pageUrl) return "";
    return `https://api.qrserver.com/v1/create-qr-code/?size=220x220&data=${encodeURIComponent(pageUrl)}`;
  }, [pageUrl]);

  async function copyLink() {
    if (!pageUrl) return;
    await navigator.clipboard.writeText(pageUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 1600);
  }

  return (
    <SectionWrapper
      id="share"
      className="bg-[radial-gradient(circle_at_20%_10%,rgba(212,175,55,0.12),transparent_45%),linear-gradient(180deg,#111111_0%,#0A0A0A_100%)] min-h-0 py-16"
    >
      <div className="max-w-xl mx-auto text-center space-y-5">
        <h2 className="text-2xl md:text-4xl font-serif text-white/90 uppercase tracking-widest">
          Share via QR
        </h2>
        <p className="text-sm uppercase tracking-[0.16em] text-white/65">
          Scan to view the wedding microsite.
        </p>
        {qrUrl ? (
          <img
            src={qrUrl}
            alt="QR code for microsite"
            className="mx-auto rounded-lg border border-[var(--border)]"
            width={220}
            height={220}
          />
        ) : null}
        <div className="flex flex-wrap items-center justify-center gap-3">
          <Button variant="outline" onClick={copyLink}>
            {copied ? "Link Copied" : "Copy Link"}
          </Button>
          {pageUrl ? (
            <a
              href={`https://wa.me/?text=${encodeURIComponent(pageUrl)}`}
              target="_blank"
              rel="noreferrer"
            >
              <Button variant="outline">Share on WhatsApp</Button>
            </a>
          ) : null}
          {qrUrl ? (
            <a href={qrUrl} download="wedding-microsite-qr.png">
              <Button variant="outline">Download QR Code</Button>
            </a>
          ) : null}
        </div>
      </div>
    </SectionWrapper>
  );
}
