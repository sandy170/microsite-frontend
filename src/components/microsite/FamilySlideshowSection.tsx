'use client';

import { useMemo } from "react";

import { SectionWrapper } from "@/components/ui/SectionWrapper";
import type { ApiImage } from "@/lib/api";
import { getLocalUploadFallbackUrl, resolveAssetUrl } from "@/lib/assetUrl";

type Props = {
  images: ApiImage[];
  onImagePreview?: (src: string, alt: string) => void;
};

export function FamilySlideshowSection({ images, onImagePreview }: Readonly<Props>) {
  const slides = useMemo(() => images.filter((image) => image.is_family), [images]);
  const marqueeSlides = useMemo(() => [...slides, ...slides], [slides]);

  if (slides.length === 0) {
    return (
      <SectionWrapper id="family" className="bg-[var(--surface)]">
        <div className="max-w-5xl mx-auto space-y-6">
          <h2 className="text-3xl md:text-5xl text-center font-serif text-white/90 uppercase tracking-widest">
            Family
          </h2>
          <article className="border border-[var(--border)] rounded-xl p-6 bg-[var(--card)] text-center">
            <p className="text-white/70">No family photos yet. Mark photos as family in the portal to show them here.</p>
          </article>
        </div>
      </SectionWrapper>
    );
  }

  return (
    <SectionWrapper id="family" className="bg-[var(--surface)] overflow-hidden">
      <div className="max-w-6xl mx-auto space-y-10">
        <h2 className="text-3xl md:text-5xl text-center font-serif text-white/90 uppercase tracking-[0.32em]">
          Family
        </h2>
        <div className="overflow-hidden rounded-[28px] border border-[var(--border)] bg-[rgba(255,255,255,0.03)] p-6 md:p-10">
          <div className="family-marquee flex w-max gap-5 md:gap-6">
            {marqueeSlides.map((image, index) => (
              <article
                key={`${image.id}-${index}`}
                className="w-[200px] shrink-0 overflow-hidden rounded-[18px] border border-white/10 bg-black/20 md:w-[280px]"
              >
                <img
                  src={resolveAssetUrl(image.cdn_url)}
                  alt={image.original_filename}
                  onClick={() => onImagePreview?.(resolveAssetUrl(image.cdn_url), image.original_filename)}
                  className="h-[270px] w-full object-cover transition-transform duration-400 hover:scale-[1.05] md:h-[360px]"
                  loading="lazy"
                  onError={(event) => {
                    const currentImage = event.currentTarget;
                    if (currentImage.dataset.fallbackApplied === "1") return;
                    const fallback = getLocalUploadFallbackUrl(image.cdn_url);
                    if (!fallback) return;
                    currentImage.dataset.fallbackApplied = "1";
                    currentImage.onerror = null;
                    currentImage.src = fallback;
                  }}
                />
              </article>
            ))}
          </div>
        </div>
      </div>
    </SectionWrapper>
  );
}
