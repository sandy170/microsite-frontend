import { GalleryDetailExperience } from "@/components/microsite/GalleryDetailExperience";

export default async function CustomDomainGalleryPage({
  params,
}: {
  params: Promise<{ slug: string; galleryId: string }>;
}) {
  const { slug, galleryId } = await params;
  return <GalleryDetailExperience slug={slug} galleryId={Number(galleryId)} publicBasePath="" />;
}
