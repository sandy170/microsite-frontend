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

const EVENTS_BY_SLUG: Record<string, MicrositeEvent[]> = {};

export function getMicrositeEvents(slug: string): MicrositeEvent[] {
  return EVENTS_BY_SLUG[slug] || DEFAULT_EVENTS;
}
