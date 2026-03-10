import { SectionWrapper } from "@/components/ui/SectionWrapper";
import type { ApiAnnouncement, ApiListPreview } from "@/lib/api";

export function AnnouncementsSection({
  announcements,
  announcementsPreview,
}: Readonly<{
  announcements: ApiAnnouncement[];
  announcementsPreview: ApiListPreview<ApiAnnouncement>;
}>) {
  return (
    <SectionWrapper id="announcements" className="bg-[var(--background)]">
      <div className="max-w-4xl mx-auto text-center space-y-8">
        <h2 className="text-3xl md:text-5xl font-serif text-white/90 uppercase tracking-widest">
          Announcements
        </h2>
        {announcements.length === 0 ? (
          <p className="text-white/60">Important updates from the couple will appear here.</p>
        ) : (
          <div className="space-y-4 text-left">
            {announcements.map((announcement) => (
              <article key={announcement.id} className="border border-[var(--border)] rounded-lg p-4 bg-[var(--card)]">
                <h3 className="text-lg text-white">{announcement.title}</h3>
                <p className="text-gray-300 mt-2">{announcement.body}</p>
              </article>
            ))}
            {announcementsPreview.is_partial ? (
              <p className="text-xs uppercase tracking-[0.14em] text-white/45 text-center">
                Showing {announcementsPreview.returned} of {announcementsPreview.total} announcements.
              </p>
            ) : null}
          </div>
        )}
      </div>
    </SectionWrapper>
  );
}
