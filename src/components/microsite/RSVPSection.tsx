'use client';

import { AnimatePresence, motion } from "framer-motion";
import { FormEvent, useRef, useState } from "react";

import { Button } from "@/components/ui/Button";
import { SectionWrapper } from "@/components/ui/SectionWrapper";
import { submitRsvp } from "@/lib/api";

const ORNAMENT = "\u2726";
const DIVIDER = `\u2014\u2014 ${ORNAMENT} \u2014\u2014`;

function formatEventLabel(title: string) {
  return title
    .trim()
    .toLowerCase()
    .split(/\s+/)
    .filter(Boolean)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");
}

function normalizePhoneNumber(value: string) {
  return value.replace(/\D/g, "");
}

function isValidUsPhoneNumber(value: string) {
  const digits = normalizePhoneNumber(value);
  return digits.length === 10 || (digits.length === 11 && digits.startsWith("1"));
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
  const [statusTone, setStatusTone] = useState<"error" | "success">("error");
  const [successModalMessage, setSuccessModalMessage] = useState<string | null>(null);
  const [invalidPhone, setInvalidPhone] = useState(false);
  const [invalidAttending, setInvalidAttending] = useState(false);
  const [invalidEventSelection, setInvalidEventSelection] = useState(false);
  const [invalidEventIds, setInvalidEventIds] = useState<number[]>([]);
  const [loading, setLoading] = useState(false);
  const firstFieldRef = useRef<HTMLInputElement | null>(null);
  const sectionRef = useRef<HTMLDivElement | null>(null);
  const currentStep = attending === null ? 1 : statusTone === "success" && status ? 3 : 2;
  const selectedHeadcount = selectedEvents.reduce((total, eventId) => {
    const counts = eventCounts[String(eventId)] || { adults: 0, kids: 0 };
    return total + counts.adults + counts.kids;
  }, 0);

  function scrollFormIntoView() {
    requestAnimationFrame(() => {
      firstFieldRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
    });
  }

  function scrollSectionIntoView() {
    requestAnimationFrame(() => {
      sectionRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
    });
  }

  function toggleEvent(eventId: number) {
    setInvalidEventSelection(false);
    setInvalidEventIds((current) => current.filter((id) => id !== eventId));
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
    setInvalidAttending(false);
    setInvalidPhone(false);
    setInvalidEventSelection(false);
    setInvalidEventIds([]);

    if (attending === null) {
      setInvalidAttending(true);
      setStatusTone("error");
      setStatus("Please choose Yes or No first.");
      return;
    }
    if (!isValidUsPhoneNumber(phoneNumber)) {
      setInvalidPhone(true);
      setStatusTone("error");
      setStatus("Please enter a valid phone number so we can connect your RSVP to the right guest record.");
      return;
    }
    if (selectedEvents.length === 0) {
      setInvalidEventSelection(true);
      setStatusTone("error");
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
        setInvalidEventIds(
          eventOptions
            .filter((eventItem) => selectedEvents.includes(eventItem.id))
            .filter((eventItem) => {
              const counts = eventCounts[String(eventItem.id)] || { adults: 0, kids: 0 };
              return counts.adults + counts.kids <= 0;
            })
            .map((eventItem) => eventItem.id)
        );
        setStatusTone("error");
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

      setStatusTone("success");
      const successText = attending
        ? (successMessage?.trim() || "Thank you for your RSVP. We look forward to celebrating together.")
        : "Thank you for letting us know. Your wishes mean a lot to us.";
      setStatus(successText);
      setSuccessModalMessage(successText);
      scrollSectionIntoView();
      setInvalidPhone(false);
      setInvalidAttending(false);
      setInvalidEventSelection(false);
      setInvalidEventIds([]);
      setFullName("");
      setPhoneNumber("");
      setEmail("");
      setNote("");
      setEventCounts(defaultEventCounts);
      setAttending(null);
      setSelectedEvents(defaultSelectedEventIds);
    } catch (err) {
      const message = err instanceof Error ? err.message : "RSVP submission failed";
      setStatusTone("error");
      if (message.includes("500")) {
        setStatus("We could not submit your RSVP right now because the server is not fully ready yet. Please try again shortly.");
      } else {
        setStatus(message || "We could not submit your RSVP right now. Please try again.");
      }
    } finally {
      setLoading(false);
    }
  }

  return (
    <SectionWrapper id="rsvp" className="bg-[var(--background)]">
      <div ref={sectionRef} className="max-w-3xl mx-auto space-y-8">
        <h2 className="text-3xl md:text-5xl text-center font-serif text-white/90 uppercase tracking-[0.24em] font-light">
          RSVP
        </h2>
        <form
          onSubmit={handleSubmit}
          className="mx-auto max-w-[560px] space-y-5 rounded-2xl border border-[var(--border)] bg-[var(--card)] p-5 text-center sm:p-8 md:p-10"
        >
          <p className="text-2xl text-[var(--gold)]">{ORNAMENT}</p>
          <p className="text-white/80">We would be honored by your presence</p>
          <p className="text-white text-lg">Will you celebrate with us?</p>
          <div className="text-[var(--gold)]/80 text-sm tracking-[0.2em]">{DIVIDER}</div>
          <p className="mx-auto max-w-md text-sm leading-6 text-white/58">
            Choose your response first, then complete the short details below. If you are attending, please add your headcount for each selected event.
          </p>
          <div className="grid grid-cols-3 gap-2 text-left">
            {[
              { step: 1, label: "Response" },
              { step: 2, label: "Details" },
              { step: 3, label: "Confirm" },
            ].map((item) => (
              <div
                key={item.step}
                className={`rounded-lg border px-3 py-2 ${
                  currentStep >= item.step
                    ? "border-[rgba(212,175,55,0.45)] bg-[rgba(212,175,55,0.1)]"
                    : "border-white/10 bg-[var(--surface)]"
                }`}
              >
                <p className="text-[10px] uppercase tracking-[0.14em] text-white/45">Step {item.step}</p>
                <p className="mt-1 text-xs text-white/80">{item.label}</p>
              </div>
            ))}
          </div>

          <div className="flex flex-wrap gap-3 justify-center">
            <Button
              type="button"
              variant="outline"
              className={`px-8 py-3 rounded-full border transition-all ${
                attending === true
                  ? "border-[var(--gold)] bg-[rgba(212,175,55,0.22)] text-[var(--gold)] shadow-[0_0_24px_rgba(212,175,55,0.35)] scale-[1.05] ring-2 ring-[rgba(212,175,55,0.35)]"
                  : attending === false
                    ? "border-white/10 bg-white/[0.02] text-white/35 opacity-60 saturate-50"
                  : invalidAttending
                    ? "border-red-400 text-red-300 hover:bg-red-500/10"
                    : "border-[var(--gold)] hover:bg-[rgba(212,175,55,0.08)] hover:shadow-[0_0_18px_rgba(212,175,55,0.25)] hover:scale-[1.04]"
              }`}
              onClick={() => {
                setAttending(true);
                setInvalidAttending(false);
                scrollFormIntoView();
              }}
            >
              YES, WITH JOY
            </Button>
            <Button
              type="button"
              variant="outline"
              className={`px-8 py-3 rounded-full border transition-all ${
                attending === false
                  ? "border-[var(--gold)] bg-[rgba(212,175,55,0.22)] text-[var(--gold)] shadow-[0_0_24px_rgba(212,175,55,0.35)] scale-[1.05] ring-2 ring-[rgba(212,175,55,0.35)]"
                  : attending === true
                    ? "border-white/10 bg-white/[0.02] text-white/35 opacity-60 saturate-50"
                  : invalidAttending
                    ? "border-red-400 text-red-300 hover:bg-red-500/10"
                    : "border-[var(--gold)] hover:bg-[rgba(212,175,55,0.08)] hover:shadow-[0_0_18px_rgba(212,175,55,0.25)] hover:scale-[1.04]"
              }`}
              onClick={() => {
                setAttending(false);
                setInvalidAttending(false);
                scrollFormIntoView();
              }}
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
                    We&apos;re sorry you can&apos;t make it. You can still leave a note so the couple knows you were thinking of them.
                  </p>
                ) : null}

                <input
                  ref={firstFieldRef}
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  className="w-full rounded-md bg-[var(--surface)] border border-white/20 px-3 py-2 text-white"
                  placeholder="Full name"
                  required
                />
                <input
                  value={phoneNumber}
                  onChange={(e) => {
                    setPhoneNumber(e.target.value);
                    setInvalidPhone(false);
                  }}
                  inputMode="tel"
                  className={`w-full rounded-md bg-[var(--surface)] border px-3 py-2 text-white ${
                    invalidPhone ? "border-red-400 ring-1 ring-red-400/70" : "border-white/20"
                  }`}
                  placeholder="Phone number"
                  pattern="[0-9()\\-\\s+]{10,}"
                  required
                />
                <p className="text-xs leading-5 text-white/52">
                  Use the phone number the couple or photographer is most likely to recognize for your invitation.
                </p>
                <input
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  type="email"
                  className="w-full rounded-md bg-[var(--surface)] border border-white/20 px-3 py-2 text-white"
                  placeholder="Email (optional)"
                />

                {attending === true ? (
                  <fieldset className={`space-y-2 rounded-lg ${invalidEventSelection ? "border border-red-400/70 p-3" : ""}`}>
                    <legend className="text-sm text-white/80">Events selection</legend>
                    <p className="text-xs leading-5 text-white/52">
                      Select every event you plan to attend, then add the adult and kids count for each one.
                    </p>
                    <p className="rounded-md border border-white/10 bg-[var(--surface)] px-3 py-2 text-xs text-white/62">
                      {selectedEvents.length} event{selectedEvents.length === 1 ? "" : "s"} selected, {selectedHeadcount} guest{selectedHeadcount === 1 ? "" : "s"} counted.
                    </p>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {eventOptions.map((eventItem) => (
                        <div
                          key={eventItem.id}
                          className={`rounded-md border bg-[var(--surface)] px-3 py-2 text-sm space-y-3 ${
                            invalidEventIds.includes(eventItem.id) ? "border-red-400 ring-1 ring-red-400/70" : "border-white/15"
                          }`}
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
                ) : null}

                <textarea
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  className="w-full rounded-md bg-[var(--surface)] border border-white/20 px-3 py-2 text-white min-h-24"
                  placeholder={attending ? "Any message for the couple" : "Message for the couple"}
                />

                <Button type="submit" disabled={loading} className="w-full justify-center">
                  {loading ? "Sending..." : attending ? "Submit RSVP" : "Send Response"}
                </Button>
              </motion.div>
            ) : null}
          </AnimatePresence>

          {status ? (
            <div
              className={`rounded-xl border px-4 py-3 text-left text-sm leading-6 ${
                statusTone === "error"
                  ? "border-rose-400/25 bg-rose-500/10 text-rose-100"
                  : "border-emerald-400/25 bg-emerald-500/10 text-emerald-100"
              }`}
            >
              {status}
            </div>
          ) : null}
        </form>
      </div>
      <AnimatePresence>
        {successModalMessage ? (
          <motion.div
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 px-4 py-6 sm:px-6"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2, ease: "easeOut" }}
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.96, y: 8 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 8 }}
              transition={{ duration: 0.25, ease: "easeOut" }}
              className="max-h-[calc(100vh-3rem)] w-full max-w-md overflow-y-auto rounded-2xl border border-[rgba(212,175,55,0.35)] bg-[var(--card)] p-5 text-center shadow-[0_20px_80px_rgba(0,0,0,0.45)] sm:p-6"
            >
              <p className="text-xs uppercase tracking-[0.2em] text-[var(--gold)]">RSVP Submitted</p>
              <p className="mt-4 text-sm leading-6 text-white/88 sm:text-base sm:leading-7">{successModalMessage}</p>
              <div className="mt-6 flex justify-center">
                <Button
                  type="button"
                  className="w-full justify-center sm:w-auto"
                  onClick={() => {
                    setSuccessModalMessage(null);
                    setStatus(null);
                  }}
                >
                  Close
                </Button>
              </div>
            </motion.div>
          </motion.div>
        ) : null}
      </AnimatePresence>
    </SectionWrapper>
  );
}
