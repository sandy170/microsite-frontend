'use client';

import { useEffect, useMemo, useState } from "react";

import { AnnouncementsSection } from "@/components/microsite/AnnouncementsSection";
import { BackToTopButton } from "@/components/microsite/BackToTopButton";
import { CountdownSection } from "@/components/microsite/CountdownSection";
import { CoupleIntroductionSection } from "@/components/microsite/CoupleIntroductionSection";
import { EventsSection } from "@/components/microsite/EventsSection";
import { FamilySlideshowSection } from "@/components/microsite/FamilySlideshowSection";
import { FeaturedMomentsCarousel } from "@/components/microsite/FeaturedMomentsCarousel";
import { FooterSection } from "@/components/microsite/FooterSection";
import { GallerySection } from "@/components/microsite/GallerySection";
import { GuestPhotoUploadSection } from "@/components/microsite/GuestPhotoUploadSection";
import { HeroSection } from "@/components/microsite/HeroSection";
import { LivePhotosSection } from "@/components/microsite/LivePhotosSection";
import { MicrositeImageLightbox } from "@/components/microsite/MicrositeImageLightbox";
import { MusicPlayerSection } from "@/components/microsite/MusicPlayerSection";
import { PrivateAccessGate } from "@/components/microsite/PrivateAccessGate";
import { QRShareSection } from "@/components/microsite/QRShareSection";
import { RSVPSection } from "@/components/microsite/RSVPSection";
import { ScrollProgressBar } from "@/components/microsite/ScrollProgressBar";
import { StickyNav } from "@/components/microsite/StickyNav";
import { StorySection } from "@/components/microsite/StorySection";
import { WishesWallSection } from "@/components/microsite/WishesWallSection";
import {
  ApiError,
  getMicrositeContent,
  listImagesPaged,
  type ApiImage,
  type ApiMicrositeContent,
} from "@/lib/api";

type GalleryWithImages = {
  gallery: ApiMicrositeContent["galleries"][number];
  images: ApiImage[];
  total_images: number;
};

const ACCESS_CODE_STORAGE_KEY = "fotryx_microsite_access_code";

export function MicrositeExperience({
  slug,
  publicBasePath,
}: Readonly<{
  slug: string;
  publicBasePath?: string;
}>) {
  const [content, setContent] = useState<ApiMicrositeContent | null>(null);
  const [galleryCollections, setGalleryCollections] = useState<GalleryWithImages[]>([]);
  const [accessCode, setAccessCode] = useState<string>("");
  const [error, setError] = useState<string | null>(null);
  const [needsAccessCode, setNeedsAccessCode] = useState(false);
  const [loading, setLoading] = useState(true);
  const [activePreviewImage, setActivePreviewImage] = useState<{ src: string; alt: string } | null>(null);

  useEffect(() => {
    const saved = typeof window !== "undefined" ? window.sessionStorage.getItem(ACCESS_CODE_STORAGE_KEY) : null;
    if (saved) {
      setAccessCode(saved);
    }
  }, []);

  useEffect(() => {
    let active = true;

    async function load() {
      setLoading(true);
      try {
        const nextContent = await getMicrositeContent(slug, accessCode || undefined);
        const collections = await Promise.all(
          nextContent.galleries.map(async (gallery) => {
            const firstPage = await listImagesPaged(gallery.id, 1, 8, true, accessCode || undefined);
            return { gallery, images: firstPage.items, total_images: firstPage.total };
          })
        );
        if (!active) return;
        setContent(nextContent);
        setGalleryCollections(collections);
        setNeedsAccessCode(false);
        setError(null);
        if (accessCode && typeof window !== "undefined") {
          window.sessionStorage.setItem(ACCESS_CODE_STORAGE_KEY, accessCode);
        }
      } catch (err) {
        if (!active) return;
        if (err instanceof ApiError && err.status === 403) {
          setNeedsAccessCode(true);
          setContent(null);
          setGalleryCollections([]);
          if (typeof window !== "undefined") {
            window.sessionStorage.removeItem(ACCESS_CODE_STORAGE_KEY);
          }
          setError(accessCode ? "Invalid access code." : null);
          return;
        }
        if (err instanceof ApiError && err.status === 404) {
          setError("Microsite not found.");
        } else {
          setError(err instanceof Error ? err.message : "Failed to load microsite.");
        }
      } finally {
        if (active) setLoading(false);
      }
    }

    void load();
    return () => {
      active = false;
    };
  }, [slug, accessCode]);

  const allImages = useMemo<ApiImage[]>(
    () => galleryCollections.flatMap((collection) => collection.images),
    [galleryCollections]
  );

  if (loading && !content) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[var(--background)] text-white">
        <p className="text-sm uppercase tracking-[0.2em] text-white/65">Loading microsite...</p>
      </main>
    );
  }

  if (needsAccessCode && !content) {
    return (
      <PrivateAccessGate
        error={error}
        onUnlock={(code) => {
          setError(null);
          setAccessCode(code);
        }}
      />
    );
  }

  if (!content) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[var(--background)] text-white px-6">
        <p className="text-sm text-white/70">{error || "Microsite unavailable."}</p>
      </main>
    );
  }

  const coupleNames = content.couple_display_name;
  const weddingDate = content.microsite.wedding_date
    ? new Intl.DateTimeFormat("en-US", {
        month: "long",
        day: "numeric",
      }).format(new Date(content.microsite.wedding_date)).replace(",", "") +
      " • " +
      new Intl.DateTimeFormat("en-US", {
        year: "numeric",
      }).format(new Date(content.microsite.wedding_date))
    : "Wedding date coming soon";
  const location = content.microsite.location || "Venue To Be Announced";
  const shouldShowRsvp = (() => {
    if (!content.microsite.wedding_date) {
      return true;
    }
    const weddingTimestamp = new Date(content.microsite.wedding_date).getTime();
    if (Number.isNaN(weddingTimestamp)) {
      return true;
    }
    return weddingTimestamp - Date.now() > 2 * 24 * 60 * 60 * 1000;
  })();
  const story = content.couple.story?.trim() || "";
  const events = content.events.map((event) => ({
    title: event.title,
    eventType: event.event_type,
    body: event.body,
    startsAtIso: event.starts_at,
    venue: event.venue || undefined,
    address: event.address || undefined,
    dressCode: event.dress_code || undefined,
    mapUrl: event.map_url || undefined,
    coverImageUrl: event.cover_image_url || undefined,
  }));
  const openImagePreview = (src: string, alt: string) => setActivePreviewImage({ src, alt });

  return (
    <main className="luxury-noise luxury-vignette flex flex-col w-full min-h-screen bg-[var(--background)] text-[var(--foreground)]">
      <ScrollProgressBar />
      <StickyNav showGallery={content.microsite.show_gallery_section} showRsvp={shouldShowRsvp} />
      <HeroSection
        coupleNames={coupleNames}
        weddingDate={weddingDate}
        location={location}
        heroImageUrl={content.microsite.hero_image_url}
        heroVideoUrl={content.microsite.hero_video_url}
        showRsvp={shouldShowRsvp}
      />
      <CountdownSection targetIsoDate={content.microsite.wedding_date} />
      <CoupleIntroductionSection
        brideName={content.couple.bride_name}
        groomName={content.couple.groom_name}
        brideImageUrl={content.couple.bride_image_url}
        groomImageUrl={content.couple.groom_image_url}
        brideImageFocusX={content.couple.bride_image_focus_x}
        brideImageFocusY={content.couple.bride_image_focus_y}
        brideImageZoom={content.couple.bride_image_zoom}
        groomImageFocusX={content.couple.groom_image_focus_x}
        groomImageFocusY={content.couple.groom_image_focus_y}
        groomImageZoom={content.couple.groom_image_zoom}
        onImagePreview={openImagePreview}
      />
      <StorySection
        story={story}
        heroHeading={content.microsite.hero_title || undefined}
        coupleNames={coupleNames}
        storyQuote={content.microsite.hero_subtitle || undefined}
      />
      <EventsSection events={events} location={location} onImagePreview={openImagePreview} />
      {content.microsite.show_family_section ? (
        <FamilySlideshowSection images={allImages} onImagePreview={openImagePreview} />
      ) : null}
      {content.microsite.show_featured_moments_section ? (
        <FeaturedMomentsCarousel images={allImages} onImagePreview={openImagePreview} />
      ) : null}
      {content.microsite.show_gallery_section ? (
        <GallerySection
          collections={galleryCollections}
          publicBasePath={publicBasePath || `/${slug}`}
          onImagePreview={openImagePreview}
        />
      ) : null}
      {content.microsite.show_live_photos_section ? (
        <LivePhotosSection
          galleryIds={content.galleries.map((gallery) => gallery.id)}
          publicBasePath={publicBasePath || `/${slug}`}
          accessCode={accessCode || undefined}
          onImagePreview={openImagePreview}
        />
      ) : null}
      {content.microsite.show_guest_upload_section ? (
        <GuestPhotoUploadSection
          micrositeId={content.microsite.id}
          accessCode={accessCode || undefined}
          requiresUploadCode={content.microsite.guest_photo_upload_code_required}
        />
      ) : null}
      {shouldShowRsvp ? (
        <RSVPSection
          micrositeId={content.microsite.id}
          events={content.events.map((event) => ({ id: event.id, title: event.title }))}
          successMessage={content.microsite.rsvp_confirmation_body}
          accessCode={accessCode || undefined}
        />
      ) : null}
      <WishesWallSection
        micrositeId={content.microsite.id}
        wishes={content.wishes_preview.items}
        wishesPreview={content.wishes_preview}
        accessCode={accessCode || undefined}
      />
      <AnnouncementsSection announcements={content.announcements_preview.items} announcementsPreview={content.announcements_preview} />
      <QRShareSection />
      <FooterSection coupleNames={coupleNames} />
      {content.microsite.background_song_url ? (
        <MusicPlayerSection
          songTitle={content.microsite.background_song_title}
          source={content.microsite.background_song_url}
        />
      ) : null}
      <BackToTopButton showRsvpCta={shouldShowRsvp} />
      <MicrositeImageLightbox image={activePreviewImage} onClose={() => setActivePreviewImage(null)} />
    </main>
  );
}
