import type { Metadata } from "next";

import { GalleryDetailExperience } from "@/components/microsite/GalleryDetailExperience";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string; galleryId: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const titleSlug = slug
    .split("-")
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");

  return {
    title: `${titleSlug || "Microsite"} Gallery - Fotryx`,
    robots: {
      index: false,
      follow: false,
    },
  };
}

export default async function PublicGalleryPage({
  params,
}: {
  params: Promise<{ slug: string; galleryId: string }>;
}) {
  const { slug, galleryId } = await params;
  return <GalleryDetailExperience slug={slug} galleryId={Number(galleryId)} publicBasePath={`/${slug}`} />;
}
