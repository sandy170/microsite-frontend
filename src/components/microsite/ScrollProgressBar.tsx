'use client';

import { motion, useScroll, useSpring } from "framer-motion";

export function ScrollProgressBar() {
  const { scrollYProgress } = useScroll();
  const width = useSpring(scrollYProgress, { stiffness: 120, damping: 30, mass: 0.3 });

  return (
    <div className="fixed top-0 left-0 right-0 h-1 z-50 bg-white/10">
      <motion.div
        className="h-full bg-gradient-to-r from-[rgba(212,175,55,0.5)] via-[var(--gold)] to-[rgba(212,175,55,0.5)] origin-left"
        style={{ scaleX: width }}
      />
    </div>
  );
}
