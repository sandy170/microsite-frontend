'use client';

import { motion } from "framer-motion";

import { SectionWrapper } from "@/components/ui/SectionWrapper";

export function CoupleQuoteSection({
  tagline = "Two hearts, one celebration.",
  quote = "Two souls with but a single thought, two hearts that beat as one.",
}: Readonly<{
  tagline?: string;
  quote?: string;
}>) {
  return (
    <SectionWrapper
      id="quote"
      className="bg-[radial-gradient(circle_at_top,rgba(212,175,55,0.14),transparent_58%),linear-gradient(180deg,#111111_0%,#0A0A0A_100%)] min-h-0 py-16"
    >
      <motion.blockquote
        className="max-w-4xl mx-auto text-center"
        initial={{ opacity: 0 }}
        whileInView={{ opacity: 1 }}
        viewport={{ once: true }}
        transition={{ duration: 0.8 }}
      >
        <p className="text-xs md:text-sm uppercase tracking-[0.2em] text-[var(--gold)]/85 mb-4">
          {tagline}
        </p>
        <p className="text-[28px] md:text-[42px] leading-relaxed text-white/90 font-serif italic">
          &quot;{quote}&quot;
        </p>
      </motion.blockquote>
    </SectionWrapper>
  );
}
