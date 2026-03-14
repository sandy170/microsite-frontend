'use client';

import { AnimatePresence, motion } from "framer-motion";
import { useEffect, useMemo, useState } from "react";

import { SectionWrapper } from "@/components/ui/SectionWrapper";

type CountdownParts = {
  days: number;
  hours: number;
  minutes: number;
};

type CountdownPhase = "upcoming" | "today" | "after";

function getCountdown(targetIsoDate: string): CountdownParts {
  const now = Date.now();
  const target = new Date(targetIsoDate).getTime();
  const diff = Math.max(target - now, 0);

  const days = Math.floor(diff / (1000 * 60 * 60 * 24));
  const hours = Math.floor((diff / (1000 * 60 * 60)) % 24);
  const minutes = Math.floor((diff / (1000 * 60)) % 60);
  return { days, hours, minutes };
}

function getCountdownPhase(targetIsoDate: string): CountdownPhase {
  const target = new Date(targetIsoDate);
  if (Number.isNaN(target.getTime())) {
    return "upcoming";
  }

  const startOfToday = new Date();
  startOfToday.setHours(0, 0, 0, 0);

  const startOfWeddingDay = new Date(target);
  startOfWeddingDay.setHours(0, 0, 0, 0);

  const startOfNextDay = new Date(startOfWeddingDay);
  startOfNextDay.setDate(startOfNextDay.getDate() + 1);

  if (startOfToday.getTime() >= startOfNextDay.getTime()) {
    return "after";
  }
  if (startOfToday.getTime() >= startOfWeddingDay.getTime()) {
    return "today";
  }
  return "upcoming";
}

export function CountdownSection({ targetIsoDate }: Readonly<{ targetIsoDate: string | null }>) {
  const isValidDate = useMemo(
    () => Boolean(targetIsoDate && !Number.isNaN(new Date(targetIsoDate).getTime())),
    [targetIsoDate]
  );
  const phase = useMemo(
    () => (targetIsoDate && isValidDate ? getCountdownPhase(targetIsoDate) : "upcoming"),
    [isValidDate, targetIsoDate]
  );
  const [countdown, setCountdown] = useState<CountdownParts>(() =>
    targetIsoDate && isValidDate ? getCountdown(targetIsoDate) : { days: 0, hours: 0, minutes: 0 }
  );

  useEffect(() => {
    if (!targetIsoDate || !isValidDate) return;
    const timer = setInterval(() => {
      setCountdown(getCountdown(targetIsoDate));
    }, 60 * 1000);
    return () => clearInterval(timer);
  }, [isValidDate, targetIsoDate]);

  return (
    <SectionWrapper id="countdown" className="bg-[var(--surface)] py-10 min-h-0">
      <div className="max-w-4xl mx-auto text-center space-y-6">
        <p className="text-xs uppercase tracking-[0.2em] text-[var(--gold)]">
          {phase === "today"
            ? "Today is the day"
            : phase === "after"
              ? "Happily ever after starts here"
              : "Countdown to the Wedding"}
        </p>
        {isValidDate ? (
          <div className="grid grid-cols-3 gap-4 max-w-2xl mx-auto">
            {([
              { value: countdown.days, label: "Days" },
              { value: countdown.hours, label: "Hours" },
              { value: countdown.minutes, label: "Minutes" },
            ]).map((item) => (
              <div key={item.label} className="rounded-2xl border border-[rgba(212,175,55,0.3)] bg-[var(--card)] py-6 overflow-hidden">
                <AnimatePresence mode="popLayout">
                  <motion.p
                    key={`${item.label}-${item.value}`}
                    initial={{ rotateX: -90, opacity: 0, y: -8 }}
                    animate={{ rotateX: 0, opacity: 1, y: 0 }}
                    exit={{ rotateX: 90, opacity: 0, y: 8 }}
                    transition={{ duration: 0.45, ease: "easeOut" }}
                    className="text-5xl font-serif"
                  >
                    {item.value}
                  </motion.p>
                </AnimatePresence>
                <p className="text-xs uppercase tracking-[0.18em] text-white/60 mt-3">{item.label}</p>
              </div>
            ))}
          </div>
        ) : (
          <p className="text-white/60">Wedding date will be announced soon.</p>
        )}
      </div>
    </SectionWrapper>
  );
}
