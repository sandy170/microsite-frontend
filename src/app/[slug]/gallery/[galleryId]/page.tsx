import type { Metadata } from "next";

import { GalleryDetailExperience } from "@/components/microsite/GalleryDetailExperience";

export async function generateMetadata(): Promise<Metadata> {
  return {
    title: "Sudharshan Renu Sree - Fotryx",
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
