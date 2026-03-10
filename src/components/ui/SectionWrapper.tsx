'use client';

import { motion } from 'framer-motion';

export function SectionWrapper({
    children,
    className = "",
    id
}: Readonly<{
    children: React.ReactNode;
    className?: string;
    id?: string;
}>) {
    return (
        <motion.section
            id={id}
            initial={{ opacity: 0, y: 30 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, margin: "-100px" }}
            transition={{ duration: 0.8, ease: [0.16, 1, 0.3, 1] as const }}
            className={`py-[60px] md:py-[80px] xl:py-[120px] px-6 md:px-12 xl:px-24 border-t border-[var(--border)] flex flex-col justify-center ${className}`}
        >
            {children}
        </motion.section>
    );
}
