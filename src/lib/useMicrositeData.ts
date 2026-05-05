'use client';

import { useEffect, useMemo, useState } from "react";
import {
  ApiError,
  getMicrositeContent,
  listImagesPaged,
  type ApiImage,
  type ApiMicrositeContent,
} from "@/lib/api";

export type GalleryWithImages = {
  gallery: ApiMicrositeContent["galleries"][number];
  images: ApiImage[];
  total_images: number;
};

const ACCESS_CODE_STORAGE_KEY = "fotryx_microsite_access_code";
const GALLERY_FETCH_CONCURRENCY = 3;

async function fetchGalleriesThrottled(
  galleries: ApiMicrositeContent["galleries"],
  accessCode: string | undefined,
): Promise<GalleryWithImages[]> {
  const results: GalleryWithImages[] = [];

  for (let i = 0; i < galleries.length; i += GALLERY_FETCH_CONCURRENCY) {
    const batch = galleries.slice(i, i + GALLERY_FETCH_CONCURRENCY);
    const batchResults = await Promise.all(
      batch.map(async (gallery) => {
        try {
          const firstPage = await listImagesPaged(gallery.id, 1, 8, true, accessCode);
          return { gallery, images: firstPage.items, total_images: firstPage.total };
        } catch (err) {
          // Some seeded or operational galleries may exist for uploads/admin work
          // without exposing a public preview feed. Skip those instead of failing
          // the entire microsite experience.
          if (err instanceof ApiError && (err.status === 403 || err.status === 404)) {
            return null;
          }
          throw err;
        }
      }),
    );
    results.push(...batchResults.filter((result): result is GalleryWithImages => result !== null));
  }

  return results;
}

export type MicrositeDataState = {
  content: ApiMicrositeContent | null;
  galleryCollections: GalleryWithImages[];
  accessCode: string;
  setAccessCode: (code: string) => void;
  error: string | null;
  needsAccessCode: boolean;
  loading: boolean;
  allImages: ApiImage[];
};

export function useMicrositeData(slug: string): MicrositeDataState {
  const [content, setContent] = useState<ApiMicrositeContent | null>(null);
  const [galleryCollections, setGalleryCollections] = useState<GalleryWithImages[]>([]);
  const [accessCode, setAccessCode] = useState<string>("");
  const [error, setError] = useState<string | null>(null);
  const [needsAccessCode, setNeedsAccessCode] = useState(false);
  const [loading, setLoading] = useState(true);

  // Restore access code from session storage on mount.
  useEffect(() => {
    const saved =
      typeof window !== "undefined"
        ? window.sessionStorage.getItem(ACCESS_CODE_STORAGE_KEY)
        : null;
    if (saved) setAccessCode(saved);
  }, []);

  useEffect(() => {
    let active = true;

    async function load() {
      setLoading(true);
      try {
        const nextContent = await getMicrositeContent(slug, accessCode || undefined);
        const collections = await fetchGalleriesThrottled(
          nextContent.galleries,
          accessCode || undefined,
        );
        if (!active) return;
        setContent(nextContent);
        setGalleryCollections(collections);
        setNeedsAccessCode(false);
        setError(null);
        if (accessCode && typeof window !== "undefined") {
          window.sessionStorage.setItem(ACCESS_CODE_STORAGE_KEY, accessCode);
        }
      } catch (err) {
        if (!active) return;
        if (err instanceof ApiError && err.status === 403) {
          setNeedsAccessCode(true);
          setContent(null);
          setGalleryCollections([]);
          if (typeof window !== "undefined") {
            window.sessionStorage.removeItem(ACCESS_CODE_STORAGE_KEY);
          }
          setError(accessCode ? "Invalid access code." : null);
          return;
        }
        if (err instanceof ApiError && err.status === 404) {
          setError("Microsite not found.");
        } else {
          setError(err instanceof Error ? err.message : "Failed to load microsite.");
        }
      } finally {
        if (active) setLoading(false);
      }
    }

    void load();
    return () => {
      active = false;
    };
  }, [slug, accessCode]);

  const allImages = useMemo<ApiImage[]>(
    () => galleryCollections.flatMap((c) => c.images),
    [galleryCollections],
  );

  return {
    content,
    galleryCollections,
    accessCode,
    setAccessCode,
    error,
    needsAccessCode,
    loading,
    allImages,
  };
}
