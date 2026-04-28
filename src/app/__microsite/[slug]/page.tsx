import { MicrositeExperience } from "@/components/microsite/MicrositeExperience";

export default async function CustomDomainMicrositePage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  return <MicrositeExperience slug={slug} publicBasePath="" />;
}
