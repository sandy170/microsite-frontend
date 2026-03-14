'use client';

import Link from "next/link";
import { useEffect, useState } from "react";
import { ArrowRight } from "lucide-react";

import { SectionWrapper } from "@/components/ui/SectionWrapper";
import { listImages, type ApiImage } from "@/lib/api";
import { getLocalUploadFallbackUrl, resolveAssetUrl } from "@/lib/assetUrl";
import { buildMicrositeHref } from "@/lib/micrositeRouting";

export function LivePhotosSection({
  galleryIds,
  publicBasePath,
  accessCode,
  onImagePreview,
}: Readonly<{
  galleryIds: number[];
  publicBasePath: string;
  accessCode?: string;
  onImagePreview?: (src: string, alt: string) => void;
}>) {
  const [images, setImages] = useState<ApiImage[]>([]);

  useEffect(() => {
    let active = true;

    async function load() {
      const responses = await Promise.all(
        galleryIds.map((id) => listImages(id, true, accessCode).catch(() => [] as ApiImage[]))
      );
      const merged = responses.flat().sort((a, b) => (a.id < b.id ? 1 : -1));
      if (active) setImages(merged);
    }

    void load();
    const interval = setInterval(() => {
      void load();
    }, 15000);
    return () => {
      active = false;
      clearInterval(interval);
    };
  }, [accessCode, galleryIds]);

  const visibleImages = images.slice(0, 7);
  const hasMore = images.length > 7;

  return (
    <SectionWrapper id="live" className="bg-[var(--background)]">
      <div className="max-w-6xl mx-auto space-y-8">
        <h2 className="text-3xl md:text-5xl text-center font-serif text-white/90 uppercase tracking-widest">
          Live Photos from the Wedding
        </h2>
        {images.length === 0 ? (
          <p className="text-center text-white/60">
            Photos from the celebration will appear here live during the wedding.
          </p>
        ) : (
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            {visibleImages.map((image) => (
              <img
                key={image.id}
                src={resolveAssetUrl(image.cdn_url)}
                alt={image.original_filename}
                onClick={() => onImagePreview?.(resolveAssetUrl(image.cdn_url), image.original_filename)}
                className="w-full h-40 md:h-52 object-cover rounded-lg border border-white/10"
                loading="lazy"
                onError={(event) => {
                  const current = event.currentTarget;
                  if (current.dataset.fallbackApplied === "1") return;
                  const fallback = getLocalUploadFallbackUrl(image.cdn_url);
                  if (!fallback) return;
                  if (current.src !== fallback) {
                    current.dataset.fallbackApplied = "1";
                    current.onerror = null;
                    current.src = fallback;
                  }
                }}
              />
            ))}
            {hasMore ? (
              <Link
                href={buildMicrositeHref(publicBasePath, "#gallery")}
                className="flex h-40 md:h-52 flex-col items-center justify-center rounded-lg border border-dashed border-[rgba(212,175,55,0.35)] bg-[rgba(212,175,55,0.08)] text-center transition-colors hover:bg-[rgba(212,175,55,0.14)]"
              >
                <span className="text-xs uppercase tracking-[0.18em] text-[var(--gold)]">View more</span>
                <ArrowRight size={18} className="mt-3 text-white/80" />
              </Link>
            ) : null}
          </div>
        )}
      </div>
    </SectionWrapper>
  );
}
