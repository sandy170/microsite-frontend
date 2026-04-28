import type { Metadata } from "next";

import { GalleryDetailExperience } from "@/components/microsite/GalleryDetailExperience";

export async function generateMetadata(): Promise<Metadata> {
  return {
    title: "Gallery - Fotryx",
    robots: { index: false, follow: false },
  };
}

export default async function SlugGalleryPage({
  params,
}: {
  params: Promise<{ photoSlug: string; galleryId: string }>;
}) {
  const { photoSlug, galleryId } = await params;
  return <GalleryDetailExperience slug={photoSlug} galleryId={Number(galleryId)} />;
}
