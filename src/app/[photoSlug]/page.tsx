import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { MicrositeExperience } from "@/components/microsite/MicrositeExperience";
import { PhotographerWebsiteExperience } from "@/components/photographer/PhotographerWebsiteExperience";
import { ApiError, getMicrositeContent, getPhotographerBySlug, getPhotographerWebsite } from "@/lib/api";
import { formatWeddingDate } from "@/lib/formatWeddingDate";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ photoSlug: string }>;
}): Promise<Metadata> {
  const { photoSlug } = await params;

  try {
    const photographer = await getPhotographerBySlug(photoSlug);
    return {
      title: `${photographer.name} - Fotryx`,
      description: `Wedding photography by ${photographer.name}`,
      openGraph: { title: `${photographer.name} - Fotryx`, type: "website" },
      robots: { index: true, follow: true },
    };
  } catch {
    try {
      const content = await getMicrositeContent(photoSlug);
      const title = `${content.couple_display_name} - Fotryx`;
      const date = formatWeddingDate(content.microsite.wedding_date);
      const location = content.microsite.location || "";
      const description = [date, location].filter(Boolean).join(" · ");
      const image = content.microsite.hero_image_url ?? undefined;

      return {
        title,
        description,
        openGraph: {
          title,
          description,
          type: "website",
          ...(image ? { images: [{ url: image }] } : {}),
        },
        twitter: {
          card: image ? "summary_large_image" : "summary",
          title,
          description,
          ...(image ? { images: [image] } : {}),
        },
        robots: { index: false, follow: false },
      };
    } catch {
      return { title: "Fotryx", robots: { index: false, follow: false } };
    }
  }
}

export default async function PublicSlugPage({
  params,
}: {
  params: Promise<{ photoSlug: string }>;
}) {
  const { photoSlug } = await params;

  let photographer;
  let website;

  try {
    [photographer, website] = await Promise.all([
      getPhotographerBySlug(photoSlug),
      getPhotographerWebsite(photoSlug),
    ]);
  } catch (err) {
    if (err instanceof ApiError && (err.status === 404 || err.status === 403)) {
      try {
        await getMicrositeContent(photoSlug);
      } catch (micrositeErr) {
        if (micrositeErr instanceof ApiError && (micrositeErr.status === 404 || micrositeErr.status === 403)) {
          notFound();
        }
        throw micrositeErr;
      }
      return <MicrositeExperience slug={photoSlug} />;
    }
    throw err;
  }

  return <PhotographerWebsiteExperience photographer={photographer} website={website} />;
}
