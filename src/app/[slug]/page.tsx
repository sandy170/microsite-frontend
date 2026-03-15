import type { Metadata } from "next";
import { MicrositeExperience } from "@/components/microsite/MicrositeExperience";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const titleSlug = slug
    .split("-")
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");

  return {
    title: `${titleSlug || "Microsite"} - Fotryx`,
    robots: {
      index: false,
      follow: false,
    },
  };
}

export default async function MicrositePage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  return <MicrositeExperience slug={slug} publicBasePath={`/${slug}`} />;
}
