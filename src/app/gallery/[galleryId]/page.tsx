import type { Metadata } from "next";
import { headers } from "next/headers";
import { notFound } from "next/navigation";

import { GalleryDetailExperience } from "@/components/microsite/GalleryDetailExperience";
import { resolveMicrositeByHost } from "@/lib/micrositeDomainServer";

export async function generateMetadata(): Promise<Metadata> {
  return {
    title: "Fotryx Gallery",
    robots: {
      index: false,
      follow: false,
    },
  };
}

export default async function DomainGalleryPage({
  params,
}: {
  params: Promise<{ galleryId: string }>;
}) {
  const { galleryId } = await params;
  const headerStore = await headers();
  const hostname = headerStore.get("x-forwarded-host") || headerStore.get("host");
  const resolved = await resolveMicrositeByHost(hostname);

  if (!resolved) {
    notFound();
  }

  return <GalleryDetailExperience slug={resolved.slug} galleryId={Number(galleryId)} publicBasePath="" />;
}
