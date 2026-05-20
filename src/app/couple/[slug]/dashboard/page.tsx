'use client';

import { type FormEvent, type ReactNode, use, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { AlertTriangle, ArrowRight, CheckCircle2, Download, Eye, Folder, Send } from "lucide-react";

import { Button } from "@/components/ui/Button";
import { PortalSettingsMenu } from "@/components/ui/PortalSettingsMenu";
import {
  coupleApproveWish,
  coupleChangePassword,
  coupleCreateEvent,
  coupleCreateGallery,
  coupleDeleteEvent,
  coupleDeleteImage,
  coupleDeleteWish,
  coupleGetInteractionState,
  coupleGetMe,
  coupleGetMicrositeContent,
  coupleListGalleryReleases,
  coupleListGalleries,
  coupleListImages,
  coupleListRsvps,
  coupleListWishes,
  coupleLogout,
  couplePostAnnouncement,
  coupleRefresh,
  coupleScheduleEventReminder,
  coupleSendEventReminder,
  coupleSetDownloadPolicy,
  coupleUpdateEvent,
  coupleUpdateImageLabels,
  coupleUpdateMicrositeContent,
  coupleUpdateMicrositeVisibility,
  coupleUploadAsset,
  coupleUploadImage,
} from "@/lib/coupleClient";
import type { ApiAnnouncement, ApiEvent, ApiGallery, ApiGalleryRelease, ApiImage, ApiMicrositeContent, ApiRsvp, ApiUser, ApiWish } from "@/lib/api";
import { getLocalUploadFallbackUrl, resolveAssetUrl } from "@/lib/assetUrl";
import { buildMicrositePublicUrl } from "@/lib/domainRouting";

type CoupleTab = "home" | "gallery" | "events" | "announcements" | "notifications" | "rsvp" | "wishes";
type HomeSectionId =
  | "couple-dashboard-overview"
  | "couple-content-editor"
  | "couple-live-preview"
  | "couple-site-visibility"
  | "couple-download-permissions"
  | "couple-share-link";
type EventSummary = { attending: boolean; adults: number; kids: number };
type GuestRsvpSummary = {
  guest_id: number;
  guest_name: string;
  guest_email: string;
  guest_phone: string;
  haldi: EventSummary;
  wedding: EventSummary;
  note: string;
};
type RsvpColumnId =
  | "guest_id" | "guest_name" | "guest_email" | "guest_phone"
  | "haldi_attending" | "haldi_adults" | "haldi_kids"
  | "wedding_attending" | "wedding_adults" | "wedding_kids" | "note";
type RsvpColumn = { id: RsvpColumnId; label: string; getValue: (row: GuestRsvpSummary) => string };
type EventType = ApiEvent["event_type"];
type TabGroup = { label?: string; items: Array<{ id: CoupleTab; label: string }> };
type StatusTone = "info" | "success" | "error";
type EditorFocus = "essentials" | "media" | "advanced";
type PreviewChangeSummary = {
  label: string;
  before: string;
  after: string;
  impact: string;
  tone?: "info" | "risk";
};
type GuestViewCard = {
  label: string;
  value: string;
  detail: string;
  tone: "ready" | "watch" | "blocked";
};

const TAB_GROUPS: TabGroup[] = [
  {
    items: [
      { id: "home", label: "Microsite" },
      { id: "gallery", label: "Gallery" },
      { id: "events", label: "Events" },
      { id: "rsvp", label: "RSVP" },
      { id: "wishes", label: "Wishes" },
    ],
  },
  {
    label: "Communication",
    items: [
      { id: "announcements", label: "Announcements" },
      { id: "notifications", label: "Notifications" },
    ],
  },
];

const EVENT_TYPE_OPTIONS: Array<{ value: EventType; label: string }> = [
  { value: "haldi", label: "Haldi" },
  { value: "mehendi", label: "Mehendi" },
  { value: "sangeet", label: "Sangeet" },
  { value: "wedding", label: "Wedding" },
  { value: "reception", label: "Reception" },
  { value: "other", label: "Other" },
];

const RSVP_COLUMNS: RsvpColumn[] = [
  { id: "guest_id", label: "Guest ID", getValue: (row) => String(row.guest_id) },
  { id: "guest_name", label: "Guest Name", getValue: (row) => row.guest_name || "-" },
  { id: "guest_email", label: "Guest Email", getValue: (row) => row.guest_email || "-" },
  { id: "guest_phone", label: "Phone Number", getValue: (row) => row.guest_phone || "-" },
  { id: "haldi_attending", label: "Haldi Attending", getValue: (row) => (row.haldi.attending ? "Yes" : "No") },
  { id: "haldi_adults", label: "Haldi Adults", getValue: (row) => String(row.haldi.adults) },
  { id: "haldi_kids", label: "Haldi Kids", getValue: (row) => String(row.haldi.kids) },
  { id: "wedding_attending", label: "Wedding Attending", getValue: (row) => (row.wedding.attending ? "Yes" : "No") },
  { id: "wedding_adults", label: "Wedding Adults", getValue: (row) => String(row.wedding.adults) },
  { id: "wedding_kids", label: "Wedding Kids", getValue: (row) => String(row.wedding.kids) },
  { id: "note", label: "Note", getValue: (row) => row.note || "-" },
];

const EDITOR_FOCUS_OPTIONS: Array<{ id: EditorFocus; label: string; description: string }> = [
  {
    id: "essentials",
    label: "Essentials",
    description: "Names, date, location, story, and hero copy.",
  },
  {
    id: "media",
    label: "Media",
    description: "Portraits, hero background, song, and framing.",
  },
  {
    id: "advanced",
    label: "Advanced",
    description: "Domain and guest-facing section visibility.",
  },
];

function emptyEventSummary(): EventSummary {
  return { attending: false, adults: 0, kids: 0 };
}

function summarizeRsvps(rows: ApiRsvp[]): GuestRsvpSummary[] {
  const byGuest = new Map<number, GuestRsvpSummary>();
  for (const row of rows) {
    const current = byGuest.get(row.id) || {
      guest_id: row.id,
      guest_name: row.full_name || "",
      guest_email: row.email || "",
      guest_phone: row.phone || "",
      haldi: emptyEventSummary(),
      wedding: emptyEventSummary(),
      note: row.message || "",
    };
    for (const event of row.events) {
      const eventName = (event.event_title || "").trim().toLowerCase();
      const target = eventName.includes("haldi") ? current.haldi : eventName.includes("wedding") ? current.wedding : null;
      if (target) {
        target.attending = row.attending;
        target.adults = event.adults;
        target.kids = event.kids;
      }
    }
    byGuest.set(row.id, current);
  }
  return Array.from(byGuest.values());
}

function buildMapUrl(address: string, venue: string): string {
  const query = address.trim() || venue.trim();
  return query ? `https://maps.google.com/?q=${encodeURIComponent(query)}` : "";
}

function combineDateAndTime(datePart: string, timePart: string): string | null {
  if (!datePart) return null;
  return `${datePart}T${timePart || "11:00"}`;
}

function splitDateAndTime(startsAt: string | null | undefined): { date: string; time: string } {
  if (!startsAt) return { date: "", time: "" };
  const parsed = new Date(startsAt);
  if (Number.isNaN(parsed.getTime())) return { date: "", time: "" };
  const local = new Date(parsed.getTime() - parsed.getTimezoneOffset() * 60000).toISOString();
  return { date: local.slice(0, 10), time: local.slice(11, 16) };
}

function formatEventTypeLabel(eventType: EventType): string {
  const match = EVENT_TYPE_OPTIONS.find((option) => option.value === eventType);
  return match?.label || "Other";
}

function getReminderStatus(event: ApiEvent): string {
  if (event.reminder_status === "sent") return "Reminder sent";
  if (event.reminder_status === "processing") return "Reminder processing";
  if (event.reminder_status === "failed") return "Reminder failed";
  if (event.reminder_status === "scheduled" && event.reminder_scheduled_for) {
    return `Next reminder: ${new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" }).format(new Date(event.reminder_scheduled_for))}`;
  }
  return "No reminder scheduled";
}

function formatReleaseTime(value: string): string {
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return "Release recorded";
  return new Intl.DateTimeFormat(undefined, {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(parsed);
}

function buildCsv(rows: GuestRsvpSummary[], selectedColumns: RsvpColumn[]): string {
  const header = selectedColumns.map((column) => column.id).join(",");
  const body = rows.map((row) => selectedColumns.map((column) => {
    const value = column.getValue(row);
    return column.id === "note" ? JSON.stringify(value) : value;
  }).join(","));
  return [header, ...body].join("\n");
}

function summarizeText(value: unknown, fallback = "Blank"): string {
  const text = typeof value === "string" ? value.trim() : "";
  if (!text) return fallback;
  return text.length > 72 ? `${text.slice(0, 69)}...` : text;
}

function summarizeDate(value: unknown): string {
  if (typeof value !== "string" || !value) return "Not set";
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return value.slice(0, 10);
  return new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", year: "numeric" }).format(parsed);
}

function summarizeMedia(value: unknown, label: string): string {
  return typeof value === "string" && value.trim() ? label : "Not set";
}

function sameValue(left: unknown, right: unknown): boolean {
  return JSON.stringify(left ?? null) === JSON.stringify(right ?? null);
}

function formatDownloadPolicy(policy: "guests" | "none" | "couple_only"): string {
  if (policy === "none") return "View only";
  if (policy === "couple_only") return "Couple only";
  return "Guest downloads on";
}

function getDownloadPolicyImpact(policy: "guests" | "none" | "couple_only"): string {
  if (policy === "none") return "Guests can browse approved photos, but download actions are hidden.";
  if (policy === "couple_only") return "Guest downloads are blocked; couple portal users can still download media.";
  return "Guests with gallery access can download approved photos from the public gallery.";
}

function buildPreviewChangeSummaries(
  draft: Record<string, unknown>,
  saved: Record<string, unknown> | null
): PreviewChangeSummary[] {
  if (!saved) return [];
  const changes: PreviewChangeSummary[] = [];
  const add = (summary: PreviewChangeSummary) => changes.push(summary);

  const savedNames = `${summarizeText(saved.groom_name, "Groom")} & ${summarizeText(saved.bride_name, "Bride")}`;
  const draftNames = `${summarizeText(draft.groom_name, "Groom")} & ${summarizeText(draft.bride_name, "Bride")}`;
  if (draftNames !== savedNames) {
    add({
      label: "Couple names",
      before: savedNames,
      after: draftNames,
      impact: "Updates the hero, couple introduction, and guest-facing naming across the microsite.",
    });
  }

  if (!sameValue(draft.wedding_date, saved.wedding_date) || !sameValue(draft.location, saved.location)) {
    add({
      label: "Date or location",
      before: `${summarizeDate(saved.wedding_date)} | ${summarizeText(saved.location, "Location not set")}`,
      after: `${summarizeDate(draft.wedding_date)} | ${summarizeText(draft.location, "Location not set")}`,
      impact: "Changes the event context guests use before RSVP and travel planning.",
      tone: "risk",
    });
  }

  if (!sameValue(draft.hero_title, saved.hero_title) || !sameValue(draft.hero_subtitle, saved.hero_subtitle) || !sameValue(draft.story, saved.story)) {
    add({
      label: "Hero or story copy",
      before: summarizeText(saved.hero_title || saved.story, "Existing guest copy"),
      after: summarizeText(draft.hero_title || draft.story, "Updated guest copy"),
      impact: "Changes the first editorial message guests read on the microsite.",
    });
  }

  const mediaKeys = [
    "hero_image_url",
    "hero_video_url",
    "background_song_url",
    "background_song_title",
    "bride_image_url",
    "groom_image_url",
    "bride_image_focus_x",
    "bride_image_focus_y",
    "bride_image_zoom",
    "groom_image_focus_x",
    "groom_image_focus_y",
    "groom_image_zoom",
  ];
  if (mediaKeys.some((key) => !sameValue(draft[key], saved[key]))) {
    add({
      label: "Media and framing",
      before: `${summarizeMedia(saved.hero_image_url, "Hero image set")} | ${summarizeMedia(saved.background_song_url, "Song set")}`,
      after: `${summarizeMedia(draft.hero_image_url, "Hero image set")} | ${summarizeMedia(draft.background_song_url, "Song set")}`,
      impact: "Changes what guests see and hear in the hero and couple introduction sections.",
    });
  }

  const sectionLabels = [
    ["show_family_section", "Family"],
    ["show_featured_moments_section", "Featured moments"],
    ["show_gallery_section", "Gallery"],
    ["show_live_photos_section", "Live photos"],
    ["show_guest_upload_section", "Guest upload"],
  ] as const;
  const changedSections = sectionLabels
    .filter(([key]) => !sameValue(draft[key], saved[key]))
    .map(([key, label]) => `${label}: ${draft[key] ? "visible" : "hidden"}`);
  if (changedSections.length) {
    add({
      label: "Visible sections",
      before: sectionLabels.map(([key, label]) => `${label}: ${saved[key] ? "visible" : "hidden"}`).join(", "),
      after: changedSections.join(", "),
      impact: "Controls which public sections guests can reach from the microsite.",
      tone: "risk",
    });
  }

  if (!sameValue(draft.custom_domain, saved.custom_domain)) {
    add({
      label: "Public URL",
      before: summarizeText(saved.custom_domain, "Default Fotryx URL"),
      after: summarizeText(draft.custom_domain, "Default Fotryx URL"),
      impact: "Changes the preferred guest-facing address after DNS is configured.",
      tone: "risk",
    });
  }

  return changes;
}

export default function CoupleDashboardPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = use(params);
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<CoupleTab>("home");
  const [activeEditorFocus, setActiveEditorFocus] = useState<EditorFocus>("essentials");
  const [user, setUser] = useState<ApiUser | null>(null);
  const [content, setContent] = useState<ApiMicrositeContent | null>(null);
  const [announcements, setAnnouncements] = useState<ApiAnnouncement[]>([]);
  const [events, setEvents] = useState<ApiEvent[]>([]);
  const [wishes, setWishes] = useState<ApiWish[]>([]);
  const [rsvps, setRsvps] = useState<ApiRsvp[]>([]);
  const [galleries, setGalleries] = useState<ApiGallery[]>([]);
  const [selectedGalleryId, setSelectedGalleryId] = useState<number | null>(null);
  const [selectedGalleryImages, setSelectedGalleryImages] = useState<ApiImage[]>([]);
  const [galleryImagesById, setGalleryImagesById] = useState<Record<number, ApiImage[]>>({});
  const [galleryReleases, setGalleryReleases] = useState<ApiGalleryRelease[]>([]);
  const [galleryTitle, setGalleryTitle] = useState("");
  const [eventTitle, setEventTitle] = useState("");
  const [eventType, setEventType] = useState<EventType>("wedding");
  const [eventBody, setEventBody] = useState("");
  const [eventDate, setEventDate] = useState("");
  const [eventTime, setEventTime] = useState("");
  const [eventVenue, setEventVenue] = useState("");
  const [eventAddress, setEventAddress] = useState("");
  const [eventDressCode, setEventDressCode] = useState("");
  const [eventMapUrl, setEventMapUrl] = useState("");
  const [eventCoverImageUrl, setEventCoverImageUrl] = useState("");
  const [editingEventId, setEditingEventId] = useState<number | null>(null);
  const [isUploadingEventImage, setIsUploadingEventImage] = useState(false);
  const [announcementTitle, setAnnouncementTitle] = useState("");
  const [announcementBody, setAnnouncementBody] = useState("");
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [status, setStatus] = useState<string | null>(null);
  const [statusTone, setStatusTone] = useState<StatusTone>("info");
  const [isPublic, setIsPublic] = useState(true);
  const [downloadPolicy, setDownloadPolicy] = useState<"guests" | "none" | "couple_only">("guests");
  const [storyText, setStoryText] = useState("");
  const [weddingDateValue, setWeddingDateValue] = useState("");
  const [locationText, setLocationText] = useState("");
  const [customDomain, setCustomDomain] = useState("");
  const [heroImageUrl, setHeroImageUrl] = useState("");
  const [heroVideoUrl, setHeroVideoUrl] = useState("");
  const [backgroundSongTitle, setBackgroundSongTitle] = useState("");
  const [backgroundSongUrl, setBackgroundSongUrl] = useState("");
  const [brideName, setBrideName] = useState("");
  const [groomName, setGroomName] = useState("");
  const [brideImageUrl, setBrideImageUrl] = useState("");
  const [groomImageUrl, setGroomImageUrl] = useState("");
  const [brideImageFocusX, setBrideImageFocusX] = useState(50);
  const [brideImageFocusY, setBrideImageFocusY] = useState(50);
  const [brideImageZoom, setBrideImageZoom] = useState(100);
  const [groomImageFocusX, setGroomImageFocusX] = useState(50);
  const [groomImageFocusY, setGroomImageFocusY] = useState(50);
  const [groomImageZoom, setGroomImageZoom] = useState(100);
  const [quoteTagline, setQuoteTagline] = useState("");
  const [quoteText, setQuoteText] = useState("");
  const [showFamilySection, setShowFamilySection] = useState(true);
  const [showFeaturedMomentsSection, setShowFeaturedMomentsSection] = useState(true);
  const [showGallerySection, setShowGallerySection] = useState(true);
  const [showLivePhotosSection, setShowLivePhotosSection] = useState(true);
  const [showGuestUploadSection, setShowGuestUploadSection] = useState(true);
  const [rsvpEmailEnabled, setRsvpEmailEnabled] = useState(true);
  const [guestRsvpConfirmationEnabled, setGuestRsvpConfirmationEnabled] = useState(false);
  const [rsvpConfirmationSubject, setRsvpConfirmationSubject] = useState("");
  const [rsvpConfirmationBody, setRsvpConfirmationBody] = useState("");
  const [eventReminderEnabled, setEventReminderEnabled] = useState(false);
  const [eventReminderSubject, setEventReminderSubject] = useState("");
  const [eventReminderBody, setEventReminderBody] = useState("");
  const [isEditingRsvpNotification, setIsEditingRsvpNotification] = useState(false);
  const [isEditingReminderNotification, setIsEditingReminderNotification] = useState(false);
  const [isPreviewingRsvpNotification, setIsPreviewingRsvpNotification] = useState(true);
  const [isPreviewingReminderNotification, setIsPreviewingReminderNotification] = useState(true);
  const [isUploadingGroomImage, setIsUploadingGroomImage] = useState(false);
  const [isUploadingBrideImage, setIsUploadingBrideImage] = useState(false);
  const [isUploadingHeroMedia, setIsUploadingHeroMedia] = useState(false);
  const [isUploadingSong, setIsUploadingSong] = useState(false);
  const [selectedColumnIds, setSelectedColumnIds] = useState<RsvpColumnId[]>(RSVP_COLUMNS.map((column) => column.id));
  const [homeSaveState, setHomeSaveState] = useState<"idle" | "saving" | "saved" | "error">("idle");
  const [homeSaveMessage, setHomeSaveMessage] = useState("No unsaved changes.");
  const [previewVersion, setPreviewVersion] = useState(0);
  const [hasPreviewChanges, setHasPreviewChanges] = useState(false);
  const [previewChangeSummaries, setPreviewChangeSummaries] = useState<PreviewChangeSummary[]>([]);
  const [isSavingNotificationSettings, setIsSavingNotificationSettings] = useState(false);
  const [isSavingNotificationTemplates, setIsSavingNotificationTemplates] = useState(false);
  const [isPostingAnnouncement, setIsPostingAnnouncement] = useState(false);
  const [isCreatingGallery, setIsCreatingGallery] = useState(false);

  const micrositeId = content?.microsite.id;
  const rsvpSummaryRows = useMemo(() => summarizeRsvps(rsvps), [rsvps]);
  const visibleColumns = useMemo(() => RSVP_COLUMNS.filter((column) => selectedColumnIds.includes(column.id)), [selectedColumnIds]);
  const pendingWishes = useMemo(() => wishes.filter((wish) => !wish.is_approved), [wishes]);
  const pendingImages = useMemo(() => selectedGalleryImages.filter((image) => !image.is_approved), [selectedGalleryImages]);
  const approvedImages = useMemo(() => selectedGalleryImages.filter((image) => image.is_approved), [selectedGalleryImages]);
  const favoriteImages = useMemo(() => approvedImages.filter((image) => image.is_favorite), [approvedImages]);
  const familyImages = useMemo(() => approvedImages.filter((image) => image.is_family), [approvedImages]);
  const latestGalleryRelease = galleryReleases[0] ?? null;
  const rsvpMetrics = useMemo(() => ({
    total: rsvps.length,
    attending: rsvps.filter((row) => row.attending).length,
    declined: rsvps.filter((row) => !row.attending).length,
  }), [rsvps]);
  const coupleReadiness = useMemo(
    () => [
      {
        label: "Microsite visibility",
        done: isPublic,
        detail: isPublic ? "Guests can open the live microsite." : "The microsite is private while edits are in progress.",
        tab: "home" as CoupleTab,
      },
      {
        label: "Preview confidence",
        done: !hasPreviewChanges && homeSaveState !== "saving" && homeSaveState !== "error",
        detail: hasPreviewChanges
          ? "Save or refresh preview so guest-facing content is clear."
          : homeSaveState === "error"
            ? "Resolve the current save issue before publishing changes."
            : "Saved content and preview state are aligned.",
        tab: "home" as CoupleTab,
      },
      {
        label: "Gallery handoff",
        done: Boolean(latestGalleryRelease),
        detail: latestGalleryRelease
          ? `Photographer release recorded ${formatReleaseTime(latestGalleryRelease.released_at)}.`
          : "Waiting for photographer release on the selected gallery.",
        tab: "gallery" as CoupleTab,
      },
      {
        label: "Event reminders",
        done: events.length > 0 && events.some((event) => event.reminder_status === "sent" || event.reminder_status === "scheduled"),
        detail: events.length === 0
          ? "Add events before reminder planning."
          : events.some((event) => event.reminder_status === "sent" || event.reminder_status === "scheduled")
            ? "At least one event reminder has a delivery state."
            : "Schedule or send a reminder when the guest list is ready.",
        tab: "events" as CoupleTab,
      },
      {
        label: "Guest responses",
        done: rsvpMetrics.total > 0,
        detail: rsvpMetrics.total > 0
          ? `${rsvpMetrics.total} RSVP response${rsvpMetrics.total === 1 ? "" : "s"} received.`
          : "RSVP responses will appear after guests submit.",
        tab: "rsvp" as CoupleTab,
      },
    ],
    [events, hasPreviewChanges, homeSaveState, isPublic, latestGalleryRelease, rsvpMetrics.total]
  );
  const completedCoupleReadiness = coupleReadiness.filter((item) => item.done).length;
  const nextCouplePriority = coupleReadiness.find((item) => !item.done) ?? null;
  const uploadedPhotoCount = useMemo(
    () => Object.values(galleryImagesById).reduce((count, images) => count + images.length, 0),
    [galleryImagesById]
  );
  const micrositeUrl = useMemo(() => {
    const origin = typeof window === "undefined" ? undefined : window.location.origin;
    return buildMicrositePublicUrl({ custom_domain: customDomain || null, slug }, origin);
  }, [customDomain, slug]);
  const micrositePreviewUrl = useMemo(() => `${micrositeUrl}${micrositeUrl.includes("?") ? "&" : "?"}portal_preview=${previewVersion}`, [micrositeUrl, previewVersion]);
  const homeDraftPayload = useMemo(() => ({
    bride_name: brideName,
    groom_name: groomName,
    wedding_date: weddingDateValue ? `${weddingDateValue}T11:00:00` : null,
    location: locationText,
    custom_domain: customDomain || null,
    hero_image_url: heroImageUrl,
    hero_video_url: heroVideoUrl,
    background_song_title: backgroundSongTitle,
    background_song_url: backgroundSongUrl,
    bride_image_url: brideImageUrl,
    groom_image_url: groomImageUrl,
    bride_image_focus_x: brideImageFocusX,
    bride_image_focus_y: brideImageFocusY,
    bride_image_zoom: brideImageZoom,
    groom_image_focus_x: groomImageFocusX,
    groom_image_focus_y: groomImageFocusY,
    groom_image_zoom: groomImageZoom,
    story: storyText,
    hero_title: quoteTagline,
    hero_subtitle: quoteText,
    show_family_section: showFamilySection,
    show_featured_moments_section: showFeaturedMomentsSection,
    show_gallery_section: showGallerySection,
    show_live_photos_section: showLivePhotosSection,
    show_guest_upload_section: showGuestUploadSection,
  }), [
    brideName,
    groomName,
    weddingDateValue,
    locationText,
    customDomain,
    heroImageUrl,
    heroVideoUrl,
    backgroundSongTitle,
    backgroundSongUrl,
    brideImageUrl,
    groomImageUrl,
    brideImageFocusX,
    brideImageFocusY,
    brideImageZoom,
    groomImageFocusX,
    groomImageFocusY,
    groomImageZoom,
    storyText,
    quoteTagline,
    quoteText,
    showFamilySection,
    showFeaturedMomentsSection,
    showGallerySection,
    showLivePhotosSection,
    showGuestUploadSection,
  ]);
  const savedHomePayload = useMemo(() => {
    if (!content) return null;
    return {
      bride_name: content.couple.bride_name || "",
      groom_name: content.couple.groom_name || "",
      wedding_date: content.microsite.wedding_date ? content.microsite.wedding_date.slice(0, 19) : null,
      location: content.microsite.location || "",
      custom_domain: content.microsite.custom_domain || null,
      hero_image_url: content.microsite.hero_image_url || "",
      hero_video_url: content.microsite.hero_video_url || "",
      background_song_title: content.microsite.background_song_title || "",
      background_song_url: content.microsite.background_song_url || "",
      bride_image_url: content.couple.bride_image_url || "",
      groom_image_url: content.couple.groom_image_url || "",
      bride_image_focus_x: content.couple.bride_image_focus_x ?? 50,
      bride_image_focus_y: content.couple.bride_image_focus_y ?? 50,
      bride_image_zoom: content.couple.bride_image_zoom ?? 100,
      groom_image_focus_x: content.couple.groom_image_focus_x ?? 50,
      groom_image_focus_y: content.couple.groom_image_focus_y ?? 50,
      groom_image_zoom: content.couple.groom_image_zoom ?? 100,
      story: content.couple.story || "",
      hero_title: content.microsite.hero_title || "Two Hearts. One Journey.",
      hero_subtitle: content.microsite.hero_subtitle || "Two souls with but a single thought,\ntwo hearts that beat as one.",
      show_family_section: content.microsite.show_family_section ?? true,
      show_featured_moments_section: content.microsite.show_featured_moments_section ?? true,
      show_gallery_section: content.microsite.show_gallery_section ?? true,
      show_live_photos_section: content.microsite.show_live_photos_section ?? true,
      show_guest_upload_section: content.microsite.show_guest_upload_section ?? true,
    };
  }, [content]);
  const hasUnsavedHomeChanges = useMemo(
    () => JSON.stringify(homeDraftPayload) !== JSON.stringify(savedHomePayload),
    [homeDraftPayload, savedHomePayload]
  );
  const pendingHomeChangeSummaries = useMemo(
    () => buildPreviewChangeSummaries(homeDraftPayload as Record<string, unknown>, savedHomePayload as Record<string, unknown> | null),
    [homeDraftPayload, savedHomePayload]
  );
  const displayedPreviewSummaries = hasUnsavedHomeChanges ? pendingHomeChangeSummaries : previewChangeSummaries;
  const savedNotificationSettings = useMemo(() => ({
    rsvp_email_notifications_enabled: content?.microsite.rsvp_email_notifications_enabled ?? true,
    guest_rsvp_confirmation_enabled: content?.microsite.guest_rsvp_confirmation_enabled ?? false,
    event_reminder_enabled: content?.microsite.event_reminder_enabled ?? false,
  }), [content]);
  const notificationSettingsDraft = useMemo(() => ({
    rsvp_email_notifications_enabled: rsvpEmailEnabled,
    guest_rsvp_confirmation_enabled: guestRsvpConfirmationEnabled,
    event_reminder_enabled: eventReminderEnabled,
  }), [eventReminderEnabled, guestRsvpConfirmationEnabled, rsvpEmailEnabled]);
  const hasUnsavedNotificationSettings = useMemo(
    () => JSON.stringify(notificationSettingsDraft) !== JSON.stringify(savedNotificationSettings),
    [notificationSettingsDraft, savedNotificationSettings]
  );
  const savedNotificationTemplates = useMemo(() => ({
    rsvp_confirmation_subject: content?.microsite.rsvp_confirmation_subject || "RSVP Confirmed",
    rsvp_confirmation_body:
      content?.microsite.rsvp_confirmation_body ||
      "Thank you for your RSVP.\n\nWe're so happy you'll be joining us and look forward to celebrating with you.",
    event_reminder_subject: content?.microsite.event_reminder_subject || "Reminder: {event_title}",
    event_reminder_body:
      content?.microsite.event_reminder_body ||
      "This is a friendly reminder for {event_title}.\n\nWe can't wait to celebrate this special moment with you and look forward to seeing you there.",
  }), [content]);
  const notificationTemplatesDraft = useMemo(() => ({
    rsvp_confirmation_subject: rsvpConfirmationSubject,
    rsvp_confirmation_body: rsvpConfirmationBody,
    event_reminder_subject: eventReminderSubject,
    event_reminder_body: eventReminderBody,
  }), [eventReminderBody, eventReminderSubject, rsvpConfirmationBody, rsvpConfirmationSubject]);
  const hasUnsavedNotificationTemplates = useMemo(
    () => JSON.stringify(notificationTemplatesDraft) !== JSON.stringify(savedNotificationTemplates),
    [notificationTemplatesDraft, savedNotificationTemplates]
  );
  const guestViewCards = useMemo<GuestViewCard[]>(() => {
    const liveGalleryVisible = content?.microsite.show_gallery_section ?? showGallerySection;
    const liveUploadVisible = content?.microsite.show_guest_upload_section ?? showGuestUploadSection;
    const galleryDetail = !liveGalleryVisible
      ? "The gallery section is hidden from guests until the section is saved as visible."
      : latestGalleryRelease
        ? `${latestGalleryRelease.approved_images} approved photo${latestGalleryRelease.approved_images === 1 ? "" : "s"} are in the latest photographer handoff.`
        : galleries.length > 0
          ? "Gallery folders exist, but the selected gallery has no recorded photographer handoff yet."
          : "No gallery folder is ready for guests yet.";
    return [
      {
        label: "Live access",
        value: isPublic ? "Public link" : "Private gate",
        detail: isPublic ? "Guests with the link can open the live microsite now." : "Guests must pass the private access gate before viewing.",
        tone: isPublic ? "ready" : "watch",
      },
      {
        label: "Editor and preview",
        value: hasUnsavedHomeChanges ? "Draft not live" : hasPreviewChanges ? "Preview refresh needed" : "Saved and aligned",
        detail: hasUnsavedHomeChanges
          ? `${pendingHomeChangeSummaries.length || 1} draft update${pendingHomeChangeSummaries.length === 1 ? "" : "s"} will not affect guests until saved.`
          : hasPreviewChanges
            ? "Saved content is ready; refresh the preview before sharing or publishing confidence."
            : "Saved content and the embedded preview are in sync.",
        tone: hasUnsavedHomeChanges || hasPreviewChanges ? "watch" : "ready",
      },
      {
        label: "Gallery and uploads",
        value: liveGalleryVisible ? (latestGalleryRelease ? "Released album" : "Handoff pending") : "Gallery hidden",
        detail: `${galleryDetail} Guest uploads are ${liveUploadVisible ? "visible" : "hidden"}.`,
        tone: liveGalleryVisible && latestGalleryRelease ? "ready" : "watch",
      },
      {
        label: "Downloads",
        value: formatDownloadPolicy(downloadPolicy),
        detail: getDownloadPolicyImpact(downloadPolicy),
        tone: downloadPolicy === "guests" ? "ready" : "watch",
      },
    ];
  }, [
    content,
    downloadPolicy,
    galleries.length,
    hasPreviewChanges,
    hasUnsavedHomeChanges,
    isPublic,
    latestGalleryRelease,
    pendingHomeChangeSummaries.length,
    showGallerySection,
    showGuestUploadSection,
  ]);
  const homeWorkflowLanes = useMemo(
    () => [
      {
        label: "Guest-facing content",
        status: hasUnsavedHomeChanges
          ? "Draft changes pending"
          : hasPreviewChanges
            ? "Preview needs refresh"
            : "Content aligned",
        detail: "Names, portraits, hero, story, music, and visible sections.",
        actions: [
          { label: "Edit Content", section: "couple-content-editor" as HomeSectionId },
          { label: "Preview", section: "couple-live-preview" as HomeSectionId },
        ],
      },
      {
        label: "Publish and sharing",
        status: isPublic ? "Live for guests" : "Private",
        detail: "Visibility, download permissions, and the live microsite link.",
        actions: [
          { label: "Visibility", section: "couple-site-visibility" as HomeSectionId },
          { label: "Share Link", section: "couple-share-link" as HomeSectionId },
        ],
      },
      {
        label: "Guests and handoff",
        status: `${rsvpMetrics.total} RSVP${rsvpMetrics.total === 1 ? "" : "s"} | ${latestGalleryRelease ? "Gallery released" : "Awaiting release"}`,
        detail: "Photographer handoff, uploaded media, RSVP activity, and guest wishes.",
        actions: [
          { label: "Gallery", tab: "gallery" as CoupleTab },
          { label: "RSVPs", tab: "rsvp" as CoupleTab },
        ],
      },
    ],
    [hasPreviewChanges, hasUnsavedHomeChanges, isPublic, latestGalleryRelease, rsvpMetrics.total]
  );
  const attendingCountByEvent = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const row of rsvps) {
      if (!row.attending) continue;
      for (const event of row.events) {
        const eventName = (event.event_title || "").trim().toLowerCase();
        counts[eventName] = (counts[eventName] || 0) + event.adults + event.kids;
      }
    }
    return counts;
  }, [rsvps]);
  const datedEventsCount = useMemo(() => events.filter((event) => Boolean(event.starts_at)).length, [events]);
  const reminderTemplateReady = eventReminderSubject.trim().length > 0 && eventReminderBody.trim().length > 0;

  function showStatus(message: string, tone: StatusTone = "info") {
    setStatus(message);
    setStatusTone(tone);
  }

  async function refreshGalleryData(nextSelectedGalleryId?: number | null) {
    if (!micrositeId) return;
    const galleryRows = await coupleListGalleries(micrositeId);
    const imagesByGallery = Object.fromEntries(
      await Promise.all(
        galleryRows.map(async (gallery) => [gallery.id, await coupleListImages(gallery.id, false)] as const)
      )
    );
    const resolvedGalleryId =
      nextSelectedGalleryId === undefined
        ? (galleryRows.some((gallery) => gallery.id === selectedGalleryId) ? selectedGalleryId : galleryRows[0]?.id ?? null)
        : nextSelectedGalleryId;
    setGalleries(galleryRows);
    setGalleryImagesById(imagesByGallery);
    setSelectedGalleryId(resolvedGalleryId ?? null);
    if (resolvedGalleryId) {
      setSelectedGalleryImages(imagesByGallery[resolvedGalleryId] ?? []);
    } else {
      setSelectedGalleryImages([]);
    }
  }

  useEffect(() => {
    async function load() {
      try {
        const [me, micrositeContent] = await Promise.all([coupleGetMe(), coupleGetMicrositeContent(slug)]);
        if (!micrositeContent) return showStatus("Microsite not found", "error");
        setUser(me);
        setContent(micrositeContent);
        setAnnouncements(micrositeContent.announcements || []);
        setEvents(micrositeContent.events || []);
        setIsPublic(micrositeContent.microsite.is_public);
        setBrideName(micrositeContent.couple.bride_name || "");
        setGroomName(micrositeContent.couple.groom_name || "");
        setBrideImageUrl(micrositeContent.couple.bride_image_url || "");
        setGroomImageUrl(micrositeContent.couple.groom_image_url || "");
        setBrideImageFocusX(micrositeContent.couple.bride_image_focus_x ?? 50);
        setBrideImageFocusY(micrositeContent.couple.bride_image_focus_y ?? 50);
        setBrideImageZoom(micrositeContent.couple.bride_image_zoom ?? 100);
        setGroomImageFocusX(micrositeContent.couple.groom_image_focus_x ?? 50);
        setGroomImageFocusY(micrositeContent.couple.groom_image_focus_y ?? 50);
        setGroomImageZoom(micrositeContent.couple.groom_image_zoom ?? 100);
        setStoryText(micrositeContent.couple.story || "");
        setWeddingDateValue(micrositeContent.microsite.wedding_date ? micrositeContent.microsite.wedding_date.slice(0, 10) : "");
        setLocationText(micrositeContent.microsite.location || "");
        setCustomDomain(micrositeContent.microsite.custom_domain || "");
        setHeroImageUrl(micrositeContent.microsite.hero_image_url || "");
        setHeroVideoUrl(micrositeContent.microsite.hero_video_url || "");
        setBackgroundSongTitle(micrositeContent.microsite.background_song_title || "");
        setBackgroundSongUrl(micrositeContent.microsite.background_song_url || "");
        setQuoteTagline(micrositeContent.microsite.hero_title || "Two Hearts. One Journey.");
        setQuoteText(micrositeContent.microsite.hero_subtitle || "Two souls with but a single thought,\ntwo hearts that beat as one.");
        setShowFamilySection(micrositeContent.microsite.show_family_section ?? true);
        setShowFeaturedMomentsSection(micrositeContent.microsite.show_featured_moments_section ?? true);
        setShowGallerySection(micrositeContent.microsite.show_gallery_section ?? true);
        setShowLivePhotosSection(micrositeContent.microsite.show_live_photos_section ?? true);
        setShowGuestUploadSection(micrositeContent.microsite.show_guest_upload_section ?? true);
        setHomeSaveState("idle");
        setHomeSaveMessage("No unsaved changes.");
        setPreviewChangeSummaries([]);
        setRsvpEmailEnabled(micrositeContent.microsite.rsvp_email_notifications_enabled ?? true);
        setGuestRsvpConfirmationEnabled(micrositeContent.microsite.guest_rsvp_confirmation_enabled ?? false);
        setRsvpConfirmationSubject(micrositeContent.microsite.rsvp_confirmation_subject || "RSVP Confirmed");
        setRsvpConfirmationBody(
          micrositeContent.microsite.rsvp_confirmation_body ||
            "Thank you for your RSVP.\n\nWe're so happy you'll be joining us and look forward to celebrating with you."
        );
        setEventReminderEnabled(micrositeContent.microsite.event_reminder_enabled ?? false);
        setEventReminderSubject(micrositeContent.microsite.event_reminder_subject || "Reminder: {event_title}");
        setEventReminderBody(
          micrositeContent.microsite.event_reminder_body ||
            "This is a friendly reminder for {event_title}.\n\nWe can't wait to celebrate this special moment with you and look forward to seeing you there."
        );

        const [state, wishRows, rsvpRows] = await Promise.all([
          coupleGetInteractionState(micrositeContent.microsite.id, "couple"),
          coupleListWishes(micrositeContent.microsite.id, false),
          coupleListRsvps(micrositeContent.microsite.id),
        ]);
        setWishes(wishRows);
        setRsvps(rsvpRows);
        if (state.download_policy === "guests" || state.download_policy === "none" || state.download_policy === "couple_only") {
          setDownloadPolicy(state.download_policy);
        }
        const galleryRows = await coupleListGalleries(micrositeContent.microsite.id);
        const imagesByGallery = Object.fromEntries(
          await Promise.all(
            galleryRows.map(async (gallery) => [gallery.id, await coupleListImages(gallery.id, false)] as const)
          )
        );
        setGalleries(galleryRows);
        setGalleryImagesById(imagesByGallery);
        const initialGalleryId = galleryRows[0]?.id ?? null;
        setSelectedGalleryId(initialGalleryId);
        setSelectedGalleryImages(initialGalleryId ? (imagesByGallery[initialGalleryId] ?? []) : []);
      } catch (err) {
        const message = err instanceof Error ? err.message : "Failed to load dashboard";
        if (message.includes("401")) return router.replace(`/couple/login?next=/couple/${slug}/dashboard`);
        showStatus(message, "error");
      }
    }
    void load();
  }, [router, slug]);

  useEffect(() => {
    const interval = setInterval(() => {
      void coupleRefresh().catch(() => router.replace(`/couple/login?next=/couple/${slug}/dashboard`));
    }, 10 * 60 * 1000);
    return () => clearInterval(interval);
  }, [router, slug]);

  useEffect(() => {
    if (!selectedGalleryId) return;
    const cached = galleryImagesById[selectedGalleryId];
    if (cached) {
      setSelectedGalleryImages(cached);
      return;
    }
    void coupleListImages(selectedGalleryId, false)
      .then((images) => {
        setGalleryImagesById((current) => ({ ...current, [selectedGalleryId]: images }));
        setSelectedGalleryImages(images);
      })
      .catch(() => setSelectedGalleryImages([]));
  }, [galleryImagesById, selectedGalleryId]);

  useEffect(() => {
    if (!selectedGalleryId) {
      setGalleryReleases([]);
      return;
    }
    void coupleListGalleryReleases(selectedGalleryId)
      .then(setGalleryReleases)
      .catch(() => setGalleryReleases([]));
  }, [selectedGalleryId]);

  useEffect(() => {
    if (homeSaveState === "saving") {
      setHomeSaveMessage("Saving...");
      return;
    }
    if (homeSaveState === "error") {
      return;
    }
    if (hasUnsavedHomeChanges) {
      setHomeSaveState("idle");
      setHomeSaveMessage("Unsaved draft changes.");
      return;
    }
    setHomeSaveState("saved");
    setHomeSaveMessage("All changes saved.");
  }, [hasUnsavedHomeChanges, homeSaveState]);

  useEffect(() => {
    if (!hasUnsavedHomeChanges) return;
    const handleBeforeUnload = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", handleBeforeUnload);
    return () => window.removeEventListener("beforeunload", handleBeforeUnload);
  }, [hasUnsavedHomeChanges]);

  function toggleColumn(columnId: RsvpColumnId) {
    setSelectedColumnIds((current) => current.includes(columnId)
      ? (current.length === 1 ? current : current.filter((id) => id !== columnId))
      : [...current, columnId]);
  }

  async function saveHomeSettings() {
    try {
      const savedChangeSummaries = pendingHomeChangeSummaries;
      setHomeSaveState("saving");
      setHomeSaveMessage("Saving...");
      const updated = await coupleUpdateMicrositeContent(slug, homeDraftPayload);
      setContent(updated);
      setHomeSaveState("saved");
      setHomeSaveMessage("All changes saved.");
      setPreviewChangeSummaries(savedChangeSummaries);
      setHasPreviewChanges(true);
    } catch (err) {
      setHomeSaveState("error");
      const message = err instanceof Error ? err.message : "Failed to update microsite content";
      setHomeSaveMessage(message);
      showStatus(message, "error");
    }
  }

  async function handleStorySave(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    await saveHomeSettings();
  }

  async function handleNotificationSettingsSave(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setIsSavingNotificationSettings(true);
    try {
      const updated = await coupleUpdateMicrositeContent(slug, {
        rsvp_email_notifications_enabled: rsvpEmailEnabled,
        guest_rsvp_confirmation_enabled: guestRsvpConfirmationEnabled,
        event_reminder_enabled: eventReminderEnabled,
      });
      setContent(updated);
      showStatus("Notification settings updated.", "success");
    } catch (err) {
      showStatus(err instanceof Error ? err.message : "Failed to update notification settings", "error");
    } finally {
      setIsSavingNotificationSettings(false);
    }
  }

  async function handleNotificationTemplateSave(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setIsSavingNotificationTemplates(true);
    try {
      const updated = await coupleUpdateMicrositeContent(slug, {
        rsvp_confirmation_subject: rsvpConfirmationSubject,
        rsvp_confirmation_body: rsvpConfirmationBody,
        event_reminder_subject: eventReminderSubject,
        event_reminder_body: eventReminderBody,
      });
      setContent(updated);
      showStatus("Email templates updated.", "success");
    } catch (err) {
      showStatus(err instanceof Error ? err.message : "Failed to update email templates", "error");
    } finally {
      setIsSavingNotificationTemplates(false);
    }
  }

  async function copyTemplateToken(token: string) {
    try {
      await navigator.clipboard.writeText(token);
      showStatus(`Copied ${token}`, "success");
    } catch {
      showStatus(`Copy failed for ${token}`, "error");
    }
  }

  async function copyMicrositeUrl() {
    try {
      await navigator.clipboard.writeText(micrositeUrl);
      showStatus("Microsite link copied.", "success");
    } catch {
      showStatus("Failed to copy microsite link.", "error");
    }
  }

  function jumpToHomeSection(sectionId: HomeSectionId) {
    setActiveTab("home");
    if (sectionId === "couple-content-editor") {
      setActiveEditorFocus("essentials");
    }
    requestAnimationFrame(() => {
      document.getElementById(sectionId)?.scrollIntoView({ behavior: "smooth", block: "start" });
    });
  }

  function refreshMicrositePreview() {
    if (hasUnsavedHomeChanges) {
      showStatus("Save microsite changes before refreshing the preview.", "error");
      return;
    }
    setPreviewVersion((current) => current + 1);
    setHasPreviewChanges(false);
  }

  async function handleDownloadPolicyChange(nextValue: "guests" | "none" | "couple_only") {
    try {
      await coupleSetDownloadPolicy(micrositeId ?? 0, nextValue);
      setDownloadPolicy(nextValue);
      showStatus("Download permissions updated.", "success");
    } catch (err) {
      showStatus(err instanceof Error ? err.message : "Failed to update download policy", "error");
    }
  }

  async function handleUploadIntroImage(target: "groom" | "bride", file: File | null) {
    if (!file) return;
    const setUploading = target === "groom" ? setIsUploadingGroomImage : setIsUploadingBrideImage;
    const setImageUrl = target === "groom" ? setGroomImageUrl : setBrideImageUrl;
    try {
      setUploading(true);
      const result = await coupleUploadAsset(file, { micrositeId: micrositeId ?? undefined });
      setImageUrl(result.url);
      setStatus(`${target === "groom" ? "Groom" : "Bride"} image uploaded.`);
    } catch (err) {
      setStatus(err instanceof Error ? err.message : "Failed to upload image");
    } finally {
      setUploading(false);
    }
  }

  async function handleUploadHeroMedia(file: File | null) {
    if (!file) return;
    try {
      setIsUploadingHeroMedia(true);
      const result = await coupleUploadAsset(file, { micrositeId: micrositeId ?? undefined });
      if (file.type.startsWith("video/")) {
        setHeroVideoUrl(result.url);
      } else {
        setHeroImageUrl(result.url);
      }
      setStatus("Hero media uploaded.");
    } catch (err) {
      setStatus(err instanceof Error ? err.message : "Failed to upload hero media");
    } finally {
      setIsUploadingHeroMedia(false);
    }
  }

  async function handleUploadSong(file: File | null) {
    if (!file) return;
    try {
      setIsUploadingSong(true);
      const result = await coupleUploadAsset(file, { micrositeId: micrositeId ?? undefined });
      setBackgroundSongUrl(result.url);
      if (!backgroundSongTitle.trim()) {
        setBackgroundSongTitle(file.name.replace(/\.[^.]+$/, "").replace(/[_-]+/g, " ").trim());
      }
      setStatus("Background song uploaded.");
    } catch (err) {
      setStatus(err instanceof Error ? err.message : "Failed to upload song");
    } finally {
      setIsUploadingSong(false);
    }
  }

  async function handleCreateGallery(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!micrositeId) return;
    setIsCreatingGallery(true);
    try {
      const created = await coupleCreateGallery({ microsite_id: micrositeId, title: galleryTitle, is_public: true });
      setGalleryTitle("");
      await refreshGalleryData(created.id);
      setActiveTab("gallery");
      showStatus("Gallery created.", "success");
    } catch (err) {
      showStatus(err instanceof Error ? err.message : "Failed to create gallery", "error");
    } finally {
      setIsCreatingGallery(false);
    }
  }

  async function handleAnnouncement(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!micrositeId) return;
    setIsPostingAnnouncement(true);
    try {
      const created = await couplePostAnnouncement({
        microsite_id: micrositeId,
        title: announcementTitle,
        body: announcementBody,
      });
      setAnnouncements((current) => [created, ...current]);
      setAnnouncementTitle("");
      setAnnouncementBody("");
      showStatus("Announcement posted.", "success");
    } catch (err) {
      showStatus(err instanceof Error ? err.message : "Failed to post announcement", "error");
    } finally {
      setIsPostingAnnouncement(false);
    }
  }

  async function handleCreateEvent(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!micrositeId) return;
    const startsAt = combineDateAndTime(eventDate, eventTime);
    const computedMapUrl = eventMapUrl.trim() || buildMapUrl(eventAddress, eventVenue) || null;
    try {
      if (editingEventId) {
        const updated = await coupleUpdateEvent(editingEventId, {
          title: eventTitle,
          event_type: eventType,
          body: eventBody,
          starts_at: startsAt,
          venue: eventVenue || null,
          address: eventAddress || null,
          dress_code: eventDressCode || null,
          map_url: computedMapUrl,
          cover_image_url: eventCoverImageUrl || null,
        });
        setEvents((current) => current
          .map((row) => (row.id === editingEventId ? updated : row))
          .sort((a, b) => (a.starts_at || "").localeCompare(b.starts_at || "")));
        setStatus("Event updated.");
      } else {
        const created = await coupleCreateEvent({
          microsite_id: micrositeId,
          title: eventTitle,
          event_type: eventType,
          body: eventBody,
          starts_at: startsAt,
          venue: eventVenue || null,
          address: eventAddress || null,
          dress_code: eventDressCode || null,
          map_url: computedMapUrl,
          cover_image_url: eventCoverImageUrl || null,
        });
        setEvents((current) => [...current, created].sort((a, b) => (a.starts_at || "").localeCompare(b.starts_at || "")));
        setStatus("Event created.");
      }
      resetEventForm();
    } catch (err) {
      setStatus(err instanceof Error ? err.message : `Failed to ${editingEventId ? "update" : "create"} event`);
    }
  }

  function resetEventForm() {
    setEditingEventId(null);
    setEventTitle("");
    setEventType("wedding");
    setEventBody("");
    setEventDate("");
    setEventTime("");
    setEventVenue("");
    setEventAddress("");
    setEventDressCode("");
    setEventMapUrl("");
    setEventCoverImageUrl("");
  }

  function handleEditEvent(event: ApiEvent) {
    const { date, time } = splitDateAndTime(event.starts_at);
    setEditingEventId(event.id);
    setEventTitle(event.title);
    setEventType(event.event_type);
    setEventBody(event.body);
    setEventDate(date);
    setEventTime(time);
    setEventVenue(event.venue || "");
    setEventAddress(event.address || "");
    setEventDressCode(event.dress_code || "");
    setEventMapUrl(event.map_url || "");
    setEventCoverImageUrl(event.cover_image_url || "");
    setActiveTab("events");
    setStatus(`Editing ${event.title}.`);
  }

  async function handleUploadEventImage(file: File | null) {
    if (!file) return;
    try {
      setIsUploadingEventImage(true);
      const result = await coupleUploadAsset(file, { micrositeId: micrositeId ?? undefined });
      setEventCoverImageUrl(result.url);
      setStatus("Event image uploaded.");
    } catch (err) {
      setStatus(err instanceof Error ? err.message : "Failed to upload event image");
    } finally {
      setIsUploadingEventImage(false);
    }
  }

  async function handleSendReminder(eventId: number) {
    if (!eventReminderEnabled) {
      showStatus("Enable reminder notifications in the Notifications tab before sending reminders.", "error");
      return;
    }
    if (hasUnsavedNotificationSettings || hasUnsavedNotificationTemplates) {
      showStatus("Save notification settings and templates before sending reminders so guests receive the intended email.", "error");
      return;
    }
    try {
      const result = await coupleSendEventReminder(eventId);
      setStatus(`Reminder queued for ${result.sent_count} guest(s).`);
      if (micrositeId) {
        const updated = await coupleGetMicrositeContent(slug);
        if (updated) setEvents(updated.events || []);
      }
    } catch (err) {
      setStatus(err instanceof Error ? err.message : "Failed to send reminders");
    }
  }

  async function handleScheduleReminder(eventId: number, startsAt: string | null) {
    if (!eventReminderEnabled) {
      showStatus("Enable reminder notifications in the Notifications tab before scheduling reminders.", "error");
      return;
    }
    if (hasUnsavedNotificationSettings || hasUnsavedNotificationTemplates) {
      showStatus("Save notification settings and templates before scheduling reminders so guests receive the intended email.", "error");
      return;
    }
    try {
      const scheduledFor = startsAt
        ? new Date(new Date(startsAt).getTime() - 24 * 60 * 60 * 1000).toISOString()
        : null;
      const result = await coupleScheduleEventReminder(eventId, scheduledFor);
      setStatus(`Reminder schedule queued for ${result.sent_count} guests.`);
      if (micrositeId) {
        const updated = await coupleGetMicrositeContent(slug);
        if (updated) setEvents(updated.events || []);
      }
    } catch (err) {
      setStatus(err instanceof Error ? err.message : "Failed to schedule reminder");
    }
  }

  async function handleDeleteEvent(eventId: number) {
    try {
      await coupleDeleteEvent(eventId);
      setEvents((current) => current.filter((event) => event.id !== eventId));
      if (editingEventId === eventId) {
        resetEventForm();
      }
      setStatus("Event removed.");
    } catch (err) {
      setStatus(err instanceof Error ? err.message : "Failed to remove event");
    }
  }

  async function handleVisibilityUpdate(nextValue: boolean) {
    try {
      await coupleUpdateMicrositeVisibility(slug, nextValue);
      setIsPublic(nextValue);
      showStatus(`Microsite is now ${nextValue ? "public" : "private"}.`, "success");
    } catch (err) {
      showStatus(err instanceof Error ? err.message : "Failed to update visibility", "error");
    }
  }

  async function handleUploadPhoto(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selectedGalleryId || !selectedFile) return;
    try {
      await coupleUploadImage({ gallery_id: selectedGalleryId, file: selectedFile });
      setSelectedFile(null);
      await refreshGalleryData(selectedGalleryId);
      setStatus("Photo uploaded.");
    } catch (err) {
      setStatus(err instanceof Error ? err.message : "Photo upload failed");
    }
  }

  async function handleApprovalChange(image: ApiImage, isApproved: boolean) {
    try {
      await coupleUpdateImageLabels(image.id, { is_approved: isApproved });
      await refreshGalleryData(selectedGalleryId);
      setStatus(isApproved ? "Photo approved." : "Photo moved to pending.");
    } catch (err) {
      setStatus(err instanceof Error ? err.message : "Failed to update approval");
    }
  }

  async function handleToggleFavorite(image: ApiImage) {
    try {
      const updated = await coupleUpdateImageLabels(image.id, { is_favorite: !image.is_favorite });
      setSelectedGalleryImages((current) => current.map((row) => row.id === updated.id ? updated : row));
    } catch (err) {
      setStatus(err instanceof Error ? err.message : "Failed to update favorite");
    }
  }

  async function handleToggleFamily(image: ApiImage) {
    try {
      const updated = await coupleUpdateImageLabels(image.id, { is_family: !image.is_family });
      setSelectedGalleryImages((current) => current.map((row) => row.id === updated.id ? updated : row));
    } catch (err) {
      setStatus(err instanceof Error ? err.message : "Failed to update family flag");
    }
  }

  async function handleDeleteImage(imageId: number) {
    try {
      await coupleDeleteImage(imageId);
      await refreshGalleryData(selectedGalleryId);
      setStatus("Image removed.");
    } catch (err) {
      setStatus(err instanceof Error ? err.message : "Failed to remove image");
    }
  }

  async function handleWishApprove(wishId: number) {
    try {
      const updated = await coupleApproveWish(wishId);
      setWishes((current) => current.map((wish) => wish.id === wishId ? updated : wish));
    } catch (err) {
      setStatus(err instanceof Error ? err.message : "Failed to approve wish");
    }
  }

  async function handleWishDelete(wishId: number) {
    try {
      await coupleDeleteWish(wishId);
      setWishes((current) => current.filter((wish) => wish.id !== wishId));
    } catch (err) {
      setStatus(err instanceof Error ? err.message : "Failed to delete wish");
    }
  }

  async function handleLogout() {
    await coupleLogout();
    router.push("/couple/login");
  }

  async function handleChangePassword(currentPassword: string, newPassword: string) {
    return coupleChangePassword(currentPassword, newPassword);
  }

  function handleExportCsv() {
    const blob = new Blob([buildCsv(rsvpSummaryRows, visibleColumns)], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `rsvp-${slug}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  }

  function renderThumb(image: ApiImage) {
    return (
      <img
        src={resolveAssetUrl(image.cdn_url)}
        alt={image.original_filename}
        className="w-20 h-20 rounded-md object-cover border border-white/10"
        onError={(event) => {
          const current = event.currentTarget;
          if (current.dataset.fallbackApplied === "1") return;
          const fallback = getLocalUploadFallbackUrl(image.cdn_url);
          if (!fallback) return;
          current.dataset.fallbackApplied = "1";
          current.onerror = null;
          current.src = fallback;
        }}
      />
    );
  }

  function renderIntroPreview(
    label: string,
    imageUrl: string,
    focusX: number,
    focusY: number,
    zoom: number,
    controls: ReactNode
  ) {
    return (
      <div className="space-y-3">
        <article className="group mx-auto w-full max-w-[280px] border border-[var(--border)] rounded-xl p-4 bg-[var(--card)] text-center space-y-3">
          <p className="text-xs uppercase tracking-[0.16em] text-white/55 text-left">{label} frame preview</p>
          <div className="mx-auto h-72 w-full max-w-[252px] overflow-hidden rounded-lg border border-white/10 bg-black/20">
            {imageUrl ? (
              <img
                src={resolveAssetUrl(imageUrl)}
                alt={`${label} preview`}
                className="h-full w-full object-cover"
                style={{
                  objectPosition: `${focusX}% ${focusY}%`,
                  transform: `scale(${zoom / 100})`,
                }}
              />
            ) : (
              <div className="flex h-full items-center justify-center text-sm text-white/40">Upload an image first</div>
            )}
          </div>
          <p className="text-sm uppercase tracking-[0.14em] text-white/55">
            {label.toLowerCase().includes("groom") ? "The Groom" : "The Bride"}
          </p>
          <h3 className="text-2xl font-serif text-white/90 opacity-90">
            {label.toLowerCase().includes("groom") ? groomName || "Groom Name" : brideName || "Bride Name"}
          </h3>
        </article>
        <div className="rounded-xl border border-white/10 bg-[var(--surface)] p-4">
          {controls}
        </div>
      </div>
    );
  }

  function renderGalleryFolder(gallery: ApiGallery) {
    const galleryImages = galleryImagesById[gallery.id] ?? [];
    const previewImages = galleryImages.slice(0, 3);
    const isSelected = selectedGalleryId === gallery.id;
    const galleryHref = `/couple/${slug}/dashboard/gallery/${gallery.id}`;

    return (
      <div
        key={gallery.id}
        className={`rounded-[24px] border p-4 text-left transition-colors ${
          isSelected
            ? "border-[rgba(212,175,55,0.4)] bg-[rgba(212,175,55,0.08)]"
            : "border-[var(--border)] bg-[var(--card)] hover:border-white/25"
        }`}
      >
        <button type="button" onClick={() => setSelectedGalleryId(gallery.id)} className="w-full text-left">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl border border-[rgba(212,175,55,0.35)] bg-[rgba(212,175,55,0.08)] text-[var(--gold)]">
              <Folder size={20} />
            </div>
            <div className="min-w-0">
              <h3 className="truncate text-lg font-medium text-white">{gallery.title}</h3>
              <p className="text-xs uppercase tracking-[0.16em] text-white/50">
                {galleryImages.length} photo{galleryImages.length === 1 ? "" : "s"}
              </p>
            </div>
          </div>
        </button>
        <div className="mt-4 grid grid-cols-2 gap-3">
          {[0, 1, 2].map((index) => {
            const image = previewImages[index];
            if (!image) {
              return (
                <div
                  key={`${gallery.id}-empty-${index}`}
                  className="aspect-[4/5] rounded-xl border border-dashed border-white/15 bg-white/[0.03]"
                />
              );
            }
            return (
              <img
                key={image.id}
                src={resolveAssetUrl(image.cdn_url)}
                alt={image.original_filename}
                className="aspect-[4/5] w-full rounded-xl object-cover border border-white/10"
                onError={(event) => {
                  const current = event.currentTarget;
                  if (current.dataset.fallbackApplied === "1") return;
                  const fallback = getLocalUploadFallbackUrl(image.cdn_url);
                  if (!fallback) return;
                  current.dataset.fallbackApplied = "1";
                  current.onerror = null;
                  current.src = fallback;
                }}
              />
            );
          })}
            <button
              type="button"
              onClick={() => router.push(galleryHref)}
              className="flex aspect-[4/5] flex-col items-center justify-center rounded-xl border border-dashed border-[rgba(212,175,55,0.35)] bg-[rgba(212,175,55,0.08)] p-4 text-center"
            >
              <span className="text-xs uppercase tracking-[0.18em] text-[var(--gold)]">View more</span>
              <ArrowRight size={18} className="mt-3 text-white/80" />
            </button>
          </div>
      </div>
    );
  }

  return (
    <main className="min-h-screen bg-[var(--background)] text-white px-6 py-8 md:px-12">
      <div className="max-w-6xl mx-auto space-y-8">
        <header className="border border-[var(--border)] rounded-xl p-5 bg-[var(--card)] space-y-5">
          <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
            <div>
              <p className="text-xs uppercase tracking-[0.16em] text-white/50">Couple Portal</p>
              <h1 className="text-3xl font-serif mt-1">{content ? content.couple_display_name : slug}</h1>
              <p className="text-sm text-white/60 mt-1">Logged in as {user?.full_name || "loading..."} ({user?.role || "unknown"})</p>
            </div>
            <div className="flex flex-wrap gap-3">
              <a href={micrositeUrl} target="_blank" rel="noreferrer">
                <Button variant="outline" type="button">Preview Microsite</Button>
              </a>
                <PortalSettingsMenu onChangePassword={handleChangePassword} onLogout={handleLogout} />
              </div>
          </div>
          <div className="flex flex-col gap-3 md:flex-row md:flex-wrap md:items-end">
            {TAB_GROUPS.map((group, groupIndex) => (
              <div key={group.label || `group-${groupIndex}`} className="flex flex-col gap-2">
                {group.label ? <p className="text-[11px] uppercase tracking-[0.18em] text-white/45">{group.label}</p> : null}
                <div className="flex flex-wrap gap-2">
                  {group.items.map((tab) => (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setActiveTab(tab.id)}
                      className={`rounded-full border px-4 py-2 text-sm uppercase tracking-[0.16em] ${
                        activeTab === tab.id
                          ? "border-[rgba(212,175,55,0.55)] bg-[rgba(212,175,55,0.16)] text-white"
                          : "border-white/15 bg-[var(--surface)] text-white/70"
                      }`}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </header>

        {status ? (
          <div
            className={`rounded-lg px-4 py-3 text-sm ${
              statusTone === "success"
                ? "border border-emerald-400/25 bg-emerald-500/10 text-emerald-100"
                : statusTone === "error"
                  ? "border border-rose-400/25 bg-rose-500/10 text-rose-100"
                  : "border border-[var(--border)] bg-[var(--surface)] text-white/80"
            }`}
          >
            {status}
          </div>
        ) : null}
        <section className="border border-[var(--border)] rounded-xl bg-[var(--card)] p-5 space-y-4">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
            <div>
              <p className="text-xs uppercase tracking-[0.18em] text-white/45">Guest View Now</p>
              <h2 className="mt-1 text-xl font-serif">What Guests See Now</h2>
              <p className="mt-2 max-w-2xl text-sm leading-6 text-white/60">
                This is the live contract for access, saved content, gallery reachability, uploads, and downloads before anyone shares the link again.
              </p>
            </div>
            <a href={micrositeUrl} target="_blank" rel="noreferrer">
              <Button type="button" variant="outline" className="inline-flex items-center gap-2">
                <Eye size={15} /> Open Live Site
              </Button>
            </a>
          </div>
          <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
            {guestViewCards.map((card) => (
              <article
                key={card.label}
                className={`rounded-xl border p-4 ${
                  card.tone === "ready"
                    ? "border-emerald-300/20 bg-emerald-500/8"
                    : card.tone === "blocked"
                      ? "border-rose-300/25 bg-rose-500/10"
                      : "border-amber-300/25 bg-amber-500/10"
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <p className="text-xs uppercase tracking-[0.13em] text-white/45">{card.label}</p>
                  {card.tone === "ready" ? <CheckCircle2 size={16} className="text-emerald-200" /> : <AlertTriangle size={16} className="text-amber-200" />}
                </div>
                <p className="mt-3 text-base font-medium text-white/92">{card.value}</p>
                <p className="mt-2 text-sm leading-5 text-white/58">{card.detail}</p>
              </article>
            ))}
          </div>
        </section>
        <section className="border border-[var(--border)] rounded-xl bg-[var(--card)] p-5 space-y-4">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
            <div>
              <p className="text-xs uppercase tracking-[0.18em] text-white/45">Launch Readiness</p>
              <h2 className="mt-1 text-xl font-serif">What Needs Attention Now</h2>
              <p className="mt-2 text-sm text-white/60">
                {nextCouplePriority
                  ? nextCouplePriority.detail
                  : "Core couple workflow signals look ready from this dashboard."}
              </p>
            </div>
            <div className="rounded-xl border border-[rgba(212,175,55,0.25)] bg-[rgba(212,175,55,0.08)] px-4 py-3 text-sm text-white/85">
              {completedCoupleReadiness} of {coupleReadiness.length} ready
            </div>
          </div>
          <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-5">
            {coupleReadiness.map((item) => (
              <button
                key={item.label}
                type="button"
                onClick={() => setActiveTab(item.tab)}
                className={`rounded-xl border p-3 text-left transition-colors ${
                  item.done
                    ? "border-emerald-300/20 bg-emerald-500/8"
                    : "border-white/10 bg-[var(--surface)] hover:border-[rgba(212,175,55,0.35)]"
                }`}
              >
                <p className="text-xs uppercase tracking-[0.13em] text-white/45">{item.label}</p>
                <p className={`mt-2 text-sm font-medium ${item.done ? "text-emerald-100" : "text-white/85"}`}>
                  {item.done ? "Ready" : "Needs review"}
                </p>
                <p className="mt-2 text-xs leading-5 text-white/55">{item.detail}</p>
              </button>
            ))}
          </div>
        </section>
        {activeTab === "home" ? (
          <div className="space-y-6">
            <section className="border border-[var(--border)] rounded-xl bg-[var(--card)] p-5 space-y-4">
              <div className="flex flex-col gap-2 md:flex-row md:items-end md:justify-between">
                <div>
                  <p className="text-xs uppercase tracking-[0.18em] text-white/45">Control Center</p>
                  <h2 className="mt-1 text-xl font-serif">Run The Microsite From Here</h2>
                </div>
                <p className="max-w-xl text-sm leading-6 text-white/58">
                  Start with the lane that matches today&apos;s job, then jump directly to the controls below.
                </p>
              </div>
              <div className="grid gap-3 lg:grid-cols-3">
                {homeWorkflowLanes.map((lane) => (
                  <article key={lane.label} className="rounded-xl border border-white/10 bg-[var(--surface)] p-4">
                    <p className="text-xs uppercase tracking-[0.14em] text-white/45">{lane.label}</p>
                    <p className="mt-2 text-lg font-medium text-white/90">{lane.status}</p>
                    <p className="mt-2 min-h-10 text-sm leading-5 text-white/58">{lane.detail}</p>
                    <div className="mt-4 flex flex-wrap gap-2">
                      {lane.actions.map((action) => (
                        <button
                          key={action.label}
                          type="button"
                          onClick={() => {
                            if ("section" in action) {
                              jumpToHomeSection(action.section);
                            } else {
                              setActiveTab(action.tab);
                            }
                          }}
                          className="inline-flex items-center gap-2 rounded-full border border-[rgba(212,175,55,0.32)] px-3 py-2 text-xs uppercase tracking-[0.12em] text-[var(--gold)] transition hover:bg-[rgba(212,175,55,0.08)]"
                        >
                          {action.label}
                          <ArrowRight size={13} />
                        </button>
                      ))}
                    </div>
                  </article>
                ))}
              </div>
            </section>

            <section id="couple-dashboard-overview" className="scroll-mt-8 space-y-3">
              <div>
                <p className="text-xs uppercase tracking-[0.18em] text-white/45">Dashboard Stats</p>
                <h2 className="mt-1 text-xl font-serif">Microsite Overview</h2>
              </div>
              <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
                <article className="border border-[var(--border)] rounded-xl p-4 bg-[var(--card)]">
                  <p className="text-xs uppercase tracking-[0.14em] text-white/50">RSVP Total</p>
                  <p className="text-3xl font-serif mt-2">{rsvpMetrics.total}</p>
                </article>
                <article className="border border-[var(--border)] rounded-xl p-4 bg-[var(--card)]">
                  <p className="text-xs uppercase tracking-[0.14em] text-white/50">Attending</p>
                  <p className="text-3xl font-serif mt-2">{rsvpMetrics.attending}</p>
                </article>
                <article className="border border-[var(--border)] rounded-xl p-4 bg-[var(--card)]">
                  <p className="text-xs uppercase tracking-[0.14em] text-white/50">Photos Uploaded</p>
                  <p className="text-3xl font-serif mt-2">{uploadedPhotoCount}</p>
                </article>
                <article className="border border-[var(--border)] rounded-xl p-4 bg-[var(--card)]">
                  <p className="text-xs uppercase tracking-[0.14em] text-white/50">Wishes Received</p>
                  <p className="text-3xl font-serif mt-2">{wishes.length}</p>
                </article>
              </div>
            </section>

            <section className="grid grid-cols-1 gap-6 xl:grid-cols-[minmax(0,1.6fr),minmax(320px,0.9fr)]">
              <form id="couple-content-editor" onSubmit={handleStorySave} className="scroll-mt-8 border border-[var(--border)] rounded-xl p-5 bg-[var(--card)] space-y-6">
                <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
                  <div>
                    <p className="text-xs uppercase tracking-[0.18em] text-white/45">Site Settings</p>
                    <h2 className="mt-1 text-xl font-serif">Microsite Editor</h2>
                    <p className="mt-2 max-w-xl text-sm leading-6 text-white/58">
                      Pick one editing focus at a time. Everything still saves together, but the form only shows the controls needed for the current job.
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="text-xs uppercase tracking-[0.16em] text-white/45">
                      {homeSaveState === "saving" ? "Saving..." : homeSaveState === "saved" ? "Saved" : homeSaveState === "error" ? "Save issue" : "Draft"}
                    </p>
                    <p className="text-sm text-white/65">{homeSaveMessage}</p>
                  </div>
                </div>

                <div className="grid gap-3 md:grid-cols-3">
                  {EDITOR_FOCUS_OPTIONS.map((option) => (
                    <button
                      key={option.id}
                      type="button"
                      onClick={() => setActiveEditorFocus(option.id)}
                      className={`rounded-xl border p-4 text-left transition ${
                        activeEditorFocus === option.id
                          ? "border-[rgba(212,175,55,0.55)] bg-[rgba(212,175,55,0.14)]"
                          : "border-white/10 bg-[var(--surface)] hover:border-[rgba(212,175,55,0.35)]"
                      }`}
                    >
                      <p className="text-sm font-medium text-white/90">{option.label}</p>
                      <p className="mt-2 min-h-10 text-xs leading-5 text-white/55">{option.description}</p>
                    </button>
                  ))}
                </div>

                <div className="rounded-xl border border-white/10 bg-[var(--surface)] px-4 py-3 text-sm leading-6 text-white/68">
                  {activeEditorFocus === "essentials"
                    ? "You are editing the primary content guests read first: names, wedding details, story, and hero text."
                    : activeEditorFocus === "media"
                      ? "You are editing visual and audio assets. Save changes before refreshing the preview."
                      : "You are editing settings that affect routing and which public sections guests can see."}
                </div>

                {hasUnsavedHomeChanges ? (
                  <div className="rounded-xl border border-amber-300/25 bg-amber-500/10 p-4 space-y-3">
                    <div className="flex items-start gap-3">
                      <AlertTriangle size={18} className="mt-0.5 shrink-0 text-amber-200" />
                      <div>
                        <p className="text-sm font-medium text-white/92">Unsaved Change Summary</p>
                        <p className="mt-1 text-sm leading-6 text-white/65">
                          Guests still see the saved version. After you save, refresh the preview before sharing the live link.
                        </p>
                      </div>
                    </div>
                    <div className="grid gap-2 md:grid-cols-2">
                      {(pendingHomeChangeSummaries.length ? pendingHomeChangeSummaries : [{
                        label: "Microsite content",
                        before: "Saved version",
                        after: "Current draft",
                        impact: "Review the draft and save only when it is ready for guests.",
                        tone: "risk" as const,
                      }]).slice(0, 4).map((change) => (
                        <div
                          key={`${change.label}-${change.after}`}
                          className={`rounded-lg border px-3 py-2 ${
                            change.tone === "risk"
                              ? "border-amber-300/20 bg-black/20"
                              : "border-white/10 bg-black/15"
                          }`}
                        >
                          <p className="text-xs uppercase tracking-[0.12em] text-white/45">{change.label}</p>
                          <p className="mt-1 text-sm text-white/78">{change.after}</p>
                          <p className="mt-1 text-xs leading-5 text-white/52">{change.impact}</p>
                        </div>
                      ))}
                    </div>
                  </div>
                ) : null}

                <section className={`space-y-3 ${activeEditorFocus === "essentials" ? "" : "hidden"}`}>
                  <div>
                    <h3 className="text-lg font-serif text-white/90">Couple Information</h3>
                    <p className="text-sm text-white/55">Update names shown across the microsite.</p>
                  </div>
                  <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                    <label className="block text-sm text-white/80 space-y-1">
                      <span>Groom Name</span>
                      <input value={groomName} onChange={(event) => setGroomName(event.target.value)} className="w-full rounded-md bg-[var(--surface)] border border-white/20 px-3 py-2" />
                    </label>
                    <label className="block text-sm text-white/80 space-y-1">
                      <span>Bride Name</span>
                      <input value={brideName} onChange={(event) => setBrideName(event.target.value)} className="w-full rounded-md bg-[var(--surface)] border border-white/20 px-3 py-2" />
                    </label>
                  </div>
                </section>

                <section className={`space-y-3 ${activeEditorFocus === "advanced" ? "" : "hidden"}`}>
                  <div>
                    <h3 className="text-lg font-serif text-white/90">Custom Domain</h3>
                    <p className="text-sm text-white/55">Optional. Point your wedding domain to Fotryx and we will serve this microsite from that host.</p>
                  </div>
                  <label className="block text-sm text-white/80 space-y-1">
                    <span>Wedding Domain</span>
                    <input
                      value={customDomain}
                      onChange={(event) => setCustomDomain(event.target.value)}
                      className="w-full rounded-md bg-[var(--surface)] border border-white/20 px-3 py-2"
                      placeholder="wedding.yourdomain.com"
                    />
                  </label>
                </section>

                <section className={`space-y-3 ${activeEditorFocus === "media" ? "" : "hidden"}`}>
                  <div>
                    <h3 className="text-lg font-serif text-white/90">Photos</h3>
                    <p className="text-sm text-white/55">Upload portraits and fine-tune the crop for the introduction section.</p>
                  </div>
                  <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                    <label className="block text-sm text-white/80 space-y-1">
                      <span>Groom Photo</span>
                      <div className="rounded-md border border-white/10 bg-[var(--surface)] px-3 py-2 text-sm text-white/60">
                        {groomImageUrl ? "Custom photo uploaded" : "Using default/previous photo"}
                      </div>
                      <input type="file" accept=".jpg,.jpeg,.png,.webp" onChange={(event) => void handleUploadIntroImage("groom", event.target.files?.[0] || null)} className="w-full rounded-md bg-[var(--surface)] border border-white/20 px-3 py-2" disabled={isUploadingGroomImage} />
                    </label>
                    <label className="block text-sm text-white/80 space-y-1">
                      <span>Bride Photo</span>
                      <div className="rounded-md border border-white/10 bg-[var(--surface)] px-3 py-2 text-sm text-white/60">
                        {brideImageUrl ? "Custom photo uploaded" : "Using default/previous photo"}
                      </div>
                      <input type="file" accept=".jpg,.jpeg,.png,.webp" onChange={(event) => void handleUploadIntroImage("bride", event.target.files?.[0] || null)} className="w-full rounded-md bg-[var(--surface)] border border-white/20 px-3 py-2" disabled={isUploadingBrideImage} />
                    </label>
                  </div>
                </section>

                <section className={`space-y-3 ${activeEditorFocus === "media" ? "" : "hidden"}`}>
                  <div>
                    <h3 className="text-lg font-serif text-white/90">Hero Background</h3>
                    <p className="text-sm text-white/55">Power the cinematic hero section with a background image or video.</p>
                  </div>
                  <div className="grid grid-cols-1 gap-4">
                    <label className="block text-sm text-white/80 space-y-1">
                      <span>Hero Background Image</span>
                      <div className="rounded-md border border-white/10 bg-[var(--surface)] px-3 py-2 text-sm text-white/60">
                        {heroImageUrl ? "Custom background image uploaded" : "Using default background image"}
                      </div>
                    </label>
                    <label className="block text-sm text-white/80 space-y-1">
                      <span>Hero Background Video</span>
                      <div className="rounded-md border border-white/10 bg-[var(--surface)] px-3 py-2 text-sm text-white/60">
                        {heroVideoUrl ? "Custom background video uploaded" : "Using default background video"}
                      </div>
                    </label>
                    <label className="block text-sm text-white/80 space-y-1">
                      <span>Upload Hero Image or Video</span>
                      <input type="file" accept=".jpg,.jpeg,.png,.webp,.mp4,.webm" onChange={(event) => void handleUploadHeroMedia(event.target.files?.[0] || null)} className="w-full rounded-md bg-[var(--surface)] border border-white/20 px-3 py-2" disabled={isUploadingHeroMedia} />
                    </label>
                  </div>
                </section>

                <section className={`space-y-3 ${activeEditorFocus === "media" ? "" : "hidden"}`}>
                  <div>
                    <h3 className="text-lg font-serif text-white/90">Background Song</h3>
                    <p className="text-sm text-white/55">Optional. If a song is added, guests can play it from the microsite.</p>
                  </div>
                  <label className="block text-sm text-white/80 space-y-1">
                    <span>Song Title</span>
                    <input
                      value={backgroundSongTitle}
                      onChange={(event) => setBackgroundSongTitle(event.target.value)}
                      className="w-full rounded-md bg-[var(--surface)] border border-white/20 px-3 py-2"
                      placeholder="Perfect"
                    />
                  </label>
                  <label className="block text-sm text-white/80 space-y-1">
                    <span>Song URL</span>
                    <input
                      value={backgroundSongUrl}
                      onChange={(event) => setBackgroundSongUrl(event.target.value)}
                      className="w-full rounded-md bg-[var(--surface)] border border-white/20 px-3 py-2"
                      placeholder="Upload an audio file or paste a direct link"
                    />
                  </label>
                  <div className="flex flex-wrap items-center gap-3">
                    <label className="inline-flex cursor-pointer items-center">
                      <input
                        type="file"
                        accept=".mp3,.wav,.m4a,.aac,.ogg,audio/*"
                        className="hidden"
                        onChange={(event) => void handleUploadSong(event.target.files?.[0] || null)}
                      />
                      <span className="rounded-full border border-[rgba(212,175,55,0.45)] px-5 py-3 text-sm uppercase tracking-[0.12em] text-white transition hover:bg-[rgba(212,175,55,0.12)]">
                        {isUploadingSong ? "Uploading Song..." : "Upload Song"}
                      </span>
                    </label>
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => {
                        setBackgroundSongTitle("");
                        setBackgroundSongUrl("");
                      }}
                    >
                      Clear Song
                    </Button>
                  </div>
                </section>

                <section className={`space-y-3 ${activeEditorFocus === "media" ? "" : "hidden"}`}>
                  <div>
                    <h3 className="text-lg font-serif text-white/90">Position Controls</h3>
                    <p className="text-sm text-white/55">Adjust each portrait to frame faces correctly on desktop and mobile.</p>
                  </div>
                  <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
                    {renderIntroPreview(
                      "Groom Photo",
                      groomImageUrl,
                      groomImageFocusX,
                      groomImageFocusY,
                      groomImageZoom,
                      <div className="space-y-4">
                        <label className="block text-sm text-white/75">
                          <span>Horizontal Position</span>
                          <span className="ml-2 text-white/45">{groomImageFocusX}%</span>
                          <input
                            type="range"
                            min="0"
                            max="100"
                            value={groomImageFocusX}
                            onChange={(event) => setGroomImageFocusX(Number(event.target.value))}
                            className="mt-2 w-full"
                          />
                        </label>
                        <label className="block text-sm text-white/75">
                          <span>Vertical Position</span>
                          <span className="ml-2 text-white/45">{groomImageFocusY}%</span>
                          <input
                            type="range"
                            min="0"
                            max="100"
                            value={groomImageFocusY}
                            onChange={(event) => setGroomImageFocusY(Number(event.target.value))}
                            className="mt-2 w-full"
                          />
                        </label>
                        <label className="block text-sm text-white/75">
                          <span>Zoom Level</span>
                          <span className="ml-2 text-white/45">{groomImageZoom}%</span>
                          <input
                            type="range"
                            min="100"
                            max="200"
                            value={groomImageZoom}
                            onChange={(event) => setGroomImageZoom(Number(event.target.value))}
                            className="mt-2 w-full"
                          />
                        </label>
                      </div>
                    )}
                    {renderIntroPreview(
                      "Bride Photo",
                      brideImageUrl,
                      brideImageFocusX,
                      brideImageFocusY,
                      brideImageZoom,
                      <div className="space-y-4">
                        <label className="block text-sm text-white/75">
                          <span>Horizontal Position</span>
                          <span className="ml-2 text-white/45">{brideImageFocusX}%</span>
                          <input
                            type="range"
                            min="0"
                            max="100"
                            value={brideImageFocusX}
                            onChange={(event) => setBrideImageFocusX(Number(event.target.value))}
                            className="mt-2 w-full"
                          />
                        </label>
                        <label className="block text-sm text-white/75">
                          <span>Vertical Position</span>
                          <span className="ml-2 text-white/45">{brideImageFocusY}%</span>
                          <input
                            type="range"
                            min="0"
                            max="100"
                            value={brideImageFocusY}
                            onChange={(event) => setBrideImageFocusY(Number(event.target.value))}
                            className="mt-2 w-full"
                          />
                        </label>
                        <label className="block text-sm text-white/75">
                          <span>Zoom Level</span>
                          <span className="ml-2 text-white/45">{brideImageZoom}%</span>
                          <input
                            type="range"
                            min="100"
                            max="200"
                            value={brideImageZoom}
                            onChange={(event) => setBrideImageZoom(Number(event.target.value))}
                            className="mt-2 w-full"
                          />
                        </label>
                      </div>
                    )}
                  </div>
                </section>

                <section className={`space-y-3 ${activeEditorFocus === "essentials" || activeEditorFocus === "advanced" ? "" : "hidden"}`}>
                  <div>
                    <h3 className="text-lg font-serif text-white/90">
                      {activeEditorFocus === "advanced" ? "Section Visibility" : "Story"}
                    </h3>
                    <p className="text-sm text-white/55">
                      {activeEditorFocus === "advanced"
                        ? "Choose which media sections are visible on the guest microsite."
                        : "Paragraphs and line breaks are preserved on the microsite."}
                    </p>
                  </div>
                  <div className={`grid grid-cols-1 gap-4 md:grid-cols-2 ${activeEditorFocus === "essentials" ? "" : "hidden"}`}>
                    <label className="block text-sm text-white/80 space-y-1">
                      <span>Wedding Date</span>
                      <input type="date" value={weddingDateValue} onChange={(event) => setWeddingDateValue(event.target.value)} className="w-full rounded-md bg-[var(--surface)] border border-white/20 px-3 py-2" />
                    </label>
                    <label className="block text-sm text-white/80 space-y-1">
                      <span>Location</span>
                      <input value={locationText} onChange={(event) => setLocationText(event.target.value)} className="w-full rounded-md bg-[var(--surface)] border border-white/20 px-3 py-2" />
                    </label>
                  </div>
                  <label className={`block text-sm text-white/80 space-y-1 ${activeEditorFocus === "essentials" ? "" : "hidden"}`}>
                    <span>Our Story</span>
                    <textarea value={storyText} onChange={(event) => setStoryText(event.target.value)} className="w-full rounded-md bg-[var(--surface)] border border-white/20 px-3 py-2 min-h-32" />
                  </label>
                  <div className={`grid grid-cols-1 gap-4 ${activeEditorFocus === "essentials" ? "" : "hidden"}`}>
                    <label className="block text-sm text-white/80 space-y-1">
                      <span>Hero Heading</span>
                      <input value={quoteTagline} onChange={(event) => setQuoteTagline(event.target.value)} className="w-full rounded-md bg-[var(--surface)] border border-white/20 px-3 py-2" />
                    </label>
                    <label className="block text-sm text-white/80 space-y-1">
                      <span>Hero Subheading</span>
                      <textarea value={quoteText} onChange={(event) => setQuoteText(event.target.value)} className="w-full rounded-md bg-[var(--surface)] border border-white/20 px-3 py-2 min-h-24" />
                    </label>
                  </div>
                  <div className={`space-y-3 ${activeEditorFocus === "advanced" ? "" : "hidden"}`}>
                    <div>
                      <h3 className="text-lg font-serif text-white/90">Section Visibility</h3>
                      <p className="text-sm text-white/55">Choose which media sections are visible on the guest microsite.</p>
                    </div>
                    <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                      {[
                        { label: "Family", enabled: showFamilySection, setEnabled: setShowFamilySection },
                        { label: "Featured Moments", enabled: showFeaturedMomentsSection, setEnabled: setShowFeaturedMomentsSection },
                        { label: "Gallery", enabled: showGallerySection, setEnabled: setShowGallerySection },
                        { label: "Live Photos from the Wedding", enabled: showLivePhotosSection, setEnabled: setShowLivePhotosSection },
                        { label: "Guest Photo Upload", enabled: showGuestUploadSection, setEnabled: setShowGuestUploadSection },
                      ].map((section) => (
                        <div key={section.label} className="rounded-xl border border-white/10 bg-[var(--surface)] p-4 space-y-3">
                          <div className="flex items-start justify-between gap-3">
                            <div>
                              <p className="text-sm text-white/88">{section.label}</p>
                              <p className="text-xs uppercase tracking-[0.14em] text-white/45">
                                Status: {section.enabled ? "Enabled" : "Disabled"}
                              </p>
                            </div>
                            <Button type="button" variant="outline" onClick={() => section.setEnabled((current) => !current)}>
                              {section.enabled ? "Disable" : "Enable"}
                            </Button>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </section>
                <div className="flex flex-wrap items-center justify-end gap-3 border-t border-white/10 pt-4">
                  <p className="max-w-xl text-sm leading-6 text-white/55">
                    {hasUnsavedHomeChanges
                      ? isPublic
                        ? "Saving updates the live guest-facing microsite. Review the change summary, then refresh preview after save."
                        : "Saving updates the private guest microsite behind the access gate. Refresh preview after save."
                      : hasPreviewChanges
                        ? "Saved changes are ready for preview refresh."
                        : "Saved changes are reflected in the current preview."}
                  </p>
                  <Button type="submit" disabled={!hasUnsavedHomeChanges || homeSaveState === "saving"}>
                    {homeSaveState === "saving" ? "Saving..." : "Save Changes"}
                  </Button>
                </div>
              </form>

              <div className="space-y-6">
                <section id="couple-live-preview" className="scroll-mt-8 border border-[var(--border)] rounded-xl p-5 bg-[var(--card)] space-y-4">
                  <div className="flex items-center justify-between gap-3">
                    <div>
                      <p className="text-xs uppercase tracking-[0.18em] text-white/45">Live Preview</p>
                      <h2 className="mt-1 text-xl font-serif">Microsite Preview</h2>
                    </div>
                    <div className="flex items-center gap-3">
                      {hasUnsavedHomeChanges ? <span className="text-xs uppercase tracking-[0.14em] text-white/45">Unsaved draft</span> : null}
                      {hasPreviewChanges ? <span className="text-xs uppercase tracking-[0.14em] text-[var(--gold)]">Saved changes ready</span> : null}
                      <Button type="button" variant="outline" onClick={refreshMicrositePreview} disabled={hasUnsavedHomeChanges || homeSaveState === "saving"}>Refresh Preview</Button>
                    </div>
                    <a href={micrositePreviewUrl} target="_blank" rel="noreferrer">
                      <Button type="button" variant="outline">Open Full Preview</Button>
                    </a>
                  </div>
                  <div className="rounded-xl border border-white/10 bg-[var(--surface)] p-4 space-y-3">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <p className="text-xs uppercase tracking-[0.14em] text-white/45">Preview Change Summary</p>
                        <p className="mt-1 text-sm leading-6 text-white/65">
                          {hasUnsavedHomeChanges
                            ? "These draft changes are not in the preview or live site until saved."
                            : hasPreviewChanges
                              ? "These saved changes are ready to load into the embedded preview."
                              : "The preview is aligned with the latest saved guest-facing content."}
                        </p>
                      </div>
                      <span className={`rounded-full border px-3 py-1.5 text-xs uppercase tracking-[0.12em] ${
                        hasUnsavedHomeChanges
                          ? "border-amber-300/35 text-amber-100"
                          : hasPreviewChanges
                            ? "border-[rgba(212,175,55,0.45)] text-[var(--gold)]"
                            : "border-emerald-300/35 text-emerald-100"
                      }`}>
                        {hasUnsavedHomeChanges ? "Draft only" : hasPreviewChanges ? "Refresh needed" : "Aligned"}
                      </span>
                    </div>
                    {displayedPreviewSummaries.length ? (
                      <div className="space-y-2">
                        {displayedPreviewSummaries.slice(0, 5).map((change) => (
                          <div key={`${change.label}-${change.after}`} className="rounded-lg border border-white/10 bg-black/15 px-3 py-2">
                            <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
                              <p className="text-sm font-medium text-white/88">{change.label}</p>
                              {change.tone === "risk" ? <p className="text-xs uppercase tracking-[0.12em] text-amber-200">Review impact</p> : null}
                            </div>
                            <p className="mt-1 text-xs leading-5 text-white/50">Before: {change.before}</p>
                            <p className="text-xs leading-5 text-white/70">After: {change.after}</p>
                            <p className="mt-1 text-xs leading-5 text-white/52">{change.impact}</p>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <p className="rounded-lg border border-white/10 bg-black/15 px-3 py-2 text-sm text-white/58">
                        No content changes are waiting on preview review.
                      </p>
                    )}
                  </div>
                  <div className="overflow-hidden rounded-xl border border-white/10 bg-black/25">
                    <iframe
                      key={previewVersion}
                      src={micrositePreviewUrl}
                      title="Microsite live preview"
                      className="h-[520px] w-full bg-black"
                    />
                  </div>
                  <p className="text-sm text-white/55">Edit locally, click Save Changes, then refresh preview to load the latest saved version.</p>
                </section>

                <section id="couple-site-visibility" className="scroll-mt-8 border border-[var(--border)] rounded-xl p-5 bg-[var(--card)] space-y-4">
                  <div>
                    <p className="text-xs uppercase tracking-[0.18em] text-white/45">Privacy & Permissions</p>
                    <h2 className="mt-1 text-xl font-serif">Site Visibility</h2>
                  </div>
                  <div className="rounded-xl border border-amber-300/20 bg-amber-500/10 p-4">
                    <p className="text-sm font-medium text-white/90">Access impact before changing</p>
                    <p className="mt-1 text-sm leading-6 text-white/62">
                      {isPublic
                        ? "Switching to Private immediately puts the access gate in front of guests. Anyone without the latest code will be stopped."
                        : "Switching to Public immediately lets anyone with the link open the microsite without the access gate."}
                    </p>
                  </div>
                  <div className="grid grid-cols-1 gap-3">
                    <button
                      type="button"
                      onClick={() => void handleVisibilityUpdate(true)}
                      className={`rounded-xl border px-4 py-4 text-left transition ${isPublic ? "border-[rgba(212,175,55,0.55)] bg-[rgba(212,175,55,0.14)]" : "border-white/10 bg-[var(--surface)]"}`}
                    >
                      <p className="text-sm font-medium text-white">Public</p>
                      <p className="mt-1 text-sm text-white/55">Anyone with the link can open the microsite without an access code.</p>
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleVisibilityUpdate(false)}
                      className={`rounded-xl border px-4 py-4 text-left transition ${!isPublic ? "border-[rgba(212,175,55,0.55)] bg-[rgba(212,175,55,0.14)]" : "border-white/10 bg-[var(--surface)]"}`}
                    >
                      <p className="text-sm font-medium text-white">Private</p>
                      <p className="mt-1 text-sm text-white/55">Guests must use the private access gate before viewing the microsite.</p>
                    </button>
                  </div>
                </section>

                <section id="couple-download-permissions" className="scroll-mt-8 border border-[var(--border)] rounded-xl p-5 bg-[var(--card)] space-y-4">
                  <div>
                    <h2 className="text-xl font-serif">Download Permissions</h2>
                    <p className="mt-1 text-sm text-white/55">Choose what guests can do once they open the gallery.</p>
                  </div>
                  <div className="rounded-xl border border-white/10 bg-[var(--surface)] p-4">
                    <p className="text-sm font-medium text-white/90">Current guest impact: {formatDownloadPolicy(downloadPolicy)}</p>
                    <p className="mt-1 text-sm leading-6 text-white/60">{getDownloadPolicyImpact(downloadPolicy)}</p>
                  </div>
                  <div className="grid grid-cols-1 gap-3">
                    <button
                      type="button"
                      onClick={() => void handleDownloadPolicyChange("none")}
                      className={`rounded-xl border px-4 py-4 text-left transition ${downloadPolicy === "none" ? "border-[rgba(212,175,55,0.55)] bg-[rgba(212,175,55,0.14)]" : "border-white/10 bg-[var(--surface)]"}`}
                    >
                      <p className="text-sm font-medium text-white">View only</p>
                      <p className="mt-1 text-sm text-white/55">Guests can browse galleries without downloading files.</p>
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleDownloadPolicyChange("guests")}
                      className={`rounded-xl border px-4 py-4 text-left transition ${downloadPolicy === "guests" ? "border-[rgba(212,175,55,0.55)] bg-[rgba(212,175,55,0.14)]" : "border-white/10 bg-[var(--surface)]"}`}
                    >
                      <p className="text-sm font-medium text-white">Download photos</p>
                      <p className="mt-1 text-sm text-white/55">Guests can view and download approved photos.</p>
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleDownloadPolicyChange("couple_only")}
                      className={`rounded-xl border px-4 py-4 text-left transition ${downloadPolicy === "couple_only" ? "border-[rgba(212,175,55,0.55)] bg-[rgba(212,175,55,0.14)]" : "border-white/10 bg-[var(--surface)]"}`}
                    >
                      <p className="text-sm font-medium text-white">Couple only</p>
                      <p className="mt-1 text-sm text-white/55">Only couple portal users can download media.</p>
                    </button>
                  </div>
                </section>

                <section id="couple-share-link" className="scroll-mt-8 border border-[var(--border)] rounded-xl p-5 bg-[var(--card)] space-y-4">
                  <div>
                    <h2 className="text-xl font-serif">Microsite URL</h2>
                    <p className="mt-1 text-sm text-white/55">Share or preview the live microsite quickly.</p>
                  </div>
                  <div className="rounded-xl border border-white/10 bg-[var(--surface)] px-4 py-3">
                    <p className="text-sm text-white/85 break-all">{micrositeUrl}</p>
                  </div>
                  <div className="flex flex-wrap gap-3">
                    <Button type="button" variant="outline" onClick={() => void copyMicrositeUrl()}>Copy Link</Button>
                    <a href={micrositeUrl} target="_blank" rel="noreferrer">
                      <Button type="button" variant="outline">Open Live Site</Button>
                    </a>
                  </div>
                </section>
              </div>
            </section>
          </div>
        ) : null}

        {activeTab === "gallery" ? (
          <div className="space-y-6">
            <section className="space-y-4">
              <div>
                <h2 className="text-xl font-serif">Gallery Folders</h2>
                <p className="mt-1 text-sm text-white/60">Open a folder to manage uploads, approvals, and approved photos.</p>
              </div>
              {galleries.length === 0 ? (
                <div className="rounded-xl border border-[var(--border)] bg-[var(--card)] p-5 text-sm text-white/60">
                  No galleries yet.
                </div>
              ) : (
                <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
                  {galleries.map(renderGalleryFolder)}
                </div>
              )}
            </section>

            <section className="border border-[var(--border)] rounded-xl p-5 bg-[var(--card)] space-y-4">
              <div className="flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
                <div>
                  <h2 className="text-xl font-serif">Photographer Handoff</h2>
                  <p className="mt-1 text-sm text-white/60">
                    {latestGalleryRelease
                      ? `Latest release recorded ${formatReleaseTime(latestGalleryRelease.released_at)}.`
                      : "No photographer release has been recorded for this gallery yet."}
                  </p>
                </div>
                <div className={`rounded-full border px-3 py-1.5 text-xs uppercase tracking-[0.12em] ${
                  latestGalleryRelease ? "border-emerald-300/35 text-emerald-100" : "border-amber-300/35 text-amber-100"
                }`}>
                  {latestGalleryRelease ? "Released" : "Awaiting Release"}
                </div>
              </div>
              {latestGalleryRelease ? (
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
                  {[
                    { label: "Approved", value: latestGalleryRelease.approved_images },
                    { label: "Hidden", value: latestGalleryRelease.hidden_images },
                    { label: "Featured", value: latestGalleryRelease.featured_images },
                    { label: "Family", value: latestGalleryRelease.family_images },
                    { label: "Released by", value: latestGalleryRelease.released_by_name || latestGalleryRelease.released_by_email || "Portal user" },
                  ].map((item) => (
                    <div key={item.label} className="rounded-lg border border-white/10 bg-[var(--surface)] px-3 py-2">
                      <p className="text-xs uppercase tracking-[0.12em] text-white/40">{item.label}</p>
                      <p className="mt-1 text-sm text-white/85">{item.value}</p>
                    </div>
                  ))}
                </div>
              ) : null}
            </section>

            <section className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <form onSubmit={handleCreateGallery} className="border border-[var(--border)] rounded-xl p-5 bg-[var(--card)] space-y-3">
                <h2 className="text-xl font-serif">Gallery Management</h2>
                <p className="text-sm text-white/60">Create a gallery first so uploads and approvals stay organized for guests.</p>
                <input value={galleryTitle} onChange={(event) => setGalleryTitle(event.target.value)} placeholder="New gallery title" className="w-full rounded-md bg-[var(--surface)] border border-white/20 px-3 py-2" required />
                <Button type="submit" disabled={isCreatingGallery}>
                  {isCreatingGallery ? "Creating..." : "Create Gallery"}
                </Button>
              </form>
              <form onSubmit={handleUploadPhoto} className="border border-[var(--border)] rounded-xl p-5 bg-[var(--card)] space-y-3">
                <h2 className="text-xl font-serif">Upload Photos</h2>
                <select value={selectedGalleryId ?? ""} onChange={(event) => setSelectedGalleryId(Number(event.target.value))} className="w-full rounded-md bg-[var(--surface)] border border-white/20 px-3 py-2" required>
                  <option value="" disabled>Select gallery</option>
                  {galleries.map((gallery) => <option key={gallery.id} value={gallery.id}>{gallery.title}</option>)}
                </select>
                <input type="file" accept=".jpg,.jpeg,.png,.webp" onChange={(event) => setSelectedFile(event.target.files?.[0] || null)} className="w-full rounded-md bg-[var(--surface)] border border-white/20 px-3 py-2" required />
                <Button type="submit">Upload Photo</Button>
              </form>
            </section>

            <section className="border border-[var(--border)] rounded-xl p-5 bg-[var(--card)] space-y-4">
              <div className="flex items-center justify-between gap-3 flex-wrap">
                <div>
                  <h2 className="text-xl font-serif">Photo Approval</h2>
                  <p className="text-sm text-white/60 mt-1">Approve guest photos before they appear on the microsite.</p>
                </div>
                <select value={selectedGalleryId ?? ""} onChange={(event) => setSelectedGalleryId(Number(event.target.value))} className="rounded-md bg-[var(--surface)] border border-white/20 px-3 py-2 text-sm">
                  <option value="" disabled>Select gallery</option>
                  {galleries.map((gallery) => <option key={gallery.id} value={gallery.id}>{gallery.title}</option>)}
                </select>
              </div>
              {pendingImages.length === 0 ? (
                <p className="text-sm text-white/60">No pending photos in this gallery.</p>
              ) : (
                <div className="space-y-3">
                  {pendingImages.map((image) => (
                    <article key={`pending-${image.id}`} className="border border-white/10 rounded-lg p-3 flex flex-col md:flex-row md:items-center gap-3">
                      {renderThumb(image)}
                      <div className="flex-1 min-w-0">
                        <p className="text-sm text-white/85 truncate">{image.original_filename}</p>
                        <p className="text-xs text-white/55 mt-1">Awaiting approval</p>
                      </div>
                      <div className="flex flex-wrap gap-2">
                        <Button variant="outline" onClick={() => void handleApprovalChange(image, true)}>Approve</Button>
                        <Button variant="outline" onClick={() => void handleDeleteImage(image.id)}>Remove</Button>
                      </div>
                    </article>
                  ))}
                </div>
              )}
            </section>

            <section className="border border-[var(--border)] rounded-xl p-5 bg-[var(--card)] space-y-4">
              <div className="flex items-center justify-between gap-3 flex-wrap">
                <h2 className="text-xl font-serif">Approved Photos</h2>
                <p className="text-xs uppercase tracking-[0.14em] text-white/60">Favorites: {favoriteImages.length} | Family: {familyImages.length}</p>
              </div>
              {approvedImages.length === 0 ? (
                <p className="text-sm text-white/60">No approved photos in this gallery.</p>
              ) : (
                <div className="space-y-3">
                  {approvedImages.map((image) => (
                    <article key={image.id} className="border border-white/10 rounded-lg p-3 flex flex-col md:flex-row md:items-center gap-3">
                      {renderThumb(image)}
                      <div className="flex-1 min-w-0">
                        <p className="text-sm text-white/85 truncate">{image.original_filename}</p>
                        <p className="text-xs text-white/55 mt-1">{image.is_favorite ? "Favorite" : "Not Favorite"} | {image.is_family ? "Family" : "Not Family"}</p>
                      </div>
                      <div className="flex flex-wrap gap-2">
                        <Button variant="outline" onClick={() => void handleToggleFavorite(image)}>{image.is_favorite ? "Unfavorite" : "Favorite"}</Button>
                        <Button variant="outline" onClick={() => void handleToggleFamily(image)}>{image.is_family ? "Remove Family" : "Add Family"}</Button>
                        <Button variant="outline" onClick={() => void handleApprovalChange(image, false)}>Move to Pending</Button>
                        <a href={`/api/couple/backend/images/${image.id}/download`} download={image.original_filename}><Button variant="outline">Download</Button></a>
                      </div>
                    </article>
                  ))}
                </div>
              )}
            </section>
          </div>
        ) : null}
        {activeTab === "events" ? (
          <div className="space-y-6">
            <section className="border border-[var(--border)] rounded-xl p-5 bg-[var(--card)] space-y-5">
              <div className="flex flex-col gap-2 md:flex-row md:items-center md:justify-between">
                <div>
                  <h2 className="text-xl font-serif">{editingEventId ? "Edit Event" : "Add Event"}</h2>
                  <p className="mt-1 text-sm text-white/60">Build richer event cards with type, timing, location, and optional image.</p>
                </div>
                {editingEventId ? (
                  <Button type="button" variant="outline" onClick={resetEventForm}>Cancel Edit</Button>
                ) : null}
              </div>
              <form onSubmit={handleCreateEvent} className="space-y-4">
                <div className="grid grid-cols-1 gap-4 xl:grid-cols-[minmax(0,1.2fr),220px]">
                  <label className="block text-sm text-white/80 space-y-1">
                    <span>Event Title</span>
                    <input value={eventTitle} onChange={(event) => setEventTitle(event.target.value)} placeholder="Haldi Ceremony" className="w-full rounded-md bg-[var(--surface)] border border-white/20 px-3 py-2" required />
                  </label>
                  <label className="block text-sm text-white/80 space-y-1">
                    <span>Event Type</span>
                    <select value={eventType} onChange={(event) => setEventType(event.target.value as EventType)} className="w-full rounded-md bg-[var(--surface)] border border-white/20 px-3 py-2">
                      {EVENT_TYPE_OPTIONS.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
                    </select>
                  </label>
                </div>
                <label className="block text-sm text-white/80 space-y-1">
                  <span>Description</span>
                  <textarea value={eventBody} onChange={(event) => setEventBody(event.target.value)} placeholder="Share what guests should expect." className="w-full rounded-md bg-[var(--surface)] border border-white/20 px-3 py-2 min-h-28" required />
                </label>
                <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                  <label className="block text-sm text-white/80 space-y-1">
                    <span>Event Date</span>
                    <input type="date" value={eventDate} onChange={(event) => setEventDate(event.target.value)} className="w-full rounded-md bg-[var(--surface)] border border-white/20 px-3 py-2" />
                  </label>
                  <label className="block text-sm text-white/80 space-y-1">
                    <span>Event Time</span>
                    <input type="time" value={eventTime} onChange={(event) => setEventTime(event.target.value)} className="w-full rounded-md bg-[var(--surface)] border border-white/20 px-3 py-2" />
                  </label>
                </div>
                <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                  <label className="block text-sm text-white/80 space-y-1">
                    <span>Venue</span>
                    <input value={eventVenue} onChange={(event) => setEventVenue(event.target.value)} placeholder="YDS Chicago" className="w-full rounded-md bg-[var(--surface)] border border-white/20 px-3 py-2" />
                  </label>
                  <label className="block text-sm text-white/80 space-y-1">
                    <span>Address</span>
                    <input value={eventAddress} onChange={(event) => setEventAddress(event.target.value)} placeholder="540 Martingale Rd" className="w-full rounded-md bg-[var(--surface)] border border-white/20 px-3 py-2" />
                  </label>
                </div>
                <label className="block text-sm text-white/80 space-y-1">
                  <span>Dress Code</span>
                  <input value={eventDressCode} onChange={(event) => setEventDressCode(event.target.value)} placeholder="Traditional / Pastel Attire" className="w-full rounded-md bg-[var(--surface)] border border-white/20 px-3 py-2" />
                </label>
                <div className="grid grid-cols-1 gap-4 xl:grid-cols-[minmax(0,1fr),260px]">
                  <label className="block text-sm text-white/80 space-y-1">
                    <span>Google Map Link</span>
                    <input value={eventMapUrl || buildMapUrl(eventAddress, eventVenue)} onChange={(event) => setEventMapUrl(event.target.value)} placeholder="Auto-generated from venue/address" className="w-full rounded-md bg-[var(--surface)] border border-white/20 px-3 py-2" />
                  </label>
                  <label className="block text-sm text-white/80 space-y-1">
                    <span>Event Cover Image</span>
                    <input type="file" accept=".jpg,.jpeg,.png,.webp" onChange={(event) => void handleUploadEventImage(event.target.files?.[0] || null)} className="w-full rounded-md bg-[var(--surface)] border border-white/20 px-3 py-2" disabled={isUploadingEventImage} />
                  </label>
                </div>
                {eventCoverImageUrl ? (
                  <div className="rounded-xl border border-white/10 bg-[var(--surface)] p-3 space-y-2">
                    <p className="text-xs uppercase tracking-[0.14em] text-white/50">Cover Preview</p>
                    <img src={resolveAssetUrl(eventCoverImageUrl) || getLocalUploadFallbackUrl(eventCoverImageUrl) || eventCoverImageUrl} alt="Event cover preview" className="h-36 w-full rounded-lg object-cover" />
                  </div>
                ) : null}
                <div className="flex flex-wrap justify-end gap-3">
                  <Button type="submit">{editingEventId ? "Update Event" : "Create Event"}</Button>
                </div>
              </form>
            </section>

            <section className="border border-[var(--border)] rounded-xl p-5 bg-[var(--card)] space-y-4">
              <div className="flex flex-col gap-2 md:flex-row md:items-center md:justify-between">
                <div>
                  <h2 className="text-xl font-serif">Event Reminders</h2>
                  <p className="text-sm text-white/60">Reminders are queued through the delivery worker with retry tracking, event-level status, and visible recipient impact.</p>
                </div>
                <p className="text-xs uppercase tracking-[0.14em] text-white/55">
                  {events.length} total | reminders {eventReminderEnabled ? "enabled" : "disabled"}
                </p>
              </div>
              <div className="grid gap-3 md:grid-cols-3">
                <article className={`rounded-xl border p-4 ${eventReminderEnabled ? "border-emerald-300/20 bg-emerald-500/8" : "border-amber-300/25 bg-amber-500/10"}`}>
                  <div className="flex items-start justify-between gap-3">
                    <p className="text-xs uppercase tracking-[0.13em] text-white/45">Send readiness</p>
                    {eventReminderEnabled ? <CheckCircle2 size={16} className="text-emerald-200" /> : <AlertTriangle size={16} className="text-amber-200" />}
                  </div>
                  <p className="mt-2 text-sm font-medium text-white/90">{eventReminderEnabled ? "Reminder email enabled" : "Reminder email disabled"}</p>
                  <p className="mt-2 text-xs leading-5 text-white/55">
                    {eventReminderEnabled
                      ? "Events can be sent or scheduled from this tab."
                      : "Enable and save reminder email settings before sending guest reminders."}
                  </p>
                </article>
                <article className={`rounded-xl border p-4 ${rsvpMetrics.attending > 0 ? "border-emerald-300/20 bg-emerald-500/8" : "border-amber-300/25 bg-amber-500/10"}`}>
                  <p className="text-xs uppercase tracking-[0.13em] text-white/45">Recipients</p>
                  <p className="mt-2 text-sm font-medium text-white/90">{rsvpMetrics.attending} attending guest{rsvpMetrics.attending === 1 ? "" : "s"}</p>
                  <p className="mt-2 text-xs leading-5 text-white/55">Each event card shows the estimated RSVP audience before you send.</p>
                </article>
                <article className={`rounded-xl border p-4 ${datedEventsCount > 0 && reminderTemplateReady ? "border-emerald-300/20 bg-emerald-500/8" : "border-amber-300/25 bg-amber-500/10"}`}>
                  <p className="text-xs uppercase tracking-[0.13em] text-white/45">Timing and copy</p>
                  <p className="mt-2 text-sm font-medium text-white/90">{datedEventsCount} dated event{datedEventsCount === 1 ? "" : "s"} | template {reminderTemplateReady ? "ready" : "incomplete"}</p>
                  <p className="mt-2 text-xs leading-5 text-white/55">
                    Schedule uses 24 hours before the event. Update the template in Notifications before high-stakes sends.
                  </p>
                </article>
              </div>
              {events.length === 0 ? (
                <p className="text-sm text-white/60">No events yet.</p>
              ) : (
                <div className="space-y-4">
                  {events.map((event) => {
                    const attendingCount = attendingCountByEvent[event.title.trim().toLowerCase()] || 0;
                    const mapUrl = event.map_url || buildMapUrl(event.address || "", event.venue || "");
                    return (
                      <article key={event.id} className="rounded-xl border border-white/10 bg-[var(--surface)] p-4 md:p-5">
                        <div className="flex flex-col gap-4 md:flex-row md:items-start">
                          {event.cover_image_url ? (
                            <img
                              src={resolveAssetUrl(event.cover_image_url) || getLocalUploadFallbackUrl(event.cover_image_url) || event.cover_image_url}
                              alt={event.title}
                              className="h-32 w-full rounded-xl object-cover md:h-28 md:w-40"
                            />
                          ) : null}
                          <div className="min-w-0 flex-1 space-y-3">
                            <div className="flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
                              <div>
                                <p className="text-[11px] uppercase tracking-[0.18em] text-[var(--gold)]">{formatEventTypeLabel(event.event_type)}</p>
                                <h3 className="mt-1 text-xl font-serif text-white/92">{event.title}</h3>
                                <p className="mt-1 text-sm text-white/62">
                                  {event.starts_at
                                    ? new Intl.DateTimeFormat("en-US", {
                                        month: "long",
                                        day: "numeric",
                                        year: "numeric",
                                        hour: "numeric",
                                        minute: "2-digit",
                                      }).format(new Date(event.starts_at))
                                    : "Date/time not set"}
                                </p>
                                <p className="mt-2 text-sm text-white/82">{event.venue || "Venue to be announced"}</p>
                                {event.address ? <p className="text-sm text-white/55">{event.address}</p> : null}
                                {event.dress_code ? <p className="mt-2 text-xs uppercase tracking-[0.14em] text-[var(--gold)]">Dress Code: {event.dress_code}</p> : null}
                              </div>
                              <div className="text-left md:text-right">
                                <p className="text-xs uppercase tracking-[0.14em] text-white/45">{getReminderStatus(event)}</p>
                                {event.reminder_last_error ? <p className="mt-2 text-xs text-rose-300/80">{event.reminder_last_error}</p> : null}
                                <p className="mt-2 text-sm text-white/70">RSVP: {attendingCount} attending</p>
                              </div>
                            </div>
                            <p className="text-sm leading-6 text-white/68">{event.body}</p>
                            <div className="rounded-lg border border-white/10 bg-black/15 px-3 py-2 text-xs leading-5 text-white/58">
                              Reminder impact: {eventReminderEnabled ? `${attendingCount} attending guest${attendingCount === 1 ? "" : "s"} can receive this reminder.` : "Email reminders are off."}
                              {event.starts_at ? " Schedule queues it 24 hours before this event." : " Add a date and time before scheduling."}
                              {hasUnsavedNotificationSettings || hasUnsavedNotificationTemplates ? " Save notification changes first so the send uses the intended settings and copy." : ""}
                            </div>
                            <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap">
                              <Button
                                variant="outline"
                                className="px-3 py-2 text-xs"
                                onClick={() => void handleSendReminder(event.id)}
                                disabled={!eventReminderEnabled || hasUnsavedNotificationSettings || hasUnsavedNotificationTemplates}
                              >
                                <Send size={13} className="mr-2 inline" /> Send Reminder
                              </Button>
                              <Button
                                variant="outline"
                                className="px-3 py-2 text-xs"
                                type="button"
                                onClick={() => void handleScheduleReminder(event.id, event.starts_at)}
                                disabled={!eventReminderEnabled || !event.starts_at || hasUnsavedNotificationSettings || hasUnsavedNotificationTemplates}
                              >
                                Schedule Reminder
                              </Button>
                              <Button variant="outline" className="px-3 py-2 text-xs" onClick={() => handleEditEvent(event)}>
                                Edit
                              </Button>
                              <Button variant="outline" className="px-3 py-2 text-xs" onClick={() => void handleDeleteEvent(event.id)}>
                                Delete
                              </Button>
                              {mapUrl ? (
                                <a href={mapUrl} target="_blank" rel="noreferrer" className="inline-flex items-center rounded-full border border-[rgba(212,175,55,0.35)] px-3 py-2 text-xs uppercase tracking-[0.12em] text-[var(--gold)]">
                                  View Map
                                </a>
                              ) : null}
                            </div>
                          </div>
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}
            </section>
          </div>
        ) : null}
        {activeTab === "announcements" ? (
          <div className="space-y-6">
            <section className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,420px),1fr]">
              <form onSubmit={handleAnnouncement} className="border border-[var(--border)] rounded-xl p-5 bg-[var(--card)] space-y-3">
                <h2 className="text-xl font-serif">Post Announcement</h2>
                <p className="text-sm text-white/60">Share schedule changes, reminders, or quick updates that guests should see right away.</p>
                <input
                  value={announcementTitle}
                  onChange={(event) => setAnnouncementTitle(event.target.value)}
                  placeholder="Announcement title"
                  className="w-full rounded-md bg-[var(--surface)] border border-white/20 px-3 py-2"
                  required
                />
                <textarea
                  value={announcementBody}
                  onChange={(event) => setAnnouncementBody(event.target.value)}
                  placeholder="Announcement details"
                  className="w-full rounded-md bg-[var(--surface)] border border-white/20 px-3 py-2 min-h-28"
                  required
                />
                <Button type="submit" disabled={isPostingAnnouncement}>
                  {isPostingAnnouncement ? "Posting..." : "Post"}
                </Button>
              </form>

              <section className="border border-[var(--border)] rounded-xl p-5 bg-[var(--card)] space-y-4">
                <div className="flex items-center justify-between gap-3">
                  <h2 className="text-xl font-serif">Recent Announcements</h2>
                  <p className="text-xs uppercase tracking-[0.14em] text-white/55">
                    {announcements.length} total
                  </p>
                </div>
                {announcements.length === 0 ? (
                  <p className="text-sm text-white/60">No announcements yet.</p>
                ) : (
                  <div className="space-y-3">
                    {announcements.map((announcement) => (
                      <article key={announcement.id} className="rounded-xl border border-white/10 bg-[var(--surface)] p-4 space-y-2">
                        <div className="flex items-start justify-between gap-3">
                          <h3 className="text-lg text-white/90">{announcement.title}</h3>
                          <p className="text-xs uppercase tracking-[0.14em] text-white/45">
                            {announcement.publish_date
                              ? new Intl.DateTimeFormat("en-US", {
                                  month: "short",
                                  day: "numeric",
                                  year: "numeric",
                                }).format(new Date(announcement.publish_date))
                              : "Draft"}
                          </p>
                        </div>
                        <p className="text-sm leading-6 text-white/68">{announcement.body}</p>
                      </article>
                    ))}
                  </div>
                )}
              </section>
            </section>
          </div>
        ) : null}
        {activeTab === "notifications" ? (
          <div className="space-y-6">
            <section className="border border-[var(--border)] rounded-xl p-6 bg-[var(--card)] space-y-6">
              <div className="space-y-2">
                <p className="text-sm uppercase tracking-[0.18em] text-white/45">Email Notifications</p>
                <h2 className="text-[28px] font-serif leading-tight text-white">Notification Settings</h2>
              </div>
              <form onSubmit={handleNotificationSettingsSave} className="space-y-4">
                <label className="flex items-start gap-3 rounded-xl border border-white/10 bg-[var(--surface)] px-4 py-4 text-sm text-white/85">
                  <input type="checkbox" checked={rsvpEmailEnabled} onChange={(event) => setRsvpEmailEnabled(event.target.checked)} className="mt-1" />
                  <span>
                    Notify couple on new RSVP
                    <span className="block mt-1 text-white/55">Send an internal notification to the couple inbox when a guest submits an RSVP.</span>
                  </span>
                </label>
                <label className="flex items-start gap-3 rounded-xl border border-white/10 bg-[var(--surface)] px-4 py-4 text-sm text-white/85">
                  <input type="checkbox" checked={guestRsvpConfirmationEnabled} onChange={(event) => setGuestRsvpConfirmationEnabled(event.target.checked)} className="mt-1" />
                  <span>
                    Send RSVP confirmation to guests
                    <span className="block mt-1 text-white/55">Guests who provide an email receive the confirmation template shown below.</span>
                  </span>
                </label>
                <label className="flex items-start gap-3 rounded-xl border border-white/10 bg-[var(--surface)] px-4 py-4 text-sm text-white/85">
                  <input type="checkbox" checked={eventReminderEnabled} onChange={(event) => setEventReminderEnabled(event.target.checked)} className="mt-1" />
                  <span>
                    Allow event reminders
                    <span className="block mt-1 text-white/55">When enabled and saved, the Events tab can send or schedule reminder emails for attending guests.</span>
                  </span>
                </label>
                <div className={`rounded-xl border p-4 ${hasUnsavedNotificationSettings ? "border-amber-300/25 bg-amber-500/10" : "border-emerald-300/20 bg-emerald-500/8"}`}>
                  <p className="text-sm font-medium text-white/90">
                    {hasUnsavedNotificationSettings ? "Notification settings have unsaved changes" : "Notification settings are saved"}
                  </p>
                  <p className="mt-1 text-sm leading-6 text-white/60">
                    Reminder sends use the last saved settings, not unsaved toggles. Save settings before sending or scheduling from Events.
                  </p>
                </div>
                <div className="flex justify-end">
                  <Button type="submit" disabled={isSavingNotificationSettings}>
                    {isSavingNotificationSettings ? "Saving..." : "Save Settings"}
                  </Button>
                </div>
              </form>
            </section>

            <section className="border border-[var(--border)] rounded-xl p-6 bg-[var(--card)] space-y-5">
              <div className="space-y-2">
                <h2 className="text-xl font-serif text-white">Email Templates</h2>
                <p className="text-sm text-white/60">Guest-facing emails can be enabled, previewed, and edited here.</p>
              </div>

              <div className="rounded-xl border border-[rgba(212,175,55,0.18)] bg-[rgba(212,175,55,0.06)] p-4 space-y-3">
                <p className="text-sm font-medium text-white/90">Available Tokens</p>
                <div className="flex flex-wrap gap-2">
                  {["{event_title}", "{couple_names}", "{starts_at_label}", "{location_line}"].map((token) => (
                    <button
                      key={token}
                      type="button"
                      onClick={() => void copyTemplateToken(token)}
                      className="rounded-full border border-[rgba(212,175,55,0.35)] bg-black/25 px-3 py-1.5 text-xs tracking-[0.08em] text-[var(--gold)] transition hover:bg-[rgba(212,175,55,0.08)]"
                    >
                      {token}
                    </button>
                  ))}
                </div>
              </div>

              <form onSubmit={handleNotificationTemplateSave} className="space-y-4">
                <article className="rounded-xl border border-white/10 bg-[var(--surface)] p-5 space-y-4">
                  <div className="flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
                    <div>
                      <h3 className="text-lg font-serif text-white">RSVP Confirmation Email</h3>
                      <p className="mt-1 text-sm text-white/55">Sent to guests after RSVP submission when they provide an email address.</p>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <Button type="button" variant="outline" onClick={() => setIsPreviewingRsvpNotification((current) => !current)}>
                        {isPreviewingRsvpNotification ? "Hide Preview" : "Preview"}
                      </Button>
                      <Button type="button" variant="outline" onClick={() => setIsEditingRsvpNotification((current) => !current)}>
                        {isEditingRsvpNotification ? "Close Editor" : "Edit Template"}
                      </Button>
                    </div>
                  </div>
                  <p className="text-xs uppercase tracking-[0.14em] text-white/45">Status: {guestRsvpConfirmationEnabled ? "Enabled" : "Disabled"} in notification settings</p>
                  {isPreviewingRsvpNotification ? (
                    <div className="rounded-xl border border-white/10 bg-black/20 p-4 space-y-3">
                      <p className="text-xs uppercase tracking-[0.14em] text-white/45">Preview</p>
                      <div className="space-y-1 text-sm text-white/65">
                        <p>From: Fotryx</p>
                        <p>Subject: {rsvpConfirmationSubject || "RSVP Confirmed"}</p>
                      </div>
                      <div className="border-t border-white/10 pt-3 text-sm leading-6 text-white/78">
                        <p>Hello John,</p>
                        <p className="mt-3 whitespace-pre-wrap">{rsvpConfirmationBody.replaceAll("{couple_names}", "Sudharshan & Renu Sree").replaceAll("{event_title}", "Wedding Ceremony")}</p>
                      </div>
                    </div>
                  ) : null}
                  {isEditingRsvpNotification ? (
                    <div className="space-y-3">
                      <label className="block text-sm text-white/80 space-y-1">
                        <span>Subject</span>
                        <input value={rsvpConfirmationSubject} onChange={(event) => setRsvpConfirmationSubject(event.target.value)} className="w-full rounded-md bg-[var(--card)] border border-white/20 px-3 py-2" />
                      </label>
                      <label className="block text-sm text-white/80 space-y-1">
                        <span>Body</span>
                        <textarea value={rsvpConfirmationBody} onChange={(event) => setRsvpConfirmationBody(event.target.value)} className="w-full rounded-md bg-[var(--card)] border border-white/20 px-3 py-2 min-h-32" />
                      </label>
                    </div>
                  ) : null}
                </article>

                <article className="rounded-xl border border-white/10 bg-[var(--surface)] p-5 space-y-4">
                  <div className="flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
                    <div>
                      <h3 className="text-lg font-serif text-white">Event Reminder Email</h3>
                      <p className="mt-1 text-sm text-white/55">Used when reminders are sent from the Events tab.</p>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <Button type="button" variant="outline" onClick={() => setIsPreviewingReminderNotification((current) => !current)}>
                        {isPreviewingReminderNotification ? "Hide Preview" : "Preview"}
                      </Button>
                      <Button type="button" variant="outline" onClick={() => setIsEditingReminderNotification((current) => !current)}>
                        {isEditingReminderNotification ? "Close Editor" : "Edit Template"}
                      </Button>
                    </div>
                  </div>
                  <p className="text-xs uppercase tracking-[0.14em] text-white/45">Status: {eventReminderEnabled ? "Enabled" : "Disabled"} in notification settings</p>
                  {isPreviewingReminderNotification ? (
                    <div className="rounded-xl border border-white/10 bg-black/20 p-4 space-y-3">
                      <p className="text-xs uppercase tracking-[0.14em] text-white/45">Preview</p>
                      <div className="space-y-1 text-sm text-white/65">
                        <p>From: Fotryx</p>
                        <p>Subject: {(eventReminderSubject || "Reminder: {event_title}").replaceAll("{event_title}", "Wedding Ceremony")}</p>
                      </div>
                      <div className="border-t border-white/10 pt-3 text-sm leading-6 text-white/78">
                        <p>Hello John,</p>
                        <p className="mt-3 whitespace-pre-wrap">
                          {(eventReminderBody || "")
                            .replaceAll("{event_title}", "Wedding Ceremony")
                            .replaceAll("{couple_names}", "Sudharshan & Renu Sree")
                            .replaceAll("{starts_at_label}", "March 14, 2026 at 10:00 AM")
                            .replaceAll("{location_line}", "The Leela Palace, Bengaluru")}
                        </p>
                      </div>
                    </div>
                  ) : null}
                  {isEditingReminderNotification ? (
                    <div className="space-y-3">
                      <label className="block text-sm text-white/80 space-y-1">
                        <span>Subject</span>
                        <input value={eventReminderSubject} onChange={(event) => setEventReminderSubject(event.target.value)} className="w-full rounded-md bg-[var(--card)] border border-white/20 px-3 py-2" />
                      </label>
                      <label className="block text-sm text-white/80 space-y-1">
                        <span>Body</span>
                        <textarea value={eventReminderBody} onChange={(event) => setEventReminderBody(event.target.value)} className="w-full rounded-md bg-[var(--card)] border border-white/20 px-3 py-2 min-h-32" />
                      </label>
                    </div>
                  ) : null}
                </article>

                <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                  <article className="rounded-xl border border-white/10 bg-[var(--surface)] p-5 space-y-2 opacity-70">
                    <h3 className="text-lg font-serif text-white">Password Reset Email</h3>
                    <p className="text-sm text-white/55">Managed by Fotryx system templates.</p>
                  </article>
                  <article className="rounded-xl border border-white/10 bg-[var(--surface)] p-5 space-y-2 opacity-70">
                    <h3 className="text-lg font-serif text-white">Portal Invite Email</h3>
                    <p className="text-sm text-white/55">Managed by Fotryx system templates.</p>
                  </article>
                </div>

                <div className={`rounded-xl border p-4 ${hasUnsavedNotificationTemplates ? "border-amber-300/25 bg-amber-500/10" : "border-emerald-300/20 bg-emerald-500/8"}`}>
                  <div className="flex items-start gap-3">
                    {hasUnsavedNotificationTemplates ? <AlertTriangle size={18} className="mt-0.5 shrink-0 text-amber-200" /> : <CheckCircle2 size={18} className="mt-0.5 shrink-0 text-emerald-200" />}
                    <div>
                      <p className="text-sm font-medium text-white/90">
                        {hasUnsavedNotificationTemplates ? "Template edits are not live yet" : "Guest email templates are saved"}
                      </p>
                      <p className="mt-1 text-sm leading-6 text-white/60">
                        Reminder sends use the saved subject and body. Preview the sample, save templates, then send from Events.
                      </p>
                    </div>
                  </div>
                </div>

                <div className="flex justify-end">
                  <Button type="submit" disabled={isSavingNotificationTemplates}>
                    {isSavingNotificationTemplates ? "Saving..." : "Save Templates"}
                  </Button>
                </div>
              </form>
            </section>
          </div>
        ) : null}
        {activeTab === "rsvp" ? (
          <section className="border border-[var(--border)] rounded-xl p-5 bg-[var(--card)]">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h2 className="text-xl font-serif">RSVP Table</h2>
                <p className="text-sm text-white/60 mt-1">Total {rsvpMetrics.total} responses, {rsvpMetrics.attending} attending, {rsvpMetrics.declined} declined.</p>
              </div>
              <button
                type="button"
                onClick={handleExportCsv}
                disabled={rsvpSummaryRows.length === 0}
                aria-label="Download RSVP CSV"
                className="h-9 w-9 rounded-full border border-[rgba(212,175,55,0.45)] bg-black/40 text-white flex items-center justify-center disabled:opacity-40"
              >
                <Download size={16} />
              </button>
            </div>
            <div className="mb-4 space-y-2">
              <p className="text-xs uppercase tracking-[0.12em] text-white/60">Columns for table and CSV</p>
              <div className="flex flex-wrap gap-2">
                {RSVP_COLUMNS.map((column) => (
                  <label key={column.id} className="inline-flex items-center gap-2 rounded-md border border-white/15 bg-[var(--surface)] px-2.5 py-1.5 text-xs text-white/85">
                    <input type="checkbox" checked={selectedColumnIds.includes(column.id)} onChange={() => toggleColumn(column.id)} />
                    <span>{column.label}</span>
                  </label>
                ))}
              </div>
            </div>
            {rsvpSummaryRows.length === 0 ? (
              <p className="text-sm text-white/60">No RSVP responses yet.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="text-left text-white/60 border-b border-white/10">
                      {visibleColumns.map((column) => <th key={column.id} className="py-2">{column.label}</th>)}
                    </tr>
                  </thead>
                  <tbody>
                    {rsvpSummaryRows.map((row) => (
                      <tr key={row.guest_id} className="border-b border-white/5">
                        {visibleColumns.map((column) => <td key={`${row.guest_id}-${column.id}`} className="py-2 text-white/80">{column.getValue(row)}</td>)}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        ) : null}

        {activeTab === "wishes" ? (
          <section className="border border-[var(--border)] rounded-xl p-5 bg-[var(--card)]">
            <div className="mb-4">
              <h2 className="text-xl font-serif">Wish Moderation</h2>
              <p className="text-sm text-white/60 mt-1">{pendingWishes.length} pending, {wishes.length - pendingWishes.length} approved.</p>
            </div>
            {wishes.length === 0 ? (
              <p className="text-sm text-white/60">No wishes yet.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="text-left text-white/60 border-b border-white/10">
                      <th className="py-2">Guest</th>
                      <th className="py-2">Message</th>
                      <th className="py-2">Status</th>
                      <th className="py-2">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {wishes.map((wish) => (
                      <tr key={wish.id} className="border-b border-white/5">
                        <td className="py-2">{wish.author_name}</td>
                        <td className="py-2 text-white/75">{wish.content}</td>
                        <td className="py-2">{wish.is_approved ? "Approved" : "Pending"}</td>
                        <td className="py-2">
                          <div className="flex flex-wrap gap-2">
                            {!wish.is_approved ? <Button variant="outline" onClick={() => void handleWishApprove(wish.id)}>Approve</Button> : null}
                            <Button variant="outline" onClick={() => void handleWishDelete(wish.id)}>Delete</Button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        ) : null}
      </div>
    </main>
  );
}
