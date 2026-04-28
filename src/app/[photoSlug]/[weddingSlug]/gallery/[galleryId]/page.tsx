import type { Metadata } from "next";
import { GalleryDetailExperience } from "@/components/microsite/GalleryDetailExperience";

export async function generateMetadata(): Promise<Metadata> {
  return {
    title: "Gallery — Fotryx",
    robots: { index: false, follow: false },
  };
}

export default async function PublicGalleryPage({
  params,
}: {
  params: Promise<{ weddingSlug: string; galleryId: string }>;
}) {
  const { weddingSlug, galleryId } = await params;
  return <GalleryDetailExperience slug={weddingSlug} galleryId={Number(galleryId)} />;
}
