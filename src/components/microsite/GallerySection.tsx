'use client';

import Link from "next/link";
import { motion } from "framer-motion";
import { ArrowRight, Folder } from "lucide-react";

import { SectionWrapper } from "@/components/ui/SectionWrapper";
import { getLocalUploadFallbackUrl, resolveAssetUrl } from "@/lib/assetUrl";
import { type ApiGallery, type ApiImage } from "@/lib/api";

type GalleryWithImages = {
  gallery: ApiGallery;
  images: ApiImage[];
  total_images?: number;
};

export function GallerySection({
  collections,
  slug,
  publicBasePath,
  onImagePreview,
}: Readonly<{
  collections: GalleryWithImages[];
  slug: string;
  publicBasePath?: string;
  onImagePreview?: (src: string, alt: string) => void;
}>) {
  return (
    <SectionWrapper id="gallery" className="bg-[var(--surface)]">
      <div className="mx-auto max-w-6xl space-y-10">
        <h2 className="text-center text-3xl font-serif uppercase tracking-widest text-white/90 md:text-5xl">
          Gallery
        </h2>
        {collections.length === 0 ? (
          <p className="text-center text-gray-400">Gallery highlights will appear here soon.</p>
        ) : (
          <div className="grid grid-cols-1 gap-8 md:grid-cols-2">
            {collections.map(({ gallery, images, total_images }, index) => {
              const coverImage = gallery.cover_image_url
                ? images.find((image) => image.cdn_url === gallery.cover_image_url)
                : null;
              const previewImages = coverImage
                ? [coverImage, ...images.filter((image) => image.id !== coverImage.id)].slice(0, 3)
                : images.slice(0, 3);
              const totalCount = total_images ?? images.length;
              const showViewMore = totalCount > 3;
              const basePath = publicBasePath ?? `/${slug}`;
              const href = `${basePath.replace(/\/+$/, "")}/gallery/${gallery.id}`;
              return (
                <motion.article
                  key={gallery.id}
                  className="rounded-[28px] border border-[var(--border)] bg-[var(--card)] p-5"
                  initial={{ opacity: 0, y: 30 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true }}
                  transition={{ duration: 0.7, delay: index * 0.06 }}
                >
                  <div className="space-y-5">
                    <div className="flex items-start justify-between gap-4">
                      <Link href={href} className="flex items-center gap-3">
                        <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-[rgba(212,175,55,0.35)] bg-[rgba(212,175,55,0.08)] text-[var(--gold)]">
                          <Folder size={22} />
                        </div>
                        <div>
                          <h3 className="text-lg font-medium text-white">{gallery.title}</h3>
                          <p className="text-xs uppercase tracking-[0.16em] text-white/50">
                            {totalCount} photo{totalCount === 1 ? "" : "s"}
                          </p>
                        </div>
                      </Link>
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                      {previewImages.map((image, imageIndex) => (
                        <div key={image.id} className="group relative overflow-hidden rounded-xl border border-white/10 bg-black/30">
                          <img
                            src={resolveAssetUrl(image.cdn_url)}
                            alt={`${gallery.title} preview ${imageIndex + 1}`}
                            onClick={() => onImagePreview?.(resolveAssetUrl(image.cdn_url), `${gallery.title} preview ${imageIndex + 1}`)}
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
                        </div>
                      ))}
                      {showViewMore ? (
                        <Link
                          href={href}
                          className="flex aspect-[4/5] flex-col items-center justify-center rounded-xl border border-dashed border-[rgba(212,175,55,0.35)] bg-[rgba(212,175,55,0.08)] p-4 text-center transition-colors hover:bg-[rgba(212,175,55,0.14)]"
                        >
                          <span className="text-xs uppercase tracking-[0.2em] text-[var(--gold)]">
                            View more
                          </span>
                          <ArrowRight size={20} className="mt-3 text-white/80" />
                        </Link>
                      ) : null}
                    </div>
                    {totalCount === 0 ? <p className="text-sm text-white/60">No photos yet.</p> : null}
                  </div>
                </motion.article>
              );
            })}
          </div>
        )}
      </div>
    </SectionWrapper>
  );
}
