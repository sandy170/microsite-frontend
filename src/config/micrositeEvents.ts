export type MicrositeEvent = {
  title: string;
  body: string;
  startsAtIso: string;
  dateLabel: string;
  timeLabel: string;
  venue: string;
  address: string;
  mapUrl: string;
};

const DEFAULT_EVENTS: MicrositeEvent[] = [];

const EVENTS_BY_SLUG: Record<string, MicrositeEvent[]> = {
  "sudharshan-weds-renusree": [
    {
      title: "Haldi Ceremony",
      body: "A joyful pre-wedding celebration with family blessings.",
      startsAtIso: "2026-04-10T11:00:00-05:00",
      dateLabel: "April 10, 2026",
      timeLabel: "11:00 AM onwards",
      venue: "YDS Chicago",
      address: "540 Martingale Rd, Schaumburg, IL 60193",
      mapUrl: "https://maps.google.com/?q=540+Martingale+Rd+Schaumburg",
    },
    {
      title: "Wedding Ceremony",
      body: "We welcome you to witness our wedding vows and celebration.",
      startsAtIso: "2026-04-11T09:30:00-05:00",
      dateLabel: "April 11, 2026",
      timeLabel: "9:30 AM onwards",
      venue: "Olive Palace Banquets",
      address: "828 E Rand Rd, Mt Prospect, IL 60056",
      mapUrl: "https://maps.google.com/?q=828+E+Rand+Rd+Mt+Prospect",
    },
  ],
};

export function getMicrositeEvents(slug: string): MicrositeEvent[] {
  return EVENTS_BY_SLUG[slug] || DEFAULT_EVENTS;
}
