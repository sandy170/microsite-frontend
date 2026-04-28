'use client';

import { useState } from "react";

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
import { useMicrositeData } from "@/lib/useMicrositeData";
import { formatWeddingDate } from "@/lib/formatWeddingDate";

function MicrositeSkeleton() {
  return (
    <main className="flex flex-col w-full min-h-screen bg-[var(--background)]">
      {/* Hero skeleton */}
      <div className="relative w-full h-screen animate-pulse bg-white/5" />
      {/* Content skeletons */}
      <div className="flex flex-col gap-8 px-6 py-16 max-w-3xl mx-auto w-full">
        {[120, 80, 100, 64, 96].map((h, i) => (
          <div
            key={i}
            className="rounded-lg animate-pulse bg-white/5"
            style={{ height: `${h}px` }}
          />
        ))}
      </div>
    </main>
  );
}

export function MicrositeExperience({
  slug,
  publicBasePath,
}: Readonly<{
  slug: string;
  publicBasePath?: string;
}>) {
  const {
    content,
    galleryCollections,
    accessCode,
    setAccessCode,
    error,
    needsAccessCode,
    loading,
    allImages,
  } = useMicrositeData(slug);

  const [activePreviewImage, setActivePreviewImage] = useState<{ src: string; alt: string } | null>(null);

  if (loading && !content) {
    return <MicrositeSkeleton />;
  }

  if (needsAccessCode && !content) {
    return (
      <PrivateAccessGate
        error={error}
        onUnlock={(code) => {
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
  const weddingDate = formatWeddingDate(content.microsite.wedding_date);
  const location = content.microsite.location || "Venue To Be Announced";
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
      <StickyNav showGallery={content.microsite.show_gallery_section} />
      <HeroSection
        coupleNames={coupleNames}
        weddingDate={weddingDate}
        location={location}
        heroImageUrl={content.microsite.hero_image_url}
        heroVideoUrl={content.microsite.hero_video_url}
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
          slug={slug}
          publicBasePath={publicBasePath}
          onImagePreview={openImagePreview}
        />
      ) : null}
      {content.microsite.show_live_photos_section ? (
        <LivePhotosSection
          galleryIds={content.galleries.map((gallery) => gallery.id)}
          slug={slug}
          publicBasePath={publicBasePath}
          accessCode={accessCode || undefined}
          onImagePreview={openImagePreview}
        />
      ) : null}
      {content.microsite.show_guest_upload_section ? (
        <GuestPhotoUploadSection micrositeId={content.microsite.id} accessCode={accessCode || undefined} />
      ) : null}
      <RSVPSection
        micrositeId={content.microsite.id}
        events={content.events.map((event) => ({ id: event.id, title: event.title }))}
        successMessage={content.microsite.rsvp_confirmation_body}
        accessCode={accessCode || undefined}
      />
      <WishesWallSection
        micrositeId={content.microsite.id}
        wishesPreview={content.wishes_preview}
        accessCode={accessCode || undefined}
      />
      <AnnouncementsSection
        announcements={content.announcements_preview.items}
        announcementsPreview={content.announcements_preview}
      />
      <QRShareSection />
      <FooterSection coupleNames={coupleNames} />
      {content.microsite.background_song_url ? (
        <MusicPlayerSection
          songTitle={content.microsite.background_song_title}
          source={content.microsite.background_song_url}
        />
      ) : null}
      <BackToTopButton />
      <MicrositeImageLightbox image={activePreviewImage} onClose={() => setActivePreviewImage(null)} />
    </main>
  );
}
