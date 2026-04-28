'use client';

import { motion, useScroll, useTransform } from 'framer-motion';
import { ChevronDown, Instagram, ExternalLink } from 'lucide-react';
import { useRef, useState } from 'react';
import type { ApiPhotographer, ApiPhotographerWebsite, ApiPortfolioImage } from '@/lib/api';
import { resolveAssetUrl } from '@/lib/assetUrl';

// ---------------------------------------------------------------------------
// Hero
// ---------------------------------------------------------------------------

function PhotographerHero({
  name,
  tagline,
  heroImageUrl,
  heroVideoUrl,
}: {
  name: string;
  tagline: string | null;
  heroImageUrl: string | null;
  heroVideoUrl: string | null;
}) {
  const [videoFailed, setVideoFailed] = useState(false);
  const [videoReady, setVideoReady] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  const imageSrc = heroImageUrl ? resolveAssetUrl(heroImageUrl) : '/images/hero.jpg';
  const videoSrc = heroVideoUrl ? resolveAssetUrl(heroVideoUrl) : null;

  const { scrollY } = useScroll();
  const yBackground = useTransform(scrollY, [0, 1000], [0, 280]);

  const fadeUp = {
    hidden: { opacity: 0, y: 36 },
    visible: { opacity: 1, y: 0, transition: { duration: 1, ease: [0.16, 1, 0.3, 1] as const } },
  };

  return (
    <section
      ref={containerRef}
      className="relative isolate flex min-h-screen w-full flex-col items-center justify-center overflow-hidden px-4 text-center text-white sm:px-6"
    >
      {/* Background media */}
      <motion.div
        className="absolute inset-0 z-0"
        style={{ y: yBackground, scale: 1.06 }}
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 1.2, ease: 'easeInOut' }}
      >
        <motion.div
          className="h-full w-full"
          animate={{ scale: [1, 1.05] }}
          transition={{ duration: 22, repeat: Infinity, repeatType: 'reverse', ease: 'linear' }}
        >
          <img
            src={imageSrc}
            alt={name}
            className="absolute inset-0 h-full w-full object-cover"
          />
          {videoSrc && !videoFailed && (
            <video
              src={videoSrc}
              autoPlay
              loop
              muted
              playsInline
              preload="auto"
              className={`absolute inset-0 h-full w-full object-cover transition-opacity duration-500 ${videoReady ? 'opacity-100' : 'opacity-0'}`}
              onLoadStart={(e) => { (e.target as HTMLVideoElement).playbackRate = 0.75; }}
              onCanPlay={() => setVideoReady(true)}
              onError={() => { setVideoFailed(true); setVideoReady(false); }}
            />
          )}
        </motion.div>
      </motion.div>

      {/* Overlays */}
      <div className="absolute inset-0 z-10 bg-[linear-gradient(180deg,rgba(0,0,0,0.55)_0%,rgba(0,0,0,0.38)_42%,rgba(0,0,0,0.72)_100%)]" />
      <div className="absolute inset-0 z-10 opacity-[0.07] mix-blend-soft-light bg-[radial-gradient(circle_at_center,white_0,transparent_55%)]" />

      {/* Content */}
      <div className="relative z-20 flex w-full max-w-4xl flex-col items-center px-4">
        <motion.p
          className="text-xs uppercase tracking-[0.32em] text-white/55"
          variants={fadeUp}
          initial="hidden"
          animate="visible"
          transition={{ delay: 0.2 }}
        >
          Photography
        </motion.p>

        <motion.h1
          className="mt-5 font-serif text-5xl font-normal tracking-[0.06em] sm:text-6xl md:text-7xl lg:text-8xl"
          variants={fadeUp}
          initial="hidden"
          animate="visible"
          transition={{ delay: 0.45 }}
        >
          {name}
        </motion.h1>

        {tagline && (
          <motion.p
            className="mt-6 max-w-xl text-base leading-relaxed tracking-wide text-white/75 sm:text-lg"
            variants={fadeUp}
            initial="hidden"
            animate="visible"
            transition={{ delay: 0.7 }}
          >
            {tagline}
          </motion.p>
        )}

        <motion.div
          className="mt-10 h-px w-16 bg-[var(--color-gold)]"
          initial={{ scaleX: 0, opacity: 0 }}
          animate={{ scaleX: 1, opacity: 1 }}
          transition={{ delay: 0.9, duration: 0.8 }}
        />
      </div>

      {/* Scroll indicator */}
      <motion.div
        className="absolute bottom-8 z-20 flex flex-col items-center gap-2 text-white/60"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 1.6, duration: 1 }}
      >
        <span className="text-[10px] uppercase tracking-[0.28em]">Scroll</span>
        <motion.div
          animate={{ y: [0, 9, 0] }}
          transition={{ repeat: Infinity, duration: 1.5, ease: 'easeInOut' }}
        >
          <ChevronDown size={18} strokeWidth={1.5} />
        </motion.div>
      </motion.div>
    </section>
  );
}

// ---------------------------------------------------------------------------
// Bio
// ---------------------------------------------------------------------------

function PhotographerBio({ bio }: { bio: string }) {
  return (
    <section className="mx-auto w-full max-w-3xl px-6 py-24 sm:py-32">
      <motion.div
        initial={{ opacity: 0, y: 24 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, margin: '-80px' }}
        transition={{ duration: 0.9, ease: [0.16, 1, 0.3, 1] }}
      >
        <p className="text-xs uppercase tracking-[0.28em] text-[var(--color-gold)]">About</p>
        <p className="mt-6 text-lg leading-[1.9] text-white/80 sm:text-xl">
          {bio}
        </p>
      </motion.div>
    </section>
  );
}

// ---------------------------------------------------------------------------
// Portfolio
// ---------------------------------------------------------------------------

function PortfolioGrid({ images }: { images: ApiPortfolioImage[] }) {
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);

  if (images.length === 0) return null;

  const current = lightboxIndex !== null ? images[lightboxIndex] : null;

  return (
    <section className="w-full px-4 pb-24 sm:px-6 sm:pb-32">
      <motion.div
        className="mx-auto mb-12 max-w-5xl text-center"
        initial={{ opacity: 0, y: 20 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, margin: '-80px' }}
        transition={{ duration: 0.8 }}
      >
        <p className="text-xs uppercase tracking-[0.28em] text-[var(--color-gold)]">Portfolio</p>
        <h2 className="mt-4 font-serif text-3xl sm:text-4xl">Selected Work</h2>
      </motion.div>

      {/* Masonry-style grid */}
      <div className="mx-auto max-w-6xl columns-1 gap-4 sm:columns-2 lg:columns-3">
        {images.map((image, index) => (
          <motion.button
            key={image.id}
            type="button"
            className="mb-4 block w-full cursor-pointer overflow-hidden rounded-sm"
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, margin: '-60px' }}
            transition={{ duration: 0.7, delay: (index % 3) * 0.08 }}
            onClick={() => setLightboxIndex(index)}
          >
            <img
              src={resolveAssetUrl(image.cdn_url)}
              alt={image.caption ?? `Portfolio image ${index + 1}`}
              className="h-auto w-full object-cover transition-transform duration-700 hover:scale-105"
              loading="lazy"
            />
          </motion.button>
        ))}
      </div>

      {/* Lightbox */}
      {current && lightboxIndex !== null && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/92"
          onClick={() => setLightboxIndex(null)}
        >
          <button
            type="button"
            className="absolute right-5 top-5 text-white/60 hover:text-white text-3xl leading-none"
            onClick={() => setLightboxIndex(null)}
          >
            ×
          </button>
          <button
            type="button"
            className="absolute left-4 top-1/2 -translate-y-1/2 p-3 text-white/60 hover:text-white"
            onClick={(e) => { e.stopPropagation(); setLightboxIndex((lightboxIndex - 1 + images.length) % images.length); }}
          >
            ‹
          </button>
          <img
            src={resolveAssetUrl(current.cdn_url)}
            alt={current.caption ?? ''}
            className="max-h-[88vh] max-w-[88vw] object-contain"
            onClick={(e) => e.stopPropagation()}
          />
          <button
            type="button"
            className="absolute right-4 top-1/2 -translate-y-1/2 p-3 text-white/60 hover:text-white"
            onClick={(e) => { e.stopPropagation(); setLightboxIndex((lightboxIndex + 1) % images.length); }}
          >
            ›
          </button>
          {current.caption && (
            <p className="absolute bottom-6 left-1/2 -translate-x-1/2 text-sm text-white/55 tracking-wide">
              {current.caption}
            </p>
          )}
        </div>
      )}
    </section>
  );
}

// ---------------------------------------------------------------------------
// Contact / Links
// ---------------------------------------------------------------------------

function PhotographerLinks({
  instagramUrl,
  websiteUrl,
}: {
  instagramUrl: string | null;
  websiteUrl: string | null;
}) {
  if (!instagramUrl && !websiteUrl) return null;

  return (
    <section className="border-t border-[var(--color-border)] py-20">
      <motion.div
        className="mx-auto flex max-w-xl flex-col items-center gap-6 px-6 text-center"
        initial={{ opacity: 0, y: 20 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, margin: '-60px' }}
        transition={{ duration: 0.8 }}
      >
        <p className="text-xs uppercase tracking-[0.28em] text-[var(--color-gold)]">Connect</p>
        <h2 className="font-serif text-3xl">Get In Touch</h2>
        <div className="mt-2 flex flex-wrap justify-center gap-4">
          {instagramUrl && (
            <a
              href={instagramUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-2 rounded-full border border-white/20 px-6 py-3 text-sm uppercase tracking-[0.14em] text-white/80 transition hover:border-white/50 hover:text-white"
            >
              <Instagram size={15} strokeWidth={1.5} />
              Instagram
            </a>
          )}
          {websiteUrl && (
            <a
              href={websiteUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-2 rounded-full border border-white/20 px-6 py-3 text-sm uppercase tracking-[0.14em] text-white/80 transition hover:border-white/50 hover:text-white"
            >
              <ExternalLink size={15} strokeWidth={1.5} />
              Website
            </a>
          )}
        </div>
      </motion.div>
    </section>
  );
}

// ---------------------------------------------------------------------------
// Footer
// ---------------------------------------------------------------------------

function PhotographerFooter({ name }: { name: string }) {
  return (
    <footer className="border-t border-[var(--color-border)] py-10 text-center">
      <p className="text-xs text-white/30 tracking-[0.14em] uppercase">
        {name} · Powered by{' '}
        {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
        <a href="/" className="text-white/50 transition hover:text-white/80">
          Fotryx
        </a>
      </p>
    </footer>
  );
}

// ---------------------------------------------------------------------------
// Root experience component
// ---------------------------------------------------------------------------

export function PhotographerWebsiteExperience({
  photographer,
  website,
}: {
  photographer: ApiPhotographer;
  website: ApiPhotographerWebsite;
}) {
  return (
    <main className="min-h-screen bg-[var(--background)] text-white">
      <PhotographerHero
        name={photographer.name}
        tagline={website.tagline}
        heroImageUrl={website.hero_image_url}
        heroVideoUrl={website.hero_video_url}
      />

      {website.bio && <PhotographerBio bio={website.bio} />}

      {website.portfolio_images.length > 0 && (
        <PortfolioGrid images={website.portfolio_images} />
      )}

      <PhotographerLinks
        instagramUrl={website.instagram_url}
        websiteUrl={website.website_url}
      />

      <PhotographerFooter name={photographer.name} />
    </main>
  );
}
