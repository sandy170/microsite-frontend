'use client';

import { motion } from "framer-motion";

import { SectionWrapper } from "@/components/ui/SectionWrapper";

type TimelineItem = {
  year: string;
  text: string;
};

const DEFAULT_ITEMS: TimelineItem[] = [
  { year: "2018", text: "We met and began our journey." },
  { year: "2021", text: "A heartfelt proposal changed everything." },
  { year: "2026", text: "We celebrate our wedding with you." },
];

export function StoryTimelineSection({
  items = DEFAULT_ITEMS,
}: Readonly<{
  items?: TimelineItem[];
}>) {
  return (
    <SectionWrapper id="timeline" className="bg-[var(--background)]">
      <div className="max-w-3xl mx-auto space-y-8">
        <h2 className="text-3xl md:text-5xl text-center font-serif text-white/90 uppercase tracking-widest">
          Story Timeline
        </h2>
        <div className="relative pl-8 space-y-8">
          <motion.span
            className="absolute left-0 top-0 h-full w-px origin-top bg-[rgba(212,175,55,0.55)]"
            initial={{ scaleY: 0 }}
            whileInView={{ scaleY: 1 }}
            viewport={{ once: true, margin: "-10% 0px" }}
            transition={{ duration: 1 }}
          />
          {items.map((item, idx) => (
            <motion.div
              key={`${item.year}-${idx}`}
              initial={{ opacity: 0, y: 30 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ duration: 0.8, delay: idx * 0.1 }}
              className="relative"
            >
              <motion.span
                className="absolute -left-[38px] top-1 h-3 w-3 rounded-full bg-[var(--gold)] shadow-[0_0_16px_rgba(212,175,55,0.5)]"
                initial={{ scale: 0 }}
                whileInView={{ scale: 1 }}
                viewport={{ once: true }}
                transition={{ duration: 0.35, delay: idx * 0.1 }}
              />
              <p className="text-xs uppercase tracking-[0.2em] text-[rgba(212,175,55,0.8)]">{item.year}</p>
              <p className="text-white/85 mt-2">{item.text}</p>
            </motion.div>
          ))}
        </div>
      </div>
    </SectionWrapper>
  );
}
