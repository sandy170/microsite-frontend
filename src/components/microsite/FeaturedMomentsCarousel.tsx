'use client';

import { useMemo, useState } from "react";
import { ArrowLeft, ArrowRight } from "lucide-react";

import { SectionWrapper } from "@/components/ui/SectionWrapper";
import type { ApiImage } from "@/lib/api";
import { getLocalUploadFallbackUrl, resolveAssetUrl } from "@/lib/assetUrl";

type Props = {
  images: ApiImage[];
  onImagePreview?: (src: string, alt: string) => void;
};

function offsetIndex(current: number, offset: number, length: number) {
  return (current + offset + length) % length;
}

export function FeaturedMomentsCarousel({ images, onImagePreview }: Readonly<Props>) {
  const slides = useMemo(
    () => {
      const featured = images.filter((image) => image.is_favorite);
      return (featured.length > 0 ? featured : images).slice(0, 8);
    },
    [images]
  );
  const [index, setIndex] = useState(0);

  if (slides.length === 0) {
    return null;
  }

  const current = slides[index];
  const leftSlide = slides[offsetIndex(index, -1, slides.length)];
  const rightSlide = slides[offsetIndex(index, 1, slides.length)];
  const farLeftSlide = slides.length > 2 ? slides[offsetIndex(index, -2, slides.length)] : null;
  const farRightSlide = slides.length > 2 ? slides[offsetIndex(index, 2, slides.length)] : null;

  const next = () => setIndex((value) => (value + 1) % slides.length);
  const prev = () => setIndex((value) => (value - 1 + slides.length) % slides.length);

  function renderImage(image: ApiImage, alt: string, className: string, onClick?: () => void) {
    return (
      <img
        src={resolveAssetUrl(image.cdn_url)}
        alt={alt}
        className={className}
        onClick={onClick}
        loading="lazy"
        onError={(event) => {
          const imageEl = event.currentTarget;
          if (imageEl.dataset.fallbackApplied === "1") return;
          const fallback = getLocalUploadFallbackUrl(image.cdn_url);
          if (!fallback) return;
          imageEl.dataset.fallbackApplied = "1";
          imageEl.onerror = null;
          imageEl.src = fallback;
        }}
      />
    );
  }

  return (
    <SectionWrapper id="featured" className="bg-[var(--background)]">
      <div className="mx-auto max-w-6xl space-y-8">
        <h2 className="text-center text-3xl font-serif uppercase tracking-widest text-white/90 md:text-5xl">
          Featured Moments
        </h2>

        <div className="space-y-8">
          <div className="relative mx-auto flex h-[320px] max-w-6xl items-center justify-center overflow-hidden md:h-[520px]">
            {farLeftSlide ? (
              <button
                type="button"
                onClick={prev}
                className="absolute left-[-2%] top-1/2 hidden h-[170px] w-[110px] -translate-y-1/2 overflow-hidden rounded-[26px] opacity-25 blur-[1px] transition-opacity hover:opacity-40 lg:block"
                aria-label="Previous featured moment"
              >
                {renderImage(farLeftSlide, farLeftSlide.original_filename, "h-full w-full object-cover")}
              </button>
            ) : null}

            {leftSlide ? (
              <button
                type="button"
                onClick={prev}
                className="absolute left-[8%] top-1/2 hidden h-[220px] w-[150px] -translate-y-1/2 overflow-hidden rounded-[28px] border border-white/10 opacity-70 shadow-[0_20px_60px_rgba(0,0,0,0.45)] transition-all hover:opacity-90 md:block lg:left-[13%] lg:h-[320px] lg:w-[210px]"
                aria-label="Previous featured moment"
              >
                {renderImage(leftSlide, leftSlide.original_filename, "h-full w-full object-cover")}
              </button>
            ) : null}

            <div className="relative z-10 w-full max-w-[280px] overflow-hidden rounded-[30px] shadow-[0_35px_80px_rgba(0,0,0,0.55)] md:max-w-[380px] lg:max-w-[480px]">
              {renderImage(
                current,
                current.original_filename,
                "h-[280px] w-full rounded-[30px] object-cover md:h-[420px] lg:h-[520px] cursor-zoom-in",
                () => onImagePreview?.(resolveAssetUrl(current.cdn_url), current.original_filename)
              )}
            </div>

            {rightSlide ? (
              <button
                type="button"
                onClick={next}
                className="absolute right-[8%] top-1/2 hidden h-[220px] w-[150px] -translate-y-1/2 overflow-hidden rounded-[28px] border border-white/10 opacity-70 shadow-[0_20px_60px_rgba(0,0,0,0.45)] transition-all hover:opacity-90 md:block lg:right-[13%] lg:h-[320px] lg:w-[210px]"
                aria-label="Next featured moment"
              >
                {renderImage(rightSlide, rightSlide.original_filename, "h-full w-full object-cover")}
              </button>
            ) : null}

            {farRightSlide ? (
              <button
                type="button"
                onClick={next}
                className="absolute right-[-2%] top-1/2 hidden h-[170px] w-[110px] -translate-y-1/2 overflow-hidden rounded-[26px] opacity-25 blur-[1px] transition-opacity hover:opacity-40 lg:block"
                aria-label="Next featured moment"
              >
                {renderImage(farRightSlide, farRightSlide.original_filename, "h-full w-full object-cover")}
              </button>
            ) : null}
          </div>

          <div className="flex items-center justify-center gap-4">
            <button
              type="button"
              onClick={prev}
              className="flex h-12 w-12 items-center justify-center rounded-full border border-[rgba(255,255,255,0.38)] text-white transition-colors hover:bg-white/8"
              aria-label="Previous featured moment"
            >
              <ArrowLeft size={18} />
            </button>
            <button
              type="button"
              onClick={next}
              className="flex h-12 w-12 items-center justify-center rounded-full border border-[rgba(255,255,255,0.38)] text-white transition-colors hover:bg-white/8"
              aria-label="Next featured moment"
            >
              <ArrowRight size={18} />
            </button>
          </div>
        </div>
      </div>
    </SectionWrapper>
  );
}
