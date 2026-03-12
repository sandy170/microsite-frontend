'use client';

import { motion } from "framer-motion";
import { CalendarDays, MapPin } from "lucide-react";

import { Button } from "@/components/ui/Button";
import { SectionWrapper } from "@/components/ui/SectionWrapper";
import { getLocalUploadFallbackUrl, resolveAssetUrl } from "@/lib/assetUrl";

export type EventCard = {
  title: string;
  eventType?: string;
  body: string;
  startsAtIso?: string | null;
  dateLabel?: string;
  timeLabel?: string;
  venue?: string;
  address?: string;
  dressCode?: string;
  mapUrl?: string;
  coverImageUrl?: string | null;
};

function toGoogleDate(iso: string): string {
  return new Date(iso).toISOString().replace(/[-:]/g, "").replace(/\.\d{3}Z$/, "Z");
}

function makeGoogleCalendarLink(event: EventCard, location: string): string | null {
  if (!event.startsAtIso) return null;
  const start = toGoogleDate(event.startsAtIso);
  const end = toGoogleDate(new Date(new Date(event.startsAtIso).getTime() + 60 * 60 * 1000).toISOString());
  const params = new URLSearchParams({
    action: "TEMPLATE",
    text: event.title,
    dates: `${start}/${end}`,
    details: event.body,
    location: event.address || event.venue || location,
  });
  return `https://calendar.google.com/calendar/render?${params.toString()}`;
}

function downloadIcs(event: EventCard, location: string): void {
  if (!event.startsAtIso) return;
  const start = toGoogleDate(event.startsAtIso);
  const end = toGoogleDate(new Date(new Date(event.startsAtIso).getTime() + 60 * 60 * 1000).toISOString());
  const content = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Fotryx//Wedding Event//EN",
    "BEGIN:VEVENT",
    `UID:${crypto.randomUUID()}@fotryx`,
    `DTSTAMP:${toGoogleDate(new Date().toISOString())}`,
    `DTSTART:${start}`,
    `DTEND:${end}`,
    `SUMMARY:${event.title}`,
    `DESCRIPTION:${event.body.replace(/\n/g, "\\n")}`,
    `LOCATION:${event.address || event.venue || location}`,
    "END:VEVENT",
    "END:VCALENDAR",
  ].join("\n");

  const blob = new Blob([content], { type: "text/calendar;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `${event.title.toLowerCase().replace(/\s+/g, "-")}.ics`;
  link.click();
  URL.revokeObjectURL(url);
}

function formatCountdown(iso?: string | null): string | null {
  if (!iso) return null;
  const target = new Date(iso);
  if (Number.isNaN(target.getTime())) return null;
  const diffMs = target.getTime() - Date.now();
  if (diffMs <= 0) return null;
  const days = Math.ceil(diffMs / (1000 * 60 * 60 * 24));
  return `Starts in ${days} day${days === 1 ? "" : "s"}`;
}

export function EventsSection({
  events,
  location,
  onImagePreview,
}: Readonly<{
  events: EventCard[];
  location: string;
  onImagePreview?: (src: string, alt: string) => void;
}>) {
  const eventRows = events.length > 0 ? events : [];

  function eventIllustration(title: string): string {
    const lowered = title.toLowerCase();
    if (lowered.includes("haldi")) return "/events/haldi.png";
    if (lowered.includes("mehendi")) return "/events/mehendi.svg";
    if (lowered.includes("pellikoduku") || lowered.includes("pellikuthuru")) return "/events/pellikuthuru.svg";
    return "/events/wedding.png";
  }

  function eventBadge(eventType?: string, title?: string): string {
    if (eventType === "wedding") return "Wedding Event";
    if (eventType === "reception") return "Reception Event";
    if (eventType === "other" || !eventType) return title?.toLowerCase().includes("wedding") ? "Wedding Event" : "Pre-Wedding Event";
    return "Pre-Wedding Event";
  }

  function formatEventDate(iso?: string | null): { dateLabel: string; timeLabel: string } {
    if (!iso) return { dateLabel: "Date to be announced", timeLabel: "Time to be announced" };
    const date = new Date(iso);
    if (Number.isNaN(date.getTime())) return { dateLabel: "Date to be announced", timeLabel: "Time to be announced" };
    const dateLabel = new Intl.DateTimeFormat("en-US", {
      month: "long",
      day: "numeric",
      year: "numeric",
    }).format(date);
    const timeLabel = `${new Intl.DateTimeFormat("en-US", {
      hour: "numeric",
      minute: "2-digit",
    }).format(date)} onwards`;
    return { dateLabel, timeLabel };
  }

  return (
    <SectionWrapper id="events" className="bg-[var(--surface)]">
      <div className="mx-auto max-w-6xl space-y-8">
        <h2 className="text-center text-3xl font-serif uppercase tracking-widest text-white/90 md:text-5xl">
          The Events
        </h2>

        {eventRows.length > 0 ? (
          <div className="space-y-0">
            {eventRows.map((item, idx) => {
              const mapOpenUrl =
                item.mapUrl ||
                `https://maps.google.com/?q=${encodeURIComponent(item.address || item.venue || location)}`;
              const gcalUrl = makeGoogleCalendarLink(item, location);
              const display = formatEventDate(item.startsAtIso);
              const badge = eventBadge(item.eventType, item.title);
              const visual = item.coverImageUrl
                ? (resolveAssetUrl(item.coverImageUrl) || getLocalUploadFallbackUrl(item.coverImageUrl) || item.coverImageUrl)
                : eventIllustration(item.title || "wedding");
              const countdown = formatCountdown(item.startsAtIso);

              return (
                <div key={`${item.title}-${idx}`}>
                  <motion.div
                    initial={{ opacity: 0, y: 30 }}
                    whileInView={{ opacity: 1, y: 0 }}
                    viewport={{ once: true }}
                    transition={{ duration: 0.8, delay: idx * 0.08 }}
                    whileHover={{ scale: 1.02 }}
                    className="mx-auto w-full max-w-[900px] rounded-[28px] border border-[rgba(255,255,255,0.1)] bg-[rgba(255,255,255,0.04)] p-4 transition-transform sm:p-6 md:p-9"
                  >
                    <div className="flex flex-col items-start gap-6 md:flex-row md:gap-10">
                      <div className="mx-auto shrink-0 rounded-2xl bg-[rgba(255,255,255,0.03)] p-3 md:mx-0">
                        <img
                          src={visual}
                          alt={`${item.title || "Wedding"} illustration`}
                          onClick={() => onImagePreview?.(visual, `${item.title || "Wedding"} illustration`)}
                          onError={(event) => {
                            const fallback = eventIllustration(item.title || "wedding");
                            if (event.currentTarget.src !== fallback) {
                              event.currentTarget.src = fallback;
                            }
                          }}
                          className="h-[110px] w-[110px] rounded-2xl object-cover transition-transform duration-300 hover:scale-[1.05] md:h-[180px] md:w-[180px]"
                        />
                      </div>

                      <div className="w-full text-center md:text-left">
                        <p className="mb-3 text-[10px] uppercase tracking-[0.18em] text-white/70 sm:text-[11px] sm:tracking-[0.28em]">- {badge} -</p>
                        <h3 className="mb-2 text-2xl font-serif uppercase tracking-[0.04em] text-[#C9A24C] sm:text-3xl md:text-5xl">
                          {item.title || "Wedding"}
                        </h3>
                        {countdown ? (
                          <p className="mb-4 text-sm uppercase tracking-[0.14em] text-[rgba(212,175,55,0.82)]">
                            {countdown}
                          </p>
                        ) : null}
                        <p className="mb-2 text-xl text-white/92 sm:text-2xl">{item.dateLabel || display.dateLabel}</p>
                        <p className="mb-2 text-lg text-white/78 sm:text-xl">{item.timeLabel || display.timeLabel}</p>
                        <p className="mb-1 text-base text-white/82 sm:text-lg">{item.venue || location}</p>
                        {item.address ? (
                          <p className="mb-5 text-base text-white/58">{item.address}</p>
                        ) : (
                          <div className="mb-5" />
                        )}
                        {item.dressCode ? (
                          <p className="mb-5 text-sm uppercase tracking-[0.14em] text-[rgba(212,175,55,0.85)]">
                            Dress Code: {item.dressCode}
                          </p>
                        ) : null}
                        <p className="mb-6 max-w-2xl text-base leading-7 text-white/72">{item.body}</p>

                        <div className="flex flex-col items-stretch gap-4 sm:flex-row sm:flex-wrap sm:items-center sm:justify-center md:justify-start">
                          <a
                            href={mapOpenUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="flex items-center justify-center gap-2 text-[#C9A24C] transition-colors hover:text-[#f0d67a] md:justify-start"
                          >
                            <MapPin size={16} />
                            <span>View Map</span>
                          </a>
                          {gcalUrl ? (
                            <a
                              href={gcalUrl}
                              target="_blank"
                              rel="noreferrer"
                              className="flex items-center justify-center gap-2 text-white/85 transition-colors hover:text-[#C9A24C] md:justify-start"
                            >
                              <CalendarDays size={16} />
                              <span>Add to Calendar</span>
                            </a>
                          ) : null}
                          <Button
                            variant="primary"
                            className="bg-[linear-gradient(135deg,#d4af37,#f0d67a)] text-black shadow-[0_0_0_1px_rgba(212,175,55,0.45),0_8px_20px_rgba(212,175,55,0.2)] hover:translate-y-[-2px] hover:shadow-[0_10px_25px_rgba(212,175,55,0.35)]"
                            onClick={() => downloadIcs(item, location)}
                          >
                            Add ICS
                          </Button>
                        </div>
                      </div>
                    </div>
                  </motion.div>
                  {idx < eventRows.length - 1 ? (
                    <div className="mx-auto my-[70px] h-px w-[70%] bg-[rgba(255,255,255,0.08)]" />
                  ) : null}
                </div>
              );
            })}
          </div>
        ) : (
          <p className="text-center text-gray-400">Details of the celebration will be posted here soon.</p>
        )}
      </div>
    </SectionWrapper>
  );
}
