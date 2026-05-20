'use client';

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { ArrowLeft, ChevronLeft, ChevronRight, Download, Folder, Share2, X } from "lucide-react";

import { Button } from "@/components/ui/Button";
import { getLocalUploadFallbackUrl, resolveAssetUrl } from "@/lib/assetUrl";
import {
  ApiError,
  getMicrositeContent,
  listImagesPaged,
  type ApiImage,
  type ApiMicrositeContent,
} from "@/lib/api";

const ACCESS_CODE_STORAGE_KEY = "fotryx_microsite_access_code";
const PAGE_SIZE = 24;

export function GalleryDetailExperience({
  slug,
  galleryId,
  publicBasePath,
}: Readonly<{
  slug: string;
  galleryId: number;
  publicBasePath?: string;
}>) {
  const [content, setContent] = useState<ApiMicrositeContent | null>(null);
  const [galleryImages, setGalleryImages] = useState<ApiImage[]>([]);
  const [totalImages, setTotalImages] = useState(0);
  const [page, setPage] = useState(1);
  const [accessCode, setAccessCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [activeImageIndex, setActiveImageIndex] = useState<number | null>(null);

  useEffect(() => {
    const saved = typeof window !== "undefined" ? window.sessionStorage.getItem(ACCESS_CODE_STORAGE_KEY) : null;
    if (saved) {
      setAccessCode(saved);
    }
  }, []);

  useEffect(() => {
    let active = true;

    async function load() {
      setLoading(true);
      try {
        const nextContent = await getMicrositeContent(slug, accessCode || undefined);
        const galleryExists = nextContent.galleries.some((gallery) => gallery.id === galleryId);
        if (!galleryExists) {
          throw new ApiError(404, "Gallery not found.");
        }
        const paged = await listImagesPaged(galleryId, page, PAGE_SIZE, true, accessCode || undefined);
        if (!active) return;
        setContent(nextContent);
        setGalleryImages(paged.items);
        setTotalImages(paged.total);
        setError(null);
      } catch (err) {
        if (!active) return;
        if (err instanceof ApiError && err.status === 403) {
          setError("This gallery requires microsite access from the main page.");
        } else if (err instanceof ApiError && err.status === 404) {
          setError("Gallery not found.");
        } else {
          setError(err instanceof Error ? err.message : "Failed to load gallery.");
        }
      } finally {
        if (active) setLoading(false);
      }
    }

    void load();
    return () => {
      active = false;
    };
  }, [accessCode, galleryId, page, slug]);

  const selectedGallery = useMemo(
    () => content?.galleries.find((gallery) => gallery.id === galleryId) ?? null,
    [content, galleryId]
  );
  const activeImage = activeImageIndex !== null ? galleryImages[activeImageIndex] ?? null : null;

  const totalPages = Math.max(1, Math.ceil(totalImages / PAGE_SIZE));

  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (activeImageIndex === null) return;
      if (event.key === "Escape") {
        setActiveImageIndex(null);
      } else if (event.key === "ArrowRight") {
        setActiveImageIndex((current) => (current === null ? 0 : Math.min(current + 1, galleryImages.length - 1)));
      } else if (event.key === "ArrowLeft") {
        setActiveImageIndex((current) => (current === null ? 0 : Math.max(current - 1, 0)));
      }
    }

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [activeImageIndex, galleryImages.length]);

  async function handleShareImage(url: string) {
    try {
      if (navigator.share) {
        await navigator.share({ title: selectedGallery?.title || "Gallery photo", url });
        return;
      }
      await navigator.clipboard.writeText(url);
    } catch {
      // no-op
    }
  }

  const micrositeHref = publicBasePath ?? `/${slug}`;

  return (
    <main className="luxury-noise luxury-vignette min-h-screen overflow-x-hidden bg-[var(--background)] px-4 py-8 text-[var(--foreground)] sm:px-6 sm:py-10">
      <div className="mx-auto max-w-6xl space-y-8">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-3">
            <Link
              href={`${micrositeHref || "/"}#gallery`}
              className="inline-flex items-center gap-2 text-xs uppercase tracking-[0.18em] text-white/55 transition-colors hover:text-[var(--gold)]"
            >
              <ArrowLeft size={16} />
              Back to microsite
            </Link>
            <div className="flex items-center gap-3">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-[rgba(212,175,55,0.35)] bg-[rgba(212,175,55,0.08)] text-[var(--gold)]">
                <Folder size={22} />
              </div>
              <div>
                <h1 className="text-2xl font-serif uppercase tracking-[0.08em] text-white/90 sm:text-3xl md:text-5xl md:tracking-[0.14em]">
                  {selectedGallery?.title || "Gallery"}
                </h1>
                <p className="text-xs uppercase tracking-[0.16em] text-white/50">
                  {totalImages} photo{totalImages === 1 ? "" : "s"}
                </p>
              </div>
            </div>
          </div>
        </div>

        {loading ? (
          <p className="text-sm uppercase tracking-[0.16em] text-white/60">Loading gallery...</p>
        ) : error ? (
          <div className="rounded-2xl border border-[var(--border)] bg-[var(--card)] p-6">
            <p className="text-sm text-white/70">{error}</p>
          </div>
        ) : galleryImages.length === 0 ? (
          <div className="rounded-2xl border border-[var(--border)] bg-[var(--card)] p-6">
            <p className="text-sm text-white/70">No photos yet.</p>
          </div>
        ) : (
          <>
            <div className="grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3 xl:grid-cols-4">
              {galleryImages.map((image, index) => (
                <button
                  key={image.id}
                  type="button"
                  aria-label={`${selectedGallery?.title || "Gallery"} image ${index + 1}`}
                  className="group overflow-hidden rounded-2xl border border-white/10 bg-[var(--card)] text-left"
                  onClick={() => setActiveImageIndex(index)}
                >
                  <img
                    src={resolveAssetUrl(image.cdn_url)}
                    alt={`${selectedGallery?.title || "Gallery"} image ${index + 1}`}
                    className="aspect-[4/5] w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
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
                </button>
              ))}
            </div>
            {totalPages > 1 ? (
              <div className="flex flex-col items-center justify-between gap-4 rounded-2xl border border-[var(--border)] bg-[var(--card)] p-4 sm:flex-row">
                <Button variant="outline" disabled={page <= 1} onClick={() => setPage((current) => current - 1)}>
                  Previous
                </Button>
                <p className="text-xs uppercase tracking-[0.16em] text-white/60">
                  Page {page} of {totalPages}
                </p>
                <Button
                  variant="outline"
                  disabled={page >= totalPages}
                  onClick={() => setPage((current) => current + 1)}
                >
                  Next
                </Button>
              </div>
            ) : null}
          </>
        )}
      </div>

      {activeImage ? (
        <div
          className="fixed inset-0 z-[70] flex items-center justify-center overflow-y-auto bg-black/90 p-3 backdrop-blur-sm sm:p-6"
          onClick={() => setActiveImageIndex(null)}
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-6xl space-y-4" onClick={(event) => event.stopPropagation()}>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-xs uppercase tracking-[0.16em] text-white/55">
                {activeImageIndex !== null ? `${activeImageIndex + 1} / ${galleryImages.length}` : ""}
              </p>
              <div className="flex flex-wrap gap-2">
                <a
                  href={resolveAssetUrl(activeImage.cdn_url)}
                  download={activeImage.original_filename}
                  aria-label="Download photo"
                  className="inline-flex h-12 w-12 items-center justify-center rounded-full border border-[rgba(212,175,55,0.45)] bg-transparent text-white transition-colors hover:bg-[rgba(212,175,55,0.12)] hover:shadow-[0_0_24px_rgba(212,175,55,0.22)]"
                >
                  <Download size={16} />
                </a>
                <Button
                  variant="outline"
                  aria-label="Share photo"
                  className="h-12 w-12 px-0 py-0"
                  onClick={() => void handleShareImage(resolveAssetUrl(activeImage.cdn_url))}
                >
                  <Share2 size={16} />
                </Button>
                <Button
                  variant="outline"
                  aria-label="Close photo preview"
                  className="h-12 w-12 px-0 py-0"
                  onClick={() => setActiveImageIndex(null)}
                >
                  <X size={16} />
                </Button>
              </div>
            </div>
            <div className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-2 sm:gap-3">
              <Button
                variant="outline"
                aria-label="Previous photo"
                className="h-11 w-11 px-0 py-0 sm:h-auto sm:w-auto sm:px-8 sm:py-4"
                onClick={() => setActiveImageIndex((current) => (current === null ? 0 : Math.max(current - 1, 0)))}
                disabled={activeImageIndex === 0}
              >
                <ChevronLeft size={18} />
              </Button>
              <img
                src={resolveAssetUrl(activeImage.cdn_url)}
                alt={selectedGallery?.title || "Gallery image"}
                className="max-h-[72vh] min-h-[45vh] w-full min-w-0 rounded-2xl border border-[var(--border)] object-contain sm:max-h-[82vh] sm:min-h-[50vh]"
                onError={(event) => {
                  const current = event.currentTarget;
                  if (current.dataset.fallbackApplied === "1") return;
                  const fallback = getLocalUploadFallbackUrl(activeImage.cdn_url);
                  if (!fallback) return;
                  if (current.src !== fallback) {
                    current.dataset.fallbackApplied = "1";
                    current.onerror = null;
                    current.src = fallback;
                  }
                }}
              />
              <Button
                variant="outline"
                aria-label="Next photo"
                className="h-11 w-11 px-0 py-0 sm:h-auto sm:w-auto sm:px-8 sm:py-4"
                onClick={() => setActiveImageIndex((current) => (current === null ? 0 : Math.min(current + 1, galleryImages.length - 1)))}
                disabled={activeImageIndex === galleryImages.length - 1}
              >
                <ChevronRight size={18} />
              </Button>
            </div>
          </div>
        </div>
      ) : null}
    </main>
  );
}
