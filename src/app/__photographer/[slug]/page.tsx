import { notFound } from "next/navigation";

import { PhotographerWebsiteExperience } from "@/components/photographer/PhotographerWebsiteExperience";
import { ApiError, getPhotographerBySlug, getPhotographerWebsite } from "@/lib/api";

export default async function CustomDomainPhotographerPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;

  let photographer;
  let website;

  try {
    [photographer, website] = await Promise.all([
      getPhotographerBySlug(slug),
      getPhotographerWebsite(slug),
    ]);
  } catch (err) {
    if (err instanceof ApiError && (err.status === 403 || err.status === 404)) {
      notFound();
    }
    throw err;
  }

  return <PhotographerWebsiteExperience photographer={photographer} website={website} />;
}
