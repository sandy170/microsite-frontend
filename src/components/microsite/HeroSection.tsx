'use client';

import { motion, useScroll, useTransform } from 'framer-motion';
import { ChevronDown } from 'lucide-react';
import { useRef, useState } from 'react';
import { Button } from '@/components/ui/Button';
import { resolveAssetUrl } from '@/lib/assetUrl';

type HeroSectionProps = {
    coupleNames: string;
    weddingDate: string;
    location: string;
    heroImageUrl?: string | null;
    heroVideoUrl?: string | null;
    showRsvp?: boolean;
};

export function HeroSection({
    coupleNames,
    weddingDate,
    location,
    heroImageUrl,
    heroVideoUrl,
    showRsvp = true,
}: HeroSectionProps) {
    const [nameA, nameB] = coupleNames.split("&").map((part) => part.trim());
    const [videoFailed, setVideoFailed] = useState(false);
    const [videoReady, setVideoReady] = useState(false);
    const containerRef = useRef<HTMLDivElement>(null);
    const normalizeAssetUrl = (value: string | null | undefined, fallback: string) => {
        if (!value) return fallback;
        if (value === '/images/hero.jpg' || value === '/videos/hero.mp4') {
            return value;
        }
        return resolveAssetUrl(value);
    };
    const imageSrc = normalizeAssetUrl(heroImageUrl, '/images/hero.jpg');
    const videoSrc = normalizeAssetUrl(heroVideoUrl, '/videos/hero.mp4');

    // Parallax Scroll Effect
    const { scrollY } = useScroll();
    const yBackground = useTransform(scrollY, [0, 1000], [0, 300]); // scrollY * 0.3 for Depth

    // Variants for staggered animations
    const fadeUpVariant = {
        hidden: { opacity: 0, y: 40 },
        visible: { opacity: 1, y: 0, transition: { duration: 1, ease: [0.16, 1, 0.3, 1] as const } }
    };

    const scaleUpVariant = {
        hidden: { opacity: 0, scale: 0.95 },
        visible: { opacity: 1, scale: 1, transition: { duration: 1, ease: [0.16, 1, 0.3, 1] as const } }
    };

    return (
        <section
            ref={containerRef}
            className="relative isolate flex min-h-screen w-full flex-col items-center justify-center overflow-hidden px-4 text-center text-white sm:px-6"
        >
            {/* Background Media */}
            <motion.div
                className="absolute inset-0 w-full h-full z-0"
                style={{ y: yBackground, scale: 1.06 }}
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ duration: 1.2, ease: "easeInOut" }}
            >
                {/* Subtle infinite zoom animation via CSS or Framer */}
                <motion.div
                    className="w-full h-full"
                    animate={{ scale: [1, 1.06] }}
                    transition={{ duration: 20, repeat: Infinity, repeatType: 'reverse', ease: 'linear' }}
                >
                    {/* Always show image base; video overlays when ready */}
                    <img
                        src={imageSrc}
                        alt={`${coupleNames} Hero`}
                        className="absolute inset-0 w-full h-full object-cover"
                    />

                    {!videoFailed && (
                        <video
                            src={videoSrc}
                            autoPlay
                            loop
                            muted
                            playsInline
                            preload="auto"
                            className={`absolute inset-0 w-full h-full object-cover transition-opacity duration-500 ${videoReady ? 'opacity-100' : 'opacity-0'}`}
                            onLoadStart={(e) => { (e.target as HTMLVideoElement).playbackRate = 0.8; }}
                            onCanPlay={() => setVideoReady(true)}
                            onError={() => {
                                setVideoFailed(true);
                                setVideoReady(false);
                            }}
                        />
                    )}
                </motion.div>
            </motion.div>

            {/* Dark Overlay Layer */}
            <div className="absolute inset-0 z-10 bg-[linear-gradient(180deg,rgba(0,0,0,0.64)_0%,rgba(0,0,0,0.46)_42%,rgba(0,0,0,0.74)_100%)]" />
            <div className="absolute inset-0 z-10 opacity-[0.08] mix-blend-soft-light bg-[radial-gradient(circle_at_center,white_0,transparent_55%)]" />
            <div
                className="absolute inset-0 z-10 pointer-events-none opacity-[0.08]"
                style={{
                    backgroundImage:
                        'url("data:image/svg+xml;utf8,<svg xmlns=\'http://www.w3.org/2000/svg\' width=\'160\' height=\'160\' viewBox=\'0 0 160 160\'><filter id=\'n\'><feTurbulence type=\'fractalNoise\' baseFrequency=\'0.9\' numOctaves=\'2\' stitchTiles=\'stitch\'/></filter><rect width=\'160\' height=\'160\' filter=\'url(%23n)\' opacity=\'0.35\'/></svg>")',
                }}
            />
            <div className="absolute inset-0 z-10 overflow-hidden pointer-events-none">
                {[...Array(10)].map((_, index) => (
                    <motion.span
                        key={index}
                        className="absolute h-1.5 w-1.5 rounded-full bg-[rgba(212,175,55,0.65)] blur-[1px]"
                        style={{ left: `${8 + index * 9}%`, top: `${20 + (index % 4) * 18}%` }}
                        animate={{ y: [0, -18, 0], opacity: [0.2, 0.65, 0.2] }}
                        transition={{ duration: 6 + index, repeat: Infinity, ease: "easeInOut" }}
                    />
                ))}
            </div>

            {/* Main Content */}
            <div className="z-20 my-auto flex w-full max-w-5xl flex-col items-center px-2 sm:px-6">

                {/* Couple Names - Animation 2 */}
                <motion.h1
                    className="font-serif text-[32px] font-normal uppercase tracking-[0.08em] sm:text-[42px] sm:tracking-[0.12em] md:text-[56px] lg:text-[72px] lg:tracking-[0.15em]"
                    variants={fadeUpVariant}
                    initial="hidden"
                    animate="visible"
                    transition={{ delay: 0.4 }}
                >
                    <span className="block">{nameA || coupleNames}</span>
                    {nameB ? <span className="my-2 block text-[24px] italic tracking-[0.08em] opacity-85 sm:my-3 sm:text-[34px] md:text-[40px] lg:text-[46px]">&</span> : null}
                    {nameB ? <span className="block">{nameB}</span> : null}
                </motion.h1>

                <div className="h-4 sm:h-6" /> {/* Spacing */}

                {/* Wedding Details - Animation 3 */}
                <motion.div
                    className="flex max-w-2xl flex-col items-center gap-2 font-sans text-sm text-gray-200 md:text-base"
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 1, delay: 0.7, ease: [0.16, 1, 0.3, 1] as const }}
                >
                    <p className="uppercase tracking-[0.18em] sm:tracking-[0.24em] md:tracking-[0.32em]">{weddingDate}</p>
                    <p className="max-w-xl tracking-[0.04em] sm:tracking-[0.08em]">{location}</p>
                    <p className="pt-3 text-[12px] tracking-[0.08em] text-white/75 normal-case sm:pt-4 sm:text-[13px] sm:tracking-[0.12em]">Join us as we celebrate our wedding</p>
                </motion.div>

                <div className="h-8 sm:h-12" />

                {/* CTA Buttons */}
                <motion.div
                    variants={scaleUpVariant}
                    initial="hidden"
                    animate="visible"
                    transition={{ delay: 1 }}
                    className="flex w-full max-w-sm flex-col items-center justify-center gap-3 sm:max-w-none sm:flex-row sm:flex-wrap"
                >
                    <Button
                        variant="outline"
                        className="w-full px-8 py-4 sm:w-auto sm:px-10"
                        onClick={() => {
                            document.getElementById('events')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                        }}
                    >
                        View Events
                    </Button>
                    {showRsvp ? (
                        <Button
                            variant="primary"
                            className="w-full px-8 py-4 sm:w-auto sm:px-10"
                            onClick={() => {
                                document.getElementById('rsvp')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                            }}
                        >
                            RSVP
                        </Button>
                    ) : null}
                </motion.div>

            </div>

            {/* Scroll Indicator */}
            <motion.div
                className="absolute bottom-6 z-20 flex flex-col items-center gap-2 opacity-80 sm:bottom-10"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ delay: 2, duration: 1 }}
            >
                <span className="text-xs tracking-[0.2em] font-sans uppercase">Scroll</span>
                <motion.div
                    animate={{ y: [0, 10, 0] }}
                    transition={{ repeat: Infinity, duration: 1.5, ease: "easeInOut" }}
                >
                    <ChevronDown size={20} strokeWidth={1.5} />
                </motion.div>
            </motion.div>

        </section>
    );
}
