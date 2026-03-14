import type { Metadata } from "next";
import { MicrositeExperience } from "@/components/microsite/MicrositeExperience";

export async function generateMetadata(): Promise<Metadata> {
  return {
    title: "Sudharshan Renu Sree - Fotryx",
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
