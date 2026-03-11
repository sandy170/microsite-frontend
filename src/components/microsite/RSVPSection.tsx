'use client';

import { AnimatePresence, motion } from "framer-motion";
import { FormEvent, useState } from "react";

import { Button } from "@/components/ui/Button";
import { SectionWrapper } from "@/components/ui/SectionWrapper";
import { submitRsvp } from "@/lib/api";

function formatEventLabel(title: string) {
  const normalized = title.trim().toLowerCase();
  if (!normalized) return "";
  return normalized.charAt(0).toUpperCase() + normalized.slice(1);
}

export function RSVPSection({
  micrositeId,
  events,
  successMessage,
  accessCode,
}: Readonly<{
  micrositeId: number;
  events: Array<{ id: number; title: string }>;
  successMessage?: string;
  accessCode?: string;
}>) {
  const eventOptions = events.length > 0 ? events : [{ id: 0, title: "Wedding" }];
  const defaultSelectedEventIds = eventOptions.map((eventItem) => eventItem.id);
  const defaultEventCounts = Object.fromEntries(
    eventOptions.map((eventItem) => [String(eventItem.id), { adults: 0, kids: 0 }])
  );
  const [fullName, setFullName] = useState("");
  const [phoneNumber, setPhoneNumber] = useState("");
  const [email, setEmail] = useState("");
  const [selectedEvents, setSelectedEvents] = useState<number[]>(defaultSelectedEventIds);
  const [attending, setAttending] = useState<boolean | null>(null);
  const [eventCounts, setEventCounts] =
    useState<Record<string, { adults: number; kids: number }>>(defaultEventCounts);
  const [note, setNote] = useState("");
  const [status, setStatus] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  function toggleEvent(eventId: number) {
    setSelectedEvents((current) =>
      current.includes(eventId)
        ? current.filter((item) => item !== eventId)
        : [...current, eventId]
    );
    setEventCounts((current) => {
      const key = String(eventId);
      if (current[key]) return current;
      const seed = current[String(selectedEvents[0])] || { adults: 0, kids: 0 };
      return { ...current, [key]: seed };
    });
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (attending === null) {
      setStatus("Please choose Yes or No first.");
      return;
    }
    if (selectedEvents.length === 0) {
      setStatus("Please select at least one event.");
      return;
    }
    if (attending) {
      const incompleteEvents = eventOptions
        .filter((eventItem) => selectedEvents.includes(eventItem.id))
        .filter((eventItem) => {
          const counts = eventCounts[String(eventItem.id)] || { adults: 0, kids: 0 };
          return counts.adults + counts.kids <= 0;
        })
        .map((eventItem) => formatEventLabel(eventItem.title));

      if (incompleteEvents.length > 0) {
        const eventList = incompleteEvents.join(", ");
        setStatus(`Add at least 1 guest for: ${eventList}.`);
        return;
      }
    }
    setLoading(true);
    setStatus(null);
    try {
      await submitRsvp({
        microsite_id: micrositeId,
        full_name: fullName.trim(),
        email: email.trim() || undefined,
        phone: phoneNumber.trim() || undefined,
        attending,
        message: note.trim() || undefined,
        access_code: accessCode,
        events: eventOptions.map((eventItem) => {
          const key = String(eventItem.id);
          const counts = eventCounts[key] || { adults: 1, kids: 0 };
          const selected = selectedEvents.includes(eventItem.id);
          return {
            event_id: eventItem.id,
            selected,
            adults: attending && selected ? counts.adults : 0,
            kids: attending && selected ? counts.kids : 0,
          };
        }),
      });

      setStatus(
        attending
          ? (successMessage?.trim() || "Thank you for your RSVP. We look forward to celebrating together.")
          : "Thank you for letting us know. Your wishes mean a lot to us."
      );
      setFullName("");
      setPhoneNumber("");
      setEmail("");
      setNote("");
      setEventCounts(defaultEventCounts);
      setAttending(null);
      setSelectedEvents(defaultSelectedEventIds);
    } catch (err) {
      const message = err instanceof Error ? err.message : "RSVP submission failed";
      if (message.includes("500")) {
        setStatus("RSVP submission failed on server. Please run backend migration: alembic upgrade head");
      } else {
        setStatus(message);
      }
    } finally {
      setLoading(false);
    }
  }

  return (
    <SectionWrapper id="rsvp" className="bg-[var(--background)]">
      <div className="max-w-3xl mx-auto space-y-8">
        <h2 className="text-3xl md:text-5xl text-center font-serif text-white/90 uppercase tracking-[0.24em] font-light">
          RSVP
        </h2>
        <form
          onSubmit={handleSubmit}
          className="max-w-[560px] mx-auto space-y-5 border border-[var(--border)] rounded-2xl p-10 bg-[var(--card)] text-center"
        >
          <p className="text-2xl text-[var(--gold)]">✦</p>
          <p className="text-white/80">We would be honored by your presence</p>
          <p className="text-white text-lg">Will you celebrate with us?</p>
          <div className="text-[var(--gold)]/80 text-sm tracking-[0.2em]">—— ✦ ——</div>

          <div className="flex flex-wrap gap-3 justify-center">
            <Button
              type="button"
              variant="outline"
              className={`px-8 py-3 rounded-full border border-[var(--gold)] transition-all ${
                attending === true
                  ? "bg-[rgba(212,175,55,0.12)] shadow-[0_0_18px_rgba(212,175,55,0.25)] scale-[1.04]"
                  : "hover:bg-[rgba(212,175,55,0.08)] hover:shadow-[0_0_18px_rgba(212,175,55,0.25)] hover:scale-[1.04]"
              }`}
              onClick={() => setAttending(true)}
            >
              YES, WITH JOY
            </Button>
            <Button
              type="button"
              variant="outline"
              className={`px-8 py-3 rounded-full border border-[var(--gold)] transition-all ${
                attending === false
                  ? "bg-[rgba(212,175,55,0.12)] shadow-[0_0_18px_rgba(212,175,55,0.25)] scale-[1.04]"
                  : "hover:bg-[rgba(212,175,55,0.08)] hover:shadow-[0_0_18px_rgba(212,175,55,0.25)] hover:scale-[1.04]"
              }`}
              onClick={() => setAttending(false)}
            >
              REGRETFULLY NO
            </Button>
          </div>

          <AnimatePresence mode="wait">
            {attending !== null ? (
              <motion.div
                key={attending ? "yes-flow" : "no-flow"}
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: 10 }}
                transition={{ duration: 0.4 }}
                className="space-y-4 text-left"
              >
                {attending === false ? (
                  <p className="rounded-md border border-[rgba(212,175,55,0.3)] bg-[rgba(212,175,55,0.08)] p-3 text-sm text-white/85">
                    We&apos;re sorry you can&apos;t make it.
                  </p>
                ) : null}

                <input
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  className="w-full rounded-md bg-[var(--surface)] border border-white/20 px-3 py-2 text-white"
                  placeholder="Full name"
                  required
                />
                <input
                  value={phoneNumber}
                  onChange={(e) => setPhoneNumber(e.target.value)}
                  className="w-full rounded-md bg-[var(--surface)] border border-white/20 px-3 py-2 text-white"
                  placeholder="Phone number"
                  required
                />
                <input
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  type="email"
                  className="w-full rounded-md bg-[var(--surface)] border border-white/20 px-3 py-2 text-white"
                  placeholder="Email (optional)"
                />

                {attending === true ? (
                  <>
                    <fieldset className="space-y-2">
                      <legend className="text-sm text-white/80">Events selection</legend>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        {eventOptions.map((eventItem) => (
                          <div
                            key={eventItem.id}
                            className="rounded-md border border-white/15 bg-[var(--surface)] px-3 py-2 text-sm space-y-3"
                          >
                            <label className="flex items-center gap-2">
                              <input
                                type="checkbox"
                                checked={selectedEvents.includes(eventItem.id)}
                                onChange={() => toggleEvent(eventItem.id)}
                              />
                              <span>{formatEventLabel(eventItem.title)}</span>
                            </label>
                            {selectedEvents.includes(eventItem.id) ? (
                              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                                <label className="text-sm text-white/80 block">
                                  <span className="block mb-1">Adults</span>
                                  <input
                                    type="number"
                                    min={0}
                                    max={10}
                                    value={eventCounts[String(eventItem.id)]?.adults ?? 0}
                                    onChange={(e) =>
                                      setEventCounts((current) => ({
                                        ...current,
                                        [String(eventItem.id)]: {
                                          adults: Number(e.target.value || 0),
                                          kids: current[String(eventItem.id)]?.kids ?? 0,
                                        },
                                      }))
                                    }
                                    className="w-full rounded-md bg-[var(--surface)] border border-white/20 px-3 py-2 text-white"
                                    required
                                  />
                                </label>
                                <label className="text-sm text-white/80 block">
                                  <span className="block mb-1">Kids</span>
                                  <input
                                    type="number"
                                    min={0}
                                    max={10}
                                    value={eventCounts[String(eventItem.id)]?.kids ?? 0}
                                    onChange={(e) =>
                                      setEventCounts((current) => ({
                                        ...current,
                                        [String(eventItem.id)]: {
                                          adults: current[String(eventItem.id)]?.adults ?? 0,
                                          kids: Number(e.target.value || 0),
                                        },
                                      }))
                                    }
                                    className="w-full rounded-md bg-[var(--surface)] border border-white/20 px-3 py-2 text-white"
                                    required
                                  />
                                </label>
                              </div>
                            ) : null}
                          </div>
                        ))}
                      </div>
                    </fieldset>
                  </>
                ) : null}

                <textarea
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  className="w-full rounded-md bg-[var(--surface)] border border-white/20 px-3 py-2 text-white min-h-24"
                  placeholder={attending ? "Any message for the couple" : "Message for the couple"}
                />

                <Button type="submit" disabled={loading} className="w-full justify-center">
                  {loading ? "Sending..." : attending ? "Submit RSVP" : "Send Wishes"}
                </Button>
              </motion.div>
            ) : null}
          </AnimatePresence>

          {status ? <p className="text-sm text-white/70">{status}</p> : null}
        </form>
      </div>
    </SectionWrapper>
  );
}
