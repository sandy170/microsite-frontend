'use client';

import { use, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, Check, Download, Folder } from "lucide-react";

import { Button } from "@/components/ui/Button";
import {
  coupleDownloadImagesZip,
  coupleGetMe,
  coupleGetMicrositeContent,
  coupleListImages,
  coupleRefresh,
} from "@/lib/coupleClient";
import type { ApiGallery, ApiImage, ApiMicrositeContent } from "@/lib/api";
import { getLocalUploadFallbackUrl, resolveAssetUrl } from "@/lib/assetUrl";

export default function CoupleGalleryDetailPage({
  params,
}: {
  params: Promise<{ slug: string; galleryId: string }>;
}) {
  const { slug, galleryId } = use(params);
  const router = useRouter();
  const numericGalleryId = Number(galleryId);

  const [content, setContent] = useState<ApiMicrositeContent | null>(null);
  const [gallery, setGallery] = useState<ApiGallery | null>(null);
  const [images, setImages] = useState<ApiImage[]>([]);
  const [activeImage, setActiveImage] = useState<ApiImage | null>(null);
  const [status, setStatus] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [isSelectMode, setIsSelectMode] = useState(false);
  const [selectedImageIds, setSelectedImageIds] = useState<number[]>([]);

  useEffect(() => {
    async function load() {
      try {
        await coupleGetMe();
        const micrositeContent = await coupleGetMicrositeContent(slug);
        if (!micrositeContent) {
          setStatus("Microsite not found");
          return;
        }
        const selectedGallery = micrositeContent.galleries.find((entry) => entry.id === numericGalleryId) ?? null;
        if (!selectedGallery) {
          setStatus("Gallery not found");
          return;
        }
        const galleryImages = await coupleListImages(numericGalleryId, false);
        setContent(micrositeContent);
        setGallery(selectedGallery);
        setImages(galleryImages);
      } catch (err) {
        const message = err instanceof Error ? err.message : "Failed to load gallery";
        if (message.includes("401")) {
          router.replace(`/couple/login?next=/couple/${slug}/dashboard/gallery/${galleryId}`);
          return;
        }
        setStatus(message);
      } finally {
        setLoading(false);
      }
    }

    void load();
  }, [galleryId, numericGalleryId, router, slug]);

  useEffect(() => {
    const interval = setInterval(() => {
      void coupleRefresh().catch(() => router.replace(`/couple/login?next=/couple/${slug}/dashboard/gallery/${galleryId}`));
    }, 10 * 60 * 1000);
    return () => clearInterval(interval);
  }, [galleryId, router, slug]);

  const approvedCount = useMemo(() => images.filter((image) => image.is_approved).length, [images]);
  const pendingCount = images.length - approvedCount;

  function toggleImageSelection(imageId: number) {
    setSelectedImageIds((current) =>
      current.includes(imageId) ? current.filter((id) => id !== imageId) : [...current, imageId]
    );
  }

  function handleToggleSelectMode() {
    setIsSelectMode((current) => {
      if (current) {
        setSelectedImageIds([]);
      }
      return !current;
    });
  }

  async function handleDownloadSelected() {
    if (selectedImageIds.length === 0) return;
    try {
      const { blob, filename } = await coupleDownloadImagesZip({ image_ids: selectedImageIds });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = filename;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
    } catch (err) {
      setStatus(err instanceof Error ? err.message : "Failed to download zip");
    }
  }

  return (
    <main className="min-h-screen bg-[var(--background)] px-6 py-8 text-white md:px-12">
      <div className="mx-auto max-w-6xl space-y-8">
        <header className="rounded-xl border border-[var(--border)] bg-[var(--card)] p-5 space-y-4">
          <Link
            href={`/couple/${slug}/dashboard`}
            className="inline-flex items-center gap-2 text-xs uppercase tracking-[0.16em] text-white/55 hover:text-[var(--gold)]"
          >
            <ArrowLeft size={16} />
            Back to dashboard
          </Link>
          <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
            <div className="flex items-center gap-3">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-[rgba(212,175,55,0.35)] bg-[rgba(212,175,55,0.08)] text-[var(--gold)]">
                <Folder size={22} />
              </div>
              <div>
                <p className="text-xs uppercase tracking-[0.16em] text-white/50">Couple Gallery</p>
                <h1 className="text-3xl font-serif">{gallery?.title || "Gallery"}</h1>
                <p className="mt-1 text-sm text-white/60">
                  {images.length} photos | {approvedCount} approved | {pendingCount} pending
                </p>
              </div>
            </div>
            {content ? (
              <div className="flex items-center gap-3 self-start md:self-auto">
                <p className="text-sm text-white/60">
                  {content.couple_display_name}
                </p>
                <Button variant="outline" className="px-4 py-2 text-xs" onClick={handleToggleSelectMode}>
                  {isSelectMode ? "Cancel" : "Select"}
                </Button>
                <Button
                  variant="outline"
                  className="px-4 py-2 text-xs disabled:opacity-40"
                  onClick={handleDownloadSelected}
                  disabled={selectedImageIds.length === 0}
                >
                  <span className="inline-flex items-center gap-2">
                    <Download size={14} />
                    Download {selectedImageIds.length > 0 ? `(${selectedImageIds.length})` : ""}
                  </span>
                </Button>
              </div>
            ) : null}
          </div>
        </header>

        {loading ? <p className="text-sm uppercase tracking-[0.16em] text-white/60">Loading gallery...</p> : null}
        {!loading && status ? (
          <div className="rounded-xl border border-[var(--border)] bg-[var(--card)] p-5 text-sm text-white/70">
            {status}
          </div>
        ) : null}
        {!loading && !status && images.length === 0 ? (
          <div className="rounded-xl border border-[var(--border)] bg-[var(--card)] p-5 text-sm text-white/70">
            No photos in this gallery yet.
          </div>
        ) : null}
        {!loading && !status && images.length > 0 ? (
          <section className="grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-4">
            {images.map((image) => (
              <article key={image.id} className="overflow-hidden rounded-2xl border border-white/10 bg-[var(--card)]">
                <button
                  type="button"
                  className="relative block w-full text-left"
                  onClick={() => (isSelectMode ? toggleImageSelection(image.id) : setActiveImage(image))}
                >
                  <img
                    src={resolveAssetUrl(image.cdn_url)}
                    alt={image.original_filename}
                    className="aspect-[4/5] w-full object-cover"
                    loading="lazy"
                    onError={(event) => {
                      const current = event.currentTarget;
                      if (current.dataset.fallbackApplied === "1") return;
                      const fallback = getLocalUploadFallbackUrl(image.cdn_url);
                      if (!fallback) return;
                      current.dataset.fallbackApplied = "1";
                      current.onerror = null;
                      current.src = fallback;
                    }}
                  />
                  {isSelectMode ? (
                    <span
                      className={`absolute right-3 top-3 flex h-8 w-8 items-center justify-center rounded-full border ${
                        selectedImageIds.includes(image.id)
                          ? "border-[var(--gold)] bg-[var(--gold)] text-black"
                          : "border-white/35 bg-black/55 text-white"
                      }`}
                    >
                      {selectedImageIds.includes(image.id) ? <Check size={16} /> : null}
                    </span>
                  ) : null}
                </button>
                <div className="space-y-2 p-3">
                  <p className="truncate text-sm text-white/85">{image.original_filename}</p>
                  <p className="text-xs uppercase tracking-[0.14em] text-white/55">
                    {image.is_approved ? "Approved" : "Pending"}
                  </p>
                  {isSelectMode ? (
                    <p className="text-xs uppercase tracking-[0.14em] text-[var(--gold)]">
                      {selectedImageIds.includes(image.id) ? "Selected" : "Tap to select"}
                    </p>
                  ) : null}
                </div>
              </article>
            ))}
          </section>
        ) : null}
      </div>

      {activeImage ? (
        <div
          className="fixed inset-0 z-[70] flex items-center justify-center bg-black/90 p-6 backdrop-blur-sm"
          onClick={() => setActiveImage(null)}
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-5xl space-y-4" onClick={(event) => event.stopPropagation()}>
            <div className="flex items-center justify-between gap-4">
              <p className="truncate text-sm uppercase tracking-[0.16em] text-[rgba(212,175,55,0.95)]">
                {activeImage.original_filename}
              </p>
              <Button variant="outline" onClick={() => setActiveImage(null)}>
                Close
              </Button>
            </div>
            <img
              src={resolveAssetUrl(activeImage.cdn_url)}
              alt={activeImage.original_filename}
              className="max-h-[80vh] w-full rounded-xl border border-[var(--border)] object-contain"
              onError={(event) => {
                const current = event.currentTarget;
                if (current.dataset.fallbackApplied === "1") return;
                const fallback = getLocalUploadFallbackUrl(activeImage.cdn_url);
                if (!fallback) return;
                current.dataset.fallbackApplied = "1";
                current.onerror = null;
                current.src = fallback;
              }}
            />
          </div>
        </div>
      ) : null}
    </main>
  );
}
