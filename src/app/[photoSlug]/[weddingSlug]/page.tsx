import type { Metadata } from "next";
import { MicrositeExperience } from "@/components/microsite/MicrositeExperience";
import { getMicrositeContent, ApiError } from "@/lib/api";
import { formatWeddingDate } from "@/lib/formatWeddingDate";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ weddingSlug: string }>;
}): Promise<Metadata> {
  const { weddingSlug } = await params;

  try {
    const content = await getMicrositeContent(weddingSlug);
    const title = `${content.couple_display_name} — Fotryx`;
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
  } catch (err) {
    if (err instanceof ApiError && (err.status === 403 || err.status === 404)) {
      return {
        title: "Fotryx",
        robots: { index: false, follow: false },
      };
    }
    return {
      title: "Fotryx",
      robots: { index: false, follow: false },
    };
  }
}

export default async function MicrositePage({
  params,
}: {
  params: Promise<{ weddingSlug: string }>;
}) {
  const { weddingSlug } = await params;
  return <MicrositeExperience slug={weddingSlug} />;
}
