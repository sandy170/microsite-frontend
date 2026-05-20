'use client';

import { FormEvent, use, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";

import { Button } from "@/components/ui/Button";
import { PortalSettingsMenu } from "@/components/ui/PortalSettingsMenu";
import {
  adminApproveWish,
  adminChangePassword,
  adminCreateCouple,
  adminCreateGallery,
  adminCreateMicrosite,
  adminCreatePhotographer,
  adminGetGalleryDeliveryTimeline,
  adminGetMe,
  adminGetInteractionState,
  adminGetMicrositeContent,
  adminGetMicrositeRecovery,
  adminGetOperationalHealth,
  adminListCouples,
  adminListGalleryReleases,
  adminListGalleries,
  adminListImages,
  adminListPhotographers,
  adminListPortalUsers,
  adminListRsvps,
  adminListWishes,
  adminLogout,
  adminPostAnnouncement,
  adminCreatePortalUser,
  adminInvitePortalUser,
  adminRefresh,
  adminResendPortalInvite,
  adminSetDownloadPolicy,
  adminUpdateMicrositeContent,
  adminUpdateMicrositeVisibility,
  adminUploadImage,
} from "@/lib/adminClient";
import type { ApiCouple, ApiGallery, ApiGalleryDeliveryTimeline, ApiGalleryRelease, ApiImage, ApiMicrositeContent, ApiMicrositeRecovery, ApiOperationalHealth, ApiPhotographer, ApiRsvp, ApiUser, ApiWish } from "@/lib/api";
import { buildMicrositePublicUrl } from "@/lib/domainRouting";

type EventSummary = {
  attending: boolean;
  adults: number;
  kids: number;
};

type GuestRsvpSummary = {
  guest_id: number;
  guest_name: string;
  guest_email: string;
  guest_phone: string;
  haldi: EventSummary;
  wedding: EventSummary;
  note: string;
};

type StatusTone = "info" | "success" | "error";

function formatReleaseTime(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Release recorded";
  return new Intl.DateTimeFormat(undefined, {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(date);
}

function formatTimelineTime(value: string | null): string {
  if (!value) return "Time unavailable";
  return formatReleaseTime(value);
}

function formatDiagnosticTime(value: string | null): string {
  if (!value) return "Not recorded";
  return formatReleaseTime(value);
}

function formatSignedDelta(value: number): string {
  if (value > 0) return `+${value}`;
  return String(value);
}

function readableTokenState(value: string): string {
  return value.replaceAll("_", " ");
}

function emptyEventSummary(): EventSummary {
  return { attending: false, adults: 0, kids: 0 };
}

function summarizeRsvps(rows: ApiRsvp[]): GuestRsvpSummary[] {
  const byGuest = new Map<number, GuestRsvpSummary>();
  for (const row of rows) {
    if (!byGuest.has(row.id)) {
      byGuest.set(row.id, {
        guest_id: row.id,
        guest_name: row.full_name || "",
        guest_email: row.email || "",
        guest_phone: row.phone || "",
        haldi: emptyEventSummary(),
        wedding: emptyEventSummary(),
        note: row.message || "",
      });
    }
    const summary = byGuest.get(row.id);
    if (!summary) continue;

    for (const event of row.events) {
      const eventName = (event.event_title || "").trim().toLowerCase();
      const target = eventName.includes("haldi")
        ? summary.haldi
        : eventName.includes("wedding")
          ? summary.wedding
          : null;

      if (target) {
        target.attending = row.attending;
        target.adults = event.adults;
        target.kids = event.kids;
      }
    }
  }
  return Array.from(byGuest.values());
}

export default function AdminDashboardPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = use(params);
  const router = useRouter();
  const [user, setUser] = useState<ApiUser | null>(null);
  const [content, setContent] = useState<ApiMicrositeContent | null>(null);
  const [photographers, setPhotographers] = useState<ApiPhotographer[]>([]);
  const [couples, setCouples] = useState<ApiCouple[]>([]);
  const [galleries, setGalleries] = useState<ApiGallery[]>([]);
  const [pendingWishes, setPendingWishes] = useState<ApiWish[]>([]);
  const [rsvps, setRsvps] = useState<ApiRsvp[]>([]);
  const [galleryReleases, setGalleryReleases] = useState<ApiGalleryRelease[]>([]);
  const [galleryDeliveryTimeline, setGalleryDeliveryTimeline] = useState<ApiGalleryDeliveryTimeline | null>(null);
  const [operationalHealthSnapshot, setOperationalHealthSnapshot] = useState<ApiOperationalHealth | null>(null);
  const [micrositeRecovery, setMicrositeRecovery] = useState<ApiMicrositeRecovery | null>(null);
  const [status, setStatus] = useState<string | null>(null);
  const [statusTone, setStatusTone] = useState<StatusTone>("info");

  const [galleryTitle, setGalleryTitle] = useState("");
  const [announcementTitle, setAnnouncementTitle] = useState("");
  const [announcementBody, setAnnouncementBody] = useState("");
  const [selectedGalleryId, setSelectedGalleryId] = useState<number | null>(null);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [isPublic, setIsPublic] = useState(true);
  const [downloadPolicy, setDownloadPolicy] = useState<"guests" | "none" | "couple_only">("guests");
  const [topLikedPhotos, setTopLikedPhotos] = useState<Array<{ image: ApiImage; likes: number }>>([]);
  const [photographerPortalUser, setPhotographerPortalUser] = useState<ApiUser | null>(null);
  const [couplePortalUser, setCouplePortalUser] = useState<ApiUser | null>(null);
  const [setupPhotographerName, setSetupPhotographerName] = useState("");
  const [setupPhotographerSlug, setSetupPhotographerSlug] = useState("");
  const [setupPhotographerEmail, setSetupPhotographerEmail] = useState("");
  const [setupBrideName, setSetupBrideName] = useState("");
  const [setupGroomName, setSetupGroomName] = useState("");
  const [micrositeSlugValue, setMicrositeSlugValue] = useState("");
  const [selectedPhotographerId, setSelectedPhotographerId] = useState<number | null>(null);
  const [selectedCoupleId, setSelectedCoupleId] = useState<number | null>(null);
  const [photographerEmail, setPhotographerEmail] = useState("");
  const [photographerName, setPhotographerName] = useState("");
  const [photographerPassword, setPhotographerPassword] = useState("");
  const [photographerSendInviteLink, setPhotographerSendInviteLink] = useState(true);
  const [coupleEmail, setCoupleEmail] = useState("");
  const [coupleName, setCoupleName] = useState("");
  const [couplePassword, setCouplePassword] = useState("");
  const [coupleSendInviteLink, setCoupleSendInviteLink] = useState(true);
  const [rsvpEmailEnabled, setRsvpEmailEnabled] = useState(true);
  const [guestRsvpConfirmationEnabled, setGuestRsvpConfirmationEnabled] = useState(false);
  const [wishEmailEnabled, setWishEmailEnabled] = useState(true);
  const [guestPhotoUploadEmailEnabled, setGuestPhotoUploadEmailEnabled] = useState(true);
  const [galleryPublishedEmailEnabled, setGalleryPublishedEmailEnabled] = useState(true);
  const [downloadActivityEmailEnabled, setDownloadActivityEmailEnabled] = useState(true);
  const [eventReminderEnabled, setEventReminderEnabled] = useState(false);
  const [eventReminderSummaryEnabled, setEventReminderSummaryEnabled] = useState(true);
  const [isCreatingPhotographerProfile, setIsCreatingPhotographerProfile] = useState(false);
  const [isCreatingCoupleProfile, setIsCreatingCoupleProfile] = useState(false);
  const [isCreatingMicrosite, setIsCreatingMicrosite] = useState(false);
  const [isCreatingPhotographerAccount, setIsCreatingPhotographerAccount] = useState(false);
  const [isCreatingCoupleAccount, setIsCreatingCoupleAccount] = useState(false);
  const [resendingInviteUserId, setResendingInviteUserId] = useState<number | null>(null);
  const [isSavingNotificationSettings, setIsSavingNotificationSettings] = useState(false);
  const [isUploadingPhoto, setIsUploadingPhoto] = useState(false);

  const micrositeId = content?.microsite.id;
  const micrositeName = useMemo(() => {
    if (!content) return slug;
    return content.couple_display_name;
  }, [content, slug]);
  const rsvpSummaryRows = useMemo(() => summarizeRsvps(rsvps), [rsvps]);
  const setupChecklist = useMemo(
    () => [
      {
        label: "Photographer profile",
        done: photographers.length > 0,
        detail: photographers.length > 0
          ? `${photographers.length} profile${photographers.length === 1 ? "" : "s"} available`
          : "Create the photographer record first.",
      },
      {
        label: "Couple profile",
        done: couples.length > 0,
        detail: couples.length > 0
          ? `${couples.length} couple profile${couples.length === 1 ? "" : "s"} available`
          : "Create the couple record before the microsite.",
      },
      {
        label: "Microsite link",
        done: Boolean(content?.microsite?.id),
        detail: content?.microsite?.slug
          ? `Current microsite: ${content.microsite.slug}`
          : "Create a microsite to unlock invitations, galleries, and policy controls.",
      },
      {
        label: "Portal access",
        done: Boolean(photographerPortalUser && couplePortalUser),
        detail: photographerPortalUser && couplePortalUser
          ? `Photographer login: ${photographerPortalUser.email}. Couple login: ${couplePortalUser.email}.`
          : content?.microsite?.photographer_id && content?.couple?.id
            ? "Create or invite both portal users so the handoff is truly launch-ready."
            : "Link both personas before sending invites.",
      },
    ],
    [content, couplePortalUser, couples.length, photographerPortalUser, photographers.length]
  );
  const completedSetupSteps = setupChecklist.filter((item) => item.done).length;
  const selectedGallery = useMemo(
    () => galleries.find((gallery) => gallery.id === selectedGalleryId) ?? null,
    [galleries, selectedGalleryId]
  );
  const latestGalleryRelease = galleryReleases[0] ?? null;
  const deliveryLatestRelease = galleryDeliveryTimeline?.latest_release ?? latestGalleryRelease;
  const deliveryNeedsRelease = galleryDeliveryTimeline?.needs_release ?? !deliveryLatestRelease;
  const micrositePublicUrl = useMemo(() => {
    if (!content) return null;
    const origin = typeof window === "undefined" ? undefined : window.location.origin;
    return buildMicrositePublicUrl(
      {
        custom_domain: content.microsite.custom_domain,
        slug: content.microsite.slug,
      },
      origin,
    );
  }, [content]);
  const nextSetupAction = useMemo(() => {
    if (photographers.length === 0) {
      return "Create the photographer profile first so the same studio record can be reused across future microsites.";
    }
    if (couples.length === 0) {
      return "Create the couple profile next so the microsite can be linked to the correct people.";
    }
    if (!content?.microsite?.id) {
      return "Create the microsite link next so invites, galleries, and privacy controls have a real destination.";
    }
    if (!photographerPortalUser) {
      return "Create or invite the photographer portal user next so the media handoff is no longer blocked on admin support.";
    }
    if (!couplePortalUser) {
      return "Create or invite the couple portal user next so the launch handoff includes a verified sign-in path.";
    }
    return "The core setup path is ready. Use the recovery shortcuts below to verify access, preview the microsite, or lock it down before changes.";
  }, [content?.microsite?.id, couplePortalUser, couples.length, photographerPortalUser, photographers.length]);
  const operationalHealth = useMemo(
    () => [
      {
        label: "Guest access",
        state: isPublic ? "ok" : "warning",
        detail: isPublic ? "Microsite is public." : "Microsite is private.",
      },
      {
        label: "Portal accounts",
        state: photographerPortalUser && couplePortalUser ? "ok" : "warning",
        detail: photographerPortalUser && couplePortalUser
          ? "Photographer and couple access are both present."
          : "One or more role accounts still need setup or recovery.",
      },
      {
        label: "Gallery handoff",
        state: deliveryLatestRelease && !deliveryNeedsRelease ? "ok" : "warning",
        detail: deliveryLatestRelease
          ? deliveryNeedsRelease
            ? "Selected gallery changed after the latest release."
            : `Latest release: ${formatReleaseTime(deliveryLatestRelease.released_at)}.`
          : "No release history for the selected gallery.",
      },
      {
        label: "Moderation queue",
        state: pendingWishes.length === 0 ? "ok" : "warning",
        detail: pendingWishes.length === 0
          ? "No pending wishes need review."
          : `${pendingWishes.length} wish${pendingWishes.length === 1 ? "" : "es"} waiting for approval.`,
      },
      {
        label: "Download policy",
        state: downloadPolicy === "none" ? "warning" : "ok",
        detail: downloadPolicy === "guests"
          ? "Guests can download approved photos."
          : downloadPolicy === "couple_only"
            ? "Downloads are limited to the couple."
            : "Guest downloads are disabled.",
      },
      {
        label: "RSVP activity",
        state: rsvps.length > 0 ? "ok" : "warning",
        detail: rsvps.length > 0
          ? `${rsvps.length} RSVP response${rsvps.length === 1 ? "" : "s"} received.`
          : "No RSVP responses received yet.",
      },
    ],
    [couplePortalUser, deliveryLatestRelease, deliveryNeedsRelease, downloadPolicy, isPublic, pendingWishes.length, photographerPortalUser, rsvps.length]
  );
  const backendOperationalSignals = operationalHealthSnapshot?.signals ?? [];
  const warningHealthCount = operationalHealth.filter((item) => item.state === "warning").length + (operationalHealthSnapshot?.warning_count ?? 0);
  const recoveryGroups = micrositeRecovery?.groups ?? [];
  const recoveryPortalDiagnostics = micrositeRecovery?.portal_diagnostics ?? [];
  const recoveryRunbooks = micrositeRecovery?.runbooks ?? [];

  function showStatus(message: string, tone: StatusTone = "info") {
    setStatus(message);
    setStatusTone(tone);
  }

  async function refreshRecoveryPanel() {
    try {
      setMicrositeRecovery(await adminGetMicrositeRecovery(slug));
    } catch {
      setMicrositeRecovery(null);
    }
  }

  async function loadSetupData() {
    const [photographerRows, coupleRows] = await Promise.all([
      adminListPhotographers(),
      adminListCouples(),
    ]);
    setPhotographers(photographerRows);
    setCouples(coupleRows);
    setSelectedPhotographerId((current) => current ?? photographerRows[0]?.id ?? null);
    setSelectedCoupleId((current) => current ?? coupleRows[0]?.id ?? null);
  }

  async function loadPortalAccessState(micrositeContent: ApiMicrositeContent) {
    const [photographerUsers, coupleUsers] = await Promise.all([
      micrositeContent.microsite.photographer_id
        ? adminListPortalUsers({
            role: "photographer",
            photographer_id: micrositeContent.microsite.photographer_id,
          })
        : Promise.resolve([]),
      micrositeContent.couple.id
        ? adminListPortalUsers({
            role: "couple",
            couple_id: micrositeContent.couple.id,
          })
        : Promise.resolve([]),
    ]);

    setPhotographerPortalUser(photographerUsers[0] ?? null);
    setCouplePortalUser(coupleUsers[0] ?? null);
  }

  useEffect(() => {
    async function load() {
      try {
        const [me, micrositeContent] = await Promise.all([
          adminGetMe(),
          adminGetMicrositeContent(slug),
        ]);
        await loadSetupData();
        if (!micrositeContent) {
          showStatus("Microsite not found", "error");
          setUser(me);
          return;
        }
        setUser(me);
        setContent(micrositeContent);
        setIsPublic(micrositeContent.microsite.is_public);
        setRsvpEmailEnabled(micrositeContent.microsite.rsvp_email_notifications_enabled ?? true);
        setGuestRsvpConfirmationEnabled(micrositeContent.microsite.guest_rsvp_confirmation_enabled ?? false);
        setWishEmailEnabled(micrositeContent.microsite.wish_email_notifications_enabled ?? true);
        setGuestPhotoUploadEmailEnabled(micrositeContent.microsite.guest_photo_upload_notifications_enabled ?? true);
        setGalleryPublishedEmailEnabled(micrositeContent.microsite.gallery_published_notifications_enabled ?? true);
        setDownloadActivityEmailEnabled(micrositeContent.microsite.download_activity_notifications_enabled ?? true);
        setEventReminderEnabled(micrositeContent.microsite.event_reminder_enabled ?? false);
        setEventReminderSummaryEnabled(micrositeContent.microsite.event_reminder_summary_enabled ?? true);
        const interactionState = await adminGetInteractionState(micrositeContent.microsite.id, "admin");
        if (
          interactionState.download_policy === "guests" ||
          interactionState.download_policy === "none" ||
          interactionState.download_policy === "couple_only"
        ) {
          setDownloadPolicy(interactionState.download_policy);
        }

        const [galleryRows, wishRows, rsvpRows, operationalHealth, recovery] = await Promise.all([
          adminListGalleries(micrositeContent.microsite.id),
          adminListWishes(micrositeContent.microsite.id, false),
          adminListRsvps(micrositeContent.microsite.id),
          adminGetOperationalHealth(),
          adminGetMicrositeRecovery(slug),
        ]);
        await loadPortalAccessState(micrositeContent);
        setGalleries(galleryRows);
        setOperationalHealthSnapshot(operationalHealth);
        setMicrositeRecovery(recovery);
        setSelectedGalleryId(galleryRows[0]?.id ?? null);
        setPendingWishes(wishRows.filter((w) => !w.is_approved));
        setRsvps(rsvpRows);

        const imageRowsByGallery = await Promise.all(
          galleryRows.map((gallery) => adminListImages(gallery.id, false))
        );
        const imageMap = new Map<number, ApiImage>();
        imageRowsByGallery.flat().forEach((image) => {
          imageMap.set(image.id, image);
        });
        const ranking = Object.entries(interactionState.favorite_count_by_image)
          .map(([imageId, likes]) => {
            const image = imageMap.get(Number(imageId));
            return image ? { image, likes } : null;
          })
          .filter((entry): entry is { image: ApiImage; likes: number } => Boolean(entry))
          .sort((a, b) => b.likes - a.likes)
          .slice(0, 8);
        setTopLikedPhotos(ranking);
      } catch (err) {
        const message = err instanceof Error ? err.message : "Failed to load dashboard";
        if (message.includes("401")) {
          router.replace(`/admin/login?next=/admin/${slug}/dashboard`);
          return;
        }
        showStatus(message, "error");
      }
    }
    void load();
  }, [router, slug]);

  useEffect(() => {
    const interval = setInterval(() => {
      void adminRefresh().catch(() => {
        router.replace(`/admin/login?next=/admin/${slug}/dashboard`);
      });
    }, 10 * 60 * 1000);
    return () => clearInterval(interval);
  }, [router, slug]);

  useEffect(() => {
    if (!selectedGalleryId) {
      setGalleryReleases([]);
      setGalleryDeliveryTimeline(null);
      return;
    }
    void Promise.all([
      adminListGalleryReleases(selectedGalleryId),
      adminGetGalleryDeliveryTimeline(selectedGalleryId),
    ])
      .then(([releases, timeline]) => {
        setGalleryReleases(releases);
        setGalleryDeliveryTimeline(timeline);
      })
      .catch(() => {
        setGalleryReleases([]);
        setGalleryDeliveryTimeline(null);
      });
  }, [selectedGalleryId]);

  async function handleCreateGallery(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!micrositeId) return;
    try {
      const created = await adminCreateGallery({
        microsite_id: micrositeId,
        title: galleryTitle,
        is_public: true,
      });
      setGalleries((prev) => [created, ...prev]);
      setGalleryTitle("");
      await refreshRecoveryPanel();
      showStatus("Gallery created.", "success");
      if (!selectedGalleryId) setSelectedGalleryId(created.id);
    } catch (err) {
      showStatus(err instanceof Error ? err.message : "Failed to create gallery", "error");
    }
  }

  async function handleUploadPhoto(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selectedGalleryId || !selectedFile) return;
    setIsUploadingPhoto(true);
    try {
      await adminUploadImage({ gallery_id: selectedGalleryId, file: selectedFile });
      const timeline = await adminGetGalleryDeliveryTimeline(selectedGalleryId);
      setGalleryDeliveryTimeline(timeline);
      await refreshRecoveryPanel();
      setSelectedFile(null);
      showStatus(`Photo uploaded to ${selectedGallery?.title ?? "the selected gallery"}.`, "success");
    } catch (err) {
      showStatus(err instanceof Error ? err.message : "Photo upload failed", "error");
    } finally {
      setIsUploadingPhoto(false);
    }
  }

  async function handleApproveWish(wishId: number) {
    try {
      await adminApproveWish(wishId);
      setPendingWishes((prev) => prev.filter((wish) => wish.id !== wishId));
      showStatus("Wish approved.", "success");
    } catch (err) {
      showStatus(err instanceof Error ? err.message : "Approval failed", "error");
    }
  }

  async function handleAnnouncement(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!micrositeId) return;
    try {
      await adminPostAnnouncement({
        microsite_id: micrositeId,
        title: announcementTitle,
        body: announcementBody,
      });
      setAnnouncementTitle("");
      setAnnouncementBody("");
      showStatus("Announcement posted.", "success");
    } catch (err) {
      showStatus(err instanceof Error ? err.message : "Failed to post announcement", "error");
    }
  }

  async function handleVisibilityUpdate(nextValue: boolean) {
    try {
      await adminUpdateMicrositeVisibility(slug, nextValue);
      setIsPublic(nextValue);
      await refreshRecoveryPanel();
      showStatus(`Microsite is now ${nextValue ? "public" : "private"}.`, "success");
    } catch (err) {
      showStatus(err instanceof Error ? err.message : "Failed to update visibility", "error");
    }
  }

  function handleDownloadPolicyUpdate(value: "guests" | "none" | "couple_only") {
    void (async () => {
      if (!micrositeId) return;
      try {
        await adminSetDownloadPolicy(micrositeId, value);
        setDownloadPolicy(value);
        await refreshRecoveryPanel();
        showStatus(`Download policy set to ${value.replace("_", " ")}.`, "success");
      } catch (err) {
        showStatus(err instanceof Error ? err.message : "Failed to update download policy", "error");
      }
    })();
  }

  async function handleNotificationSettingsSave(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setIsSavingNotificationSettings(true);
    try {
      const updated = await adminUpdateMicrositeContent(slug, {
        rsvp_email_notifications_enabled: rsvpEmailEnabled,
        guest_rsvp_confirmation_enabled: guestRsvpConfirmationEnabled,
        wish_email_notifications_enabled: wishEmailEnabled,
        guest_photo_upload_notifications_enabled: guestPhotoUploadEmailEnabled,
        gallery_published_notifications_enabled: galleryPublishedEmailEnabled,
        download_activity_notifications_enabled: downloadActivityEmailEnabled,
        event_reminder_enabled: eventReminderEnabled,
        event_reminder_summary_enabled: eventReminderSummaryEnabled,
      });
      setContent(updated);
      showStatus("Notification settings updated.", "success");
    } catch (err) {
      showStatus(err instanceof Error ? err.message : "Failed to update notification settings", "error");
    } finally {
      setIsSavingNotificationSettings(false);
    }
  }

  async function handleLogout() {
    await adminLogout();
    router.push("/admin/login");
  }

  async function handleChangePassword(currentPassword: string, newPassword: string) {
    return adminChangePassword(currentPassword, newPassword);
  }

  async function handleCreatePhotographerProfile(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setIsCreatingPhotographerProfile(true);
    try {
      const created = await adminCreatePhotographer({
        name: setupPhotographerName.trim(),
        slug: setupPhotographerSlug.trim(),
        email: setupPhotographerEmail.trim(),
      });
      await loadSetupData();
      setSelectedPhotographerId(created.id);
      setSetupPhotographerName("");
      setSetupPhotographerSlug("");
      setSetupPhotographerEmail("");
      showStatus(`Photographer profile created: ${created.name}.`, "success");
    } catch (err) {
      showStatus(err instanceof Error ? err.message : "Failed to create photographer profile", "error");
    } finally {
      setIsCreatingPhotographerProfile(false);
    }
  }

  async function handleCreateCoupleProfile(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setIsCreatingCoupleProfile(true);
    try {
      const created = await adminCreateCouple({
        bride_name: setupBrideName.trim(),
        groom_name: setupGroomName.trim(),
      });
      await loadSetupData();
      setSelectedCoupleId(created.id);
      setSetupBrideName("");
      setSetupGroomName("");
      showStatus(`Couple profile created: ${created.bride_name} & ${created.groom_name}.`, "success");
    } catch (err) {
      showStatus(err instanceof Error ? err.message : "Failed to create couple profile", "error");
    } finally {
      setIsCreatingCoupleProfile(false);
    }
  }

  async function handleCreateMicrosite(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selectedPhotographerId || !selectedCoupleId) {
      showStatus("Select both a photographer and a couple before creating a microsite.", "error");
      return;
    }
    setIsCreatingMicrosite(true);
    try {
      const created = await adminCreateMicrosite({
        slug: micrositeSlugValue.trim(),
        photographer_id: selectedPhotographerId,
        couple_id: selectedCoupleId,
        is_public: true,
      });
      showStatus(`Microsite created: ${created.slug}. Redirecting to setup details...`, "success");
      router.push(`/admin/${created.slug}/dashboard`);
    } catch (err) {
      showStatus(err instanceof Error ? err.message : "Failed to create microsite", "error");
    } finally {
      setIsCreatingMicrosite(false);
    }
  }

  async function handleCreatePhotographerAccount(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!content) return;
    setIsCreatingPhotographerAccount(true);
    try {
      const created = photographerSendInviteLink
        ? await adminInvitePortalUser({
            email: photographerEmail.trim(),
            full_name: photographerName.trim(),
            role: "photographer",
            photographer_id: content.microsite.photographer_id ?? undefined,
          })
        : await adminCreatePortalUser({
            email: photographerEmail.trim(),
            full_name: photographerName.trim(),
            password: photographerPassword,
            role: "photographer",
            photographer_id: content.microsite.photographer_id ?? undefined,
          });
      showStatus(
        photographerSendInviteLink
          ? `Photographer invite link sent: ${created.email}`
          : `Photographer account created: ${created.email}`,
        "success"
      );
      setPhotographerPortalUser(created);
      await refreshRecoveryPanel();
      setPhotographerEmail("");
      setPhotographerName("");
      setPhotographerPassword("");
    } catch (err) {
      showStatus(err instanceof Error ? err.message : "Failed to create photographer account", "error");
    } finally {
      setIsCreatingPhotographerAccount(false);
    }
  }

  async function handleCreateCoupleAccount(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!content) return;
    setIsCreatingCoupleAccount(true);
    try {
      const created = coupleSendInviteLink
        ? await adminInvitePortalUser({
            email: coupleEmail.trim(),
            full_name: coupleName.trim(),
            role: "couple",
            couple_id: content.couple.id,
          })
        : await adminCreatePortalUser({
            email: coupleEmail.trim(),
            full_name: coupleName.trim(),
            password: couplePassword,
            role: "couple",
            couple_id: content.couple.id,
          });
      showStatus(
        coupleSendInviteLink
          ? `Couple invite link sent: ${created.email}`
          : `Couple account created: ${created.email}`,
        "success"
      );
      setCouplePortalUser(created);
      await refreshRecoveryPanel();
      setCoupleEmail("");
      setCoupleName("");
      setCouplePassword("");
    } catch (err) {
      showStatus(err instanceof Error ? err.message : "Failed to create couple account", "error");
    } finally {
      setIsCreatingCoupleAccount(false);
    }
  }

  async function handleResendPortalInvite(portalUser: ApiUser) {
    setResendingInviteUserId(portalUser.id);
    try {
      const detail = await adminResendPortalInvite(portalUser.id);
      await refreshRecoveryPanel();
      showStatus(detail, "success");
    } catch (err) {
      showStatus(err instanceof Error ? err.message : "Failed to resend invite link", "error");
    } finally {
      setResendingInviteUserId(null);
    }
  }

  return (
    <main className="min-h-screen bg-black text-white px-6 py-8 md:px-12">
      <div className="max-w-6xl mx-auto space-y-8">
        <header className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 border border-white/10 rounded-xl p-5 bg-zinc-900/30">
          <div>
            <p className="text-xs uppercase tracking-[0.16em] text-white/50">Admin Dashboard</p>
            <h1 className="text-3xl font-serif mt-1">{micrositeName}</h1>
            <p className="text-sm text-white/60 mt-1">
              Logged in as {user?.full_name || "loading..."} ({user?.role || "unknown"})
            </p>
          </div>
          <PortalSettingsMenu onChangePassword={handleChangePassword} onLogout={handleLogout} />
        </header>

        {status ? (
          <div
            className={`rounded-lg px-4 py-3 text-sm ${
              statusTone === "success"
                ? "border border-emerald-400/25 bg-emerald-500/10 text-emerald-100"
                : statusTone === "error"
                  ? "border border-rose-400/25 bg-rose-500/10 text-rose-100"
                  : "border border-white/10 bg-zinc-900/50 text-white/80"
            }`}
          >
            {status}
          </div>
        ) : null}

        <section className="border border-white/10 rounded-xl p-5 bg-zinc-900/30 space-y-5">
          <div className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
            <div>
              <p className="text-xs uppercase tracking-[0.16em] text-white/50">Guided Setup</p>
              <h2 className="mt-1 text-2xl font-serif">Operational readiness for this microsite</h2>
              <p className="mt-2 max-w-2xl text-sm text-white/60">
                Use this sequence to create the people records, link the microsite, then grant portal access.
                It turns provisioning into a predictable path instead of a memory test.
              </p>
            </div>
            <div className="rounded-xl border border-[rgba(212,175,55,0.2)] bg-[rgba(212,175,55,0.08)] px-4 py-3 text-sm text-white/85">
              {completedSetupSteps} of {setupChecklist.length} setup steps ready
            </div>
          </div>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
            {setupChecklist.map((item) => (
              <article
                key={item.label}
                className={`rounded-xl border p-4 ${
                  item.done
                    ? "border-emerald-400/20 bg-emerald-500/8"
                    : "border-white/10 bg-black/20"
                }`}
              >
                <p className="text-xs uppercase tracking-[0.14em] text-white/45">{item.label}</p>
                <p className={`mt-3 text-lg font-medium ${item.done ? "text-emerald-200" : "text-white/85"}`}>
                  {item.done ? "Ready" : "Needs action"}
                </p>
                <p className="mt-2 text-sm leading-6 text-white/60">{item.detail}</p>
              </article>
            ))}
          </div>
          <div className="grid grid-cols-1 gap-4 xl:grid-cols-[minmax(0,1.1fr),minmax(0,0.9fr)]">
            <article className="rounded-xl border border-[rgba(212,175,55,0.2)] bg-[rgba(212,175,55,0.08)] p-4">
              <p className="text-xs uppercase tracking-[0.14em] text-white/45">Recommended next action</p>
              <p className="mt-3 text-base font-medium text-white/90">{nextSetupAction}</p>
            </article>
            <article className="rounded-xl border border-white/10 bg-black/20 p-4">
              <p className="text-xs uppercase tracking-[0.14em] text-white/45">Recovery shortcuts</p>
              <div className="mt-3 flex flex-wrap gap-3 text-sm">
                {micrositePublicUrl ? (
                  <a
                    href={micrositePublicUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="rounded-full border border-white/15 px-3 py-2 text-white/80 hover:text-white"
                  >
                    Open microsite
                  </a>
                ) : null}
                <Link href="/photographer/login" className="rounded-full border border-white/15 px-3 py-2 text-white/80 hover:text-white">
                  Photographer login
                </Link>
                <Link href="/couple/login" className="rounded-full border border-white/15 px-3 py-2 text-white/80 hover:text-white">
                  Couple login
                </Link>
                <Link href="/photographer/forgot-password" className="rounded-full border border-white/15 px-3 py-2 text-white/80 hover:text-white">
                  Photographer recovery
                </Link>
                <Link href="/couple/forgot-password" className="rounded-full border border-white/15 px-3 py-2 text-white/80 hover:text-white">
                  Couple recovery
                </Link>
              </div>
            </article>
          </div>
          <article className="rounded-xl border border-white/10 bg-black/20 p-4">
            <div className="flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
              <div>
                <p className="text-xs uppercase tracking-[0.14em] text-white/45">Gallery Delivery Timeline</p>
                <h3 className="mt-2 text-lg font-serif">
                  {selectedGallery ? selectedGallery.title : "No gallery selected"}
                </h3>
                <p className="mt-2 text-sm text-white/60">
                  {deliveryLatestRelease
                    ? deliveryNeedsRelease
                      ? `Latest handoff was ${formatReleaseTime(deliveryLatestRelease.released_at)}, but the live gallery changed after it.`
                      : `Latest handoff recorded ${formatReleaseTime(deliveryLatestRelease.released_at)} by ${deliveryLatestRelease.released_by_name || deliveryLatestRelease.released_by_email || "a portal user"}.`
                    : "No photographer handoff has been recorded for the selected gallery yet."}
                </p>
              </div>
              <div className={`rounded-full border px-3 py-1.5 text-xs uppercase tracking-[0.12em] ${
                deliveryLatestRelease && !deliveryNeedsRelease ? "border-emerald-300/35 text-emerald-100" : "border-amber-300/35 text-amber-100"
              }`}>
                {deliveryLatestRelease && !deliveryNeedsRelease ? "Current" : "Needs Review"}
              </div>
            </div>
            {galleryDeliveryTimeline ? (
              <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
                {[
                  { label: "Approved", value: galleryDeliveryTimeline.current_summary.approved_images },
                  { label: "Hidden", value: galleryDeliveryTimeline.current_summary.hidden_images },
                  { label: "Featured", value: galleryDeliveryTimeline.current_summary.featured_images },
                  { label: "Family", value: galleryDeliveryTimeline.current_summary.family_images },
                  { label: "Microsite", value: galleryDeliveryTimeline.microsite_is_public ? "Public" : "Private" },
                ].map((item) => (
                  <div key={item.label} className="rounded-lg border border-white/10 bg-zinc-950/50 px-3 py-2">
                    <p className="text-xs uppercase tracking-[0.12em] text-white/40">{item.label}</p>
                    <p className="mt-1 text-sm text-white/85">{item.value}</p>
                  </div>
                ))}
              </div>
            ) : null}
            {galleryDeliveryTimeline?.drift ? (
              <div className="mt-4 rounded-lg border border-amber-300/20 bg-amber-500/8 p-3">
                <p className="text-xs uppercase tracking-[0.12em] text-amber-100/75">Changes since release</p>
                <div className="mt-2 flex flex-wrap gap-2 text-xs text-amber-50/85">
                  {[
                    ["Total", galleryDeliveryTimeline.drift.total_images_delta],
                    ["Approved", galleryDeliveryTimeline.drift.approved_images_delta],
                    ["Hidden", galleryDeliveryTimeline.drift.hidden_images_delta],
                    ["Featured", galleryDeliveryTimeline.drift.featured_images_delta],
                    ["Family", galleryDeliveryTimeline.drift.family_images_delta],
                  ].filter(([, value]) => value !== 0).map(([label, value]) => (
                    <span key={label} className="rounded-full border border-amber-100/15 px-2 py-1">
                      {label}: {formatSignedDelta(Number(value))}
                    </span>
                  ))}
                  {galleryDeliveryTimeline.drift.cover_changed ? <span className="rounded-full border border-amber-100/15 px-2 py-1">Cover changed</span> : null}
                  {galleryDeliveryTimeline.drift.gallery_visibility_changed ? <span className="rounded-full border border-amber-100/15 px-2 py-1">Gallery visibility changed</span> : null}
                  {galleryDeliveryTimeline.drift.microsite_visibility_changed ? <span className="rounded-full border border-amber-100/15 px-2 py-1">Microsite visibility changed</span> : null}
                </div>
              </div>
            ) : null}
            {galleryDeliveryTimeline?.timeline.length ? (
              <div className="mt-4 space-y-2">
                {galleryDeliveryTimeline.timeline.slice(0, 5).map((item, index) => (
                  <div key={`${item.event_type}-${item.release_id ?? item.image_id ?? index}`} className="rounded-lg border border-white/10 bg-zinc-950/40 px-3 py-2">
                    <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
                      <p className="text-sm font-medium text-white/85">{item.label}</p>
                      <p className="text-xs text-white/45">{formatTimelineTime(item.occurred_at)}</p>
                    </div>
                    <p className="mt-1 text-xs leading-5 text-white/55">
                      {item.detail}{item.actor_name ? ` by ${item.actor_name}` : ""}
                    </p>
                  </div>
                ))}
              </div>
            ) : null}
          </article>
          <article className="rounded-xl border border-white/10 bg-black/20 p-4">
            <div className="flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
              <div>
                <p className="text-xs uppercase tracking-[0.14em] text-white/45">System Health</p>
                <h3 className="mt-2 text-lg font-serif">Operational Signals</h3>
                <p className="mt-2 text-sm text-white/60">
                  {warningHealthCount === 0
                    ? "No operational warnings from the current dashboard data."
                    : `${warningHealthCount} signal${warningHealthCount === 1 ? "" : "s"} need review before a calm launch.`}
                </p>
              </div>
              <div className={`rounded-full border px-3 py-1.5 text-xs uppercase tracking-[0.12em] ${
                warningHealthCount === 0 ? "border-emerald-300/35 text-emerald-100" : "border-amber-300/35 text-amber-100"
              }`}>
                {warningHealthCount === 0 ? "Healthy" : "Review"}
              </div>
            </div>
            <div className="mt-4 grid gap-3 md:grid-cols-2 xl:grid-cols-3">
              {[...operationalHealth, ...backendOperationalSignals].map((item, index) => (
                <div
                  key={`${item.label}-${index}`}
                  className={`rounded-lg border px-3 py-3 ${
                    item.state === "ok"
                      ? "border-emerald-300/15 bg-emerald-500/8"
                      : "border-amber-300/20 bg-amber-500/8"
                  }`}
                >
                  <p className="text-xs uppercase tracking-[0.12em] text-white/40">{item.label}</p>
                  <p className={`mt-1 text-sm font-medium ${item.state === "ok" ? "text-emerald-100" : "text-amber-100"}`}>
                    {item.state === "ok" ? "OK" : "Review"}
                  </p>
                  <p className="mt-2 text-xs leading-5 text-white/55">{item.detail}</p>
                </div>
              ))}
            </div>
          </article>

          {micrositeRecovery ? (
            <article className="rounded-xl border border-white/10 bg-black/20 p-4">
              <div className="flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
                <div>
                  <p className="text-xs uppercase tracking-[0.14em] text-white/45">Recovery Command Center</p>
                  <h3 className="mt-2 text-lg font-serif">Support-ready diagnostics</h3>
                  <p className="mt-2 text-sm text-white/60">
                    {micrositeRecovery.status === "ok"
                      ? "Every recovery group is currently clear for this microsite."
                      : `${micrositeRecovery.warning_count} recovery group${micrositeRecovery.warning_count === 1 ? "" : "s"} need operator review.`}
                  </p>
                </div>
                <div className={`rounded-full border px-3 py-1.5 text-xs uppercase tracking-[0.12em] ${
                  micrositeRecovery.status === "ok" ? "border-emerald-300/35 text-emerald-100" : "border-amber-300/35 text-amber-100"
                }`}>
                  {micrositeRecovery.status === "ok" ? "Clear" : "Review"}
                </div>
              </div>

              <div className="mt-4 grid gap-3 md:grid-cols-2 xl:grid-cols-3">
                {recoveryGroups.map((group) => (
                  <div
                    key={group.key}
                    className={`rounded-lg border px-3 py-3 ${
                      group.state === "ok"
                        ? "border-emerald-300/15 bg-emerald-500/8"
                        : "border-amber-300/20 bg-amber-500/8"
                    }`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <p className="text-xs uppercase tracking-[0.12em] text-white/40">{group.label}</p>
                        <p className={`mt-1 text-sm font-medium ${group.state === "ok" ? "text-emerald-100" : "text-amber-100"}`}>
                          {group.state === "ok" ? "OK" : "Review"}
                        </p>
                      </div>
                      <span className="text-xs text-white/45">
                        {group.signals.filter((signal) => signal.state === "warning").length}/{group.signals.length}
                      </span>
                    </div>
                    <p className="mt-2 text-xs leading-5 text-white/55">{group.summary}</p>
                    <ul className="mt-3 space-y-2 text-xs leading-5 text-white/60">
                      {group.signals.slice(0, 3).map((signal) => (
                        <li key={`${group.key}-${signal.label}`}>
                          <span className={signal.state === "ok" ? "text-emerald-100" : "text-amber-100"}>
                            {signal.label}:
                          </span>{" "}
                          {signal.detail}
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>

              <div className="mt-5 grid gap-4 xl:grid-cols-[minmax(0,1fr),minmax(0,1fr)]">
                <div className="rounded-lg border border-white/10 bg-zinc-950/45 p-4">
                  <p className="text-xs uppercase tracking-[0.12em] text-white/40">Account diagnostics</p>
                  <div className="mt-3 grid gap-3">
                    {recoveryPortalDiagnostics.map((diagnostic) => (
                      <div key={diagnostic.role} className="rounded-lg border border-white/10 bg-black/25 px-3 py-3">
                        <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
                          <p className="text-sm font-medium capitalize text-white/85">{diagnostic.role}</p>
                          <p className={`text-xs uppercase tracking-[0.12em] ${
                            diagnostic.link_state === "linked" ? "text-emerald-100" : "text-amber-100"
                          }`}>
                            {diagnostic.link_state}
                          </p>
                        </div>
                        <p className="mt-1 text-xs text-white/55">
                          {diagnostic.email || "No linked email"} - token: {readableTokenState(diagnostic.token_state)}
                        </p>
                        <p className="mt-2 text-xs leading-5 text-white/60">{diagnostic.guidance}</p>
                        <div className="mt-3 grid gap-2 text-xs text-white/50 sm:grid-cols-2">
                          <span>Active invites: {diagnostic.active_invite_token_count}</span>
                          <span>Active resets: {diagnostic.active_reset_token_count}</span>
                          <span>Latest token: {diagnostic.latest_token_purpose || "none"}</span>
                          <span>Expires: {formatDiagnosticTime(diagnostic.latest_token_expires_at)}</span>
                          <span>Email delivery: {diagnostic.latest_delivery_status || "none"}</span>
                          <span>Provider code: {diagnostic.latest_delivery_provider_status_code ?? "-"}</span>
                          <span>Webhook event: {diagnostic.latest_delivery_event || "none"}</span>
                          <span>Delivered: {formatDiagnosticTime(diagnostic.latest_delivery_delivered_at)}</span>
                        </div>
                        <p className="mt-2 text-xs leading-5 text-white/45">
                          {diagnostic.email_delivery_detail}
                          {diagnostic.latest_delivery_error ? ` Last error: ${diagnostic.latest_delivery_error}` : ""}
                          {diagnostic.latest_delivery_event_reason ? ` Event detail: ${diagnostic.latest_delivery_event_reason}` : ""}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="rounded-lg border border-white/10 bg-zinc-950/45 p-4">
                  <p className="text-xs uppercase tracking-[0.12em] text-white/40">Policy decision</p>
                  <p className="mt-2 text-sm font-medium text-white/85">{micrositeRecovery.policy_decision.decision}</p>
                  <p className="mt-2 text-xs leading-5 text-white/60">{micrositeRecovery.policy_decision.rationale}</p>
                  <p className="mt-3 text-xs leading-5 text-white/45">
                    Revisit when: {micrositeRecovery.policy_decision.revisit_when}
                  </p>
                  <div className="mt-4 border-t border-white/10 pt-4">
                    <p className="text-xs uppercase tracking-[0.12em] text-white/40">Support runbooks</p>
                    <div className="mt-3 space-y-3">
                      {recoveryRunbooks.slice(0, 5).map((runbook) => (
                        <details key={runbook.key} className="rounded-lg border border-white/10 bg-black/25 px-3 py-2">
                          <summary className="cursor-pointer text-sm text-white/80">{runbook.title}</summary>
                          <p className="mt-2 text-xs leading-5 text-white/55">{runbook.trigger}</p>
                          <p className="mt-2 text-xs leading-5 text-white/65">{runbook.first_response}</p>
                          <p className="mt-2 text-xs leading-5 text-white/45">{runbook.escalation}</p>
                        </details>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            </article>
          ) : null}
        </section>

        <section className="grid grid-cols-1 gap-6 xl:grid-cols-3">
          <form onSubmit={handleCreatePhotographerProfile} className="border border-white/10 rounded-xl p-5 bg-zinc-900/30 space-y-3">
            <h2 className="text-xl font-serif">Create Photographer Profile</h2>
            <p className="text-sm text-white/60">
              Step 1 of 3. Create the photographer record once so it can be reused across wedding microsites.
            </p>
            <input
              value={setupPhotographerName}
              onChange={(e) => setSetupPhotographerName(e.target.value)}
              placeholder="Photographer name"
              className="w-full rounded-md bg-zinc-950 border border-white/20 px-3 py-2"
              required
            />
            <input
              value={setupPhotographerSlug}
              onChange={(e) => setSetupPhotographerSlug(e.target.value)}
              placeholder="Photographer slug"
              className="w-full rounded-md bg-zinc-950 border border-white/20 px-3 py-2"
              required
            />
            <input
              value={setupPhotographerEmail}
              onChange={(e) => setSetupPhotographerEmail(e.target.value)}
              type="email"
              placeholder="Photographer email"
              className="w-full rounded-md bg-zinc-950 border border-white/20 px-3 py-2"
              required
            />
            <p className="text-xs text-white/55">{photographers.length} photographer profiles available</p>
            <Button type="submit" disabled={isCreatingPhotographerProfile}>
              {isCreatingPhotographerProfile ? "Creating..." : "Create Photographer"}
            </Button>
          </form>

          <form onSubmit={handleCreateCoupleProfile} className="border border-white/10 rounded-xl p-5 bg-zinc-900/30 space-y-3">
            <h2 className="text-xl font-serif">Create Couple Profile</h2>
            <p className="text-sm text-white/60">
              Step 2 of 3. Add the couple identity before linking it to a public-facing microsite.
            </p>
            <input
              value={setupBrideName}
              onChange={(e) => setSetupBrideName(e.target.value)}
              placeholder="Bride name"
              className="w-full rounded-md bg-zinc-950 border border-white/20 px-3 py-2"
              required
            />
            <input
              value={setupGroomName}
              onChange={(e) => setSetupGroomName(e.target.value)}
              placeholder="Groom name"
              className="w-full rounded-md bg-zinc-950 border border-white/20 px-3 py-2"
              required
            />
            <p className="text-xs text-white/55">{couples.length} couple profiles available</p>
            <Button type="submit" disabled={isCreatingCoupleProfile}>
              {isCreatingCoupleProfile ? "Creating..." : "Create Couple"}
            </Button>
          </form>

          <form onSubmit={handleCreateMicrosite} className="border border-white/10 rounded-xl p-5 bg-zinc-900/30 space-y-3">
            <h2 className="text-xl font-serif">Create Microsite</h2>
            <p className="text-sm text-white/60">
              Step 3 of 3. Link the photographer and couple, then jump directly into the microsite dashboard to finish access setup.
            </p>
            <input
              value={micrositeSlugValue}
              onChange={(e) => setMicrositeSlugValue(e.target.value)}
              placeholder="Microsite slug"
              className="w-full rounded-md bg-zinc-950 border border-white/20 px-3 py-2"
              required
            />
            <select
              value={selectedPhotographerId ?? ""}
              onChange={(e) => setSelectedPhotographerId(Number(e.target.value))}
              className="w-full rounded-md bg-zinc-950 border border-white/20 px-3 py-2"
              required
            >
              <option value="" disabled>Select photographer</option>
              {photographers.map((photographer) => (
                <option key={photographer.id} value={photographer.id}>
                  {photographer.name} ({photographer.slug})
                </option>
              ))}
            </select>
            <select
              value={selectedCoupleId ?? ""}
              onChange={(e) => setSelectedCoupleId(Number(e.target.value))}
              className="w-full rounded-md bg-zinc-950 border border-white/20 px-3 py-2"
              required
            >
              <option value="" disabled>Select couple</option>
              {couples.map((couple) => (
                <option key={couple.id} value={couple.id}>
                  {couple.bride_name} & {couple.groom_name}
                </option>
              ))}
            </select>
            <p className="text-xs text-white/55">After creation, you will be redirected to that microsite dashboard to invite portal users.</p>
            <Button type="submit" disabled={isCreatingMicrosite}>
              {isCreatingMicrosite ? "Creating..." : "Create Microsite"}
            </Button>
          </form>
        </section>

        <section className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <article className="border border-white/10 rounded-xl p-5 bg-zinc-900/30 space-y-3">
            <div>
              <p className="text-xs uppercase tracking-[0.14em] text-white/45">Portal Access Status</p>
              <h2 className="mt-1 text-xl font-serif">Launch handoff check</h2>
              <p className="mt-2 text-sm text-white/60">
                This confirms whether the linked photographer and couple can actually sign in, not just whether their records are linked.
              </p>
            </div>
            <div className="grid gap-3">
              <div className="rounded-xl border border-white/10 bg-[var(--surface)] px-4 py-3 text-sm text-white/70">
                If someone loses access after launch, send them to the role-specific forgot-password flow first. Only create a replacement account when recovery truly cannot restore the existing one.
              </div>
              {[
                {
                  label: "Photographer portal",
                  user: photographerPortalUser,
                  fallback: "No photographer portal account exists yet. Create one below before handoff.",
                },
                {
                  label: "Couple portal",
                  user: couplePortalUser,
                  fallback: "No couple portal account exists yet. Create one below before handoff.",
                },
              ].map((item) => (
                <div
                  key={item.label}
                  className={`rounded-xl border p-4 ${
                    item.user
                      ? "border-emerald-400/20 bg-emerald-500/8"
                      : "border-white/10 bg-black/20"
                  }`}
                >
                  <p className="text-xs uppercase tracking-[0.14em] text-white/45">{item.label}</p>
                  <p className={`mt-2 text-base font-medium ${item.user ? "text-emerald-200" : "text-white/85"}`}>
                    {item.user ? "Access ready" : "Needs action"}
                  </p>
                  <p className="mt-2 text-sm leading-6 text-white/60">
                    {item.user
                      ? `${item.user.full_name} can sign in with ${item.user.email}. Resend the invite link for assisted recovery, or use forgot-password for self-service recovery after launch.`
                      : item.fallback}
                  </p>
                  {item.user ? (
                    <div className="mt-3">
                      <Button
                        type="button"
                        variant="outline"
                        onClick={() => void handleResendPortalInvite(item.user as ApiUser)}
                        disabled={resendingInviteUserId === item.user.id}
                      >
                        {resendingInviteUserId === item.user.id ? "Sending..." : "Resend Invite Link"}
                      </Button>
                    </div>
                  ) : null}
                </div>
              ))}
            </div>
          </article>

          <form onSubmit={handleCreatePhotographerAccount} className="border border-white/10 rounded-xl p-5 bg-zinc-900/30 space-y-3">
            <h2 className="text-xl font-serif">Create Photographer Portal Account</h2>
            <p className="text-sm text-white/60">
              Use an invite link for the safest handoff, or create a temporary password for immediate assisted setup.
            </p>
            <p className="text-xs text-white/60">
              Linked photographer ID: {content?.microsite.photographer_id ?? "-"}
            </p>
            <input
              value={photographerName}
              onChange={(e) => setPhotographerName(e.target.value)}
              placeholder="Full name"
              className="w-full rounded-md bg-zinc-950 border border-white/20 px-3 py-2"
              required
            />
            <input
              value={photographerEmail}
              onChange={(e) => setPhotographerEmail(e.target.value)}
              type="email"
              placeholder="Email"
              className="w-full rounded-md bg-zinc-950 border border-white/20 px-3 py-2"
              required
            />
            <input
              value={photographerPassword}
              onChange={(e) => setPhotographerPassword(e.target.value)}
              type="password"
              placeholder="Temporary password"
              className="w-full rounded-md bg-zinc-950 border border-white/20 px-3 py-2"
              minLength={8}
              required={!photographerSendInviteLink}
              disabled={photographerSendInviteLink}
            />
            <label className="inline-flex items-center gap-2 text-sm text-white/80">
              <input
                type="checkbox"
                checked={photographerSendInviteLink}
                onChange={(e) => setPhotographerSendInviteLink(e.target.checked)}
              />
              <span>Send invite link instead of temporary password</span>
            </label>
            {photographerPortalUser ? (
              <div className="rounded-lg border border-emerald-400/20 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-100">
                Photographer access already exists for {photographerPortalUser.email}. Use the login or forgot-password flow instead of creating a duplicate account.
              </div>
            ) : null}
            <Button type="submit" disabled={isCreatingPhotographerAccount || Boolean(photographerPortalUser)}>
              {isCreatingPhotographerAccount
                ? "Saving..."
                : photographerSendInviteLink
                  ? "Create + Send Invite Link"
                  : "Create Photographer Account"}
            </Button>
          </form>

          <form onSubmit={handleCreateCoupleAccount} className="border border-white/10 rounded-xl p-5 bg-zinc-900/30 space-y-3">
            <h2 className="text-xl font-serif">Create Couple Portal Account</h2>
            <p className="text-sm text-white/60">
              Invite links keep the recovery path cleaner. Temporary passwords are best only for guided launch support.
            </p>
            <p className="text-xs text-white/60">
              Linked couple ID: {content?.couple.id ?? "-"}
            </p>
            <input
              value={coupleName}
              onChange={(e) => setCoupleName(e.target.value)}
              placeholder="Full name"
              className="w-full rounded-md bg-zinc-950 border border-white/20 px-3 py-2"
              required
            />
            <input
              value={coupleEmail}
              onChange={(e) => setCoupleEmail(e.target.value)}
              type="email"
              placeholder="Email"
              className="w-full rounded-md bg-zinc-950 border border-white/20 px-3 py-2"
              required
            />
            <input
              value={couplePassword}
              onChange={(e) => setCouplePassword(e.target.value)}
              type="password"
              placeholder="Temporary password"
              className="w-full rounded-md bg-zinc-950 border border-white/20 px-3 py-2"
              minLength={8}
              required={!coupleSendInviteLink}
              disabled={coupleSendInviteLink}
            />
            <label className="inline-flex items-center gap-2 text-sm text-white/80">
              <input
                type="checkbox"
                checked={coupleSendInviteLink}
                onChange={(e) => setCoupleSendInviteLink(e.target.checked)}
              />
              <span>Send invite link instead of temporary password</span>
            </label>
            {couplePortalUser ? (
              <div className="rounded-lg border border-emerald-400/20 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-100">
                Couple access already exists for {couplePortalUser.email}. Use the login or forgot-password flow instead of creating a duplicate account.
              </div>
            ) : null}
            <Button type="submit" disabled={isCreatingCoupleAccount || Boolean(couplePortalUser)}>
              {isCreatingCoupleAccount
                ? "Saving..."
                : coupleSendInviteLink
                  ? "Create + Send Invite Link"
                  : "Create Couple Account"}
            </Button>
          </form>
        </section>

        <section className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <form onSubmit={handleNotificationSettingsSave} className="border border-white/10 rounded-xl p-5 bg-zinc-900/30 space-y-4">
            <div className="space-y-1">
              <h2 className="text-xl font-serif">Notification Settings</h2>
              <p className="text-sm text-white/60">
                Control which system emails stay on for this microsite. These settings affect guest confirmations and operator visibility.
              </p>
            </div>
            {[
              {
                label: "Couple: New RSVP",
                checked: rsvpEmailEnabled,
                onChange: setRsvpEmailEnabled,
              },
              {
                label: "Guest: RSVP confirmation",
                checked: guestRsvpConfirmationEnabled,
                onChange: setGuestRsvpConfirmationEnabled,
              },
              {
                label: "Couple: New wish",
                checked: wishEmailEnabled,
                onChange: setWishEmailEnabled,
              },
              {
                label: "Couple: Guest photo upload",
                checked: guestPhotoUploadEmailEnabled,
                onChange: setGuestPhotoUploadEmailEnabled,
              },
              {
                label: "Couple: Gallery published / new photos",
                checked: galleryPublishedEmailEnabled,
                onChange: setGalleryPublishedEmailEnabled,
              },
              {
                label: "Couple: Download activity",
                checked: downloadActivityEmailEnabled,
                onChange: setDownloadActivityEmailEnabled,
              },
              {
                label: "Guest: Event reminder",
                checked: eventReminderEnabled,
                onChange: setEventReminderEnabled,
              },
              {
                label: "Couple: Event reminder summary",
                checked: eventReminderSummaryEnabled,
                onChange: setEventReminderSummaryEnabled,
              },
            ].map((item) => (
              <label key={item.label} className="inline-flex items-center gap-2 text-sm text-white/80">
                <input
                  type="checkbox"
                  checked={item.checked}
                  onChange={(e) => item.onChange(e.target.checked)}
                />
                <span>{item.label}</span>
              </label>
            ))}
            <div>
              <Button type="submit" disabled={isSavingNotificationSettings}>
                {isSavingNotificationSettings ? "Saving..." : "Save Notification Settings"}
              </Button>
            </div>
          </form>

          <div className="border border-white/10 rounded-xl p-5 bg-zinc-900/30 space-y-3">
            <h2 className="text-xl font-serif">Privacy Controls</h2>
            <p className="text-sm text-white/60">
              Public keeps the microsite open to guests. Private requires the access gate and is safer during setup or corrections.
            </p>
            <p className="text-sm text-white/70">
              Visibility: <span className="uppercase">{isPublic ? "Public" : "Private"}</span>
            </p>
            <p className="text-xs text-white/55">
              Safe path: switch to private before major corrections, verify the guest-facing microsite, then reopen it when the handoff is ready again.
            </p>
            <div className="flex gap-3">
              <Button variant="outline" onClick={() => handleVisibilityUpdate(true)}>
                Set Public
              </Button>
              <Button variant="outline" onClick={() => handleVisibilityUpdate(false)}>
                Set Private
              </Button>
            </div>
          </div>

          <div className="border border-white/10 rounded-xl p-5 bg-zinc-900/30 space-y-3">
            <h2 className="text-xl font-serif">Gallery Download Controls</h2>
            <p className="text-sm text-white/60">
              Choose how generous guest downloads should be before media is widely shared.
            </p>
            <select
              value={downloadPolicy}
              onChange={(event) => handleDownloadPolicyUpdate(event.target.value as "guests" | "none" | "couple_only")}
              className="w-full rounded-md bg-zinc-950 border border-white/20 px-3 py-2"
            >
              <option value="guests">Guests can download</option>
              <option value="none">Guests cannot download</option>
              <option value="couple_only">Couple only</option>
            </select>
            <p className="text-xs text-white/60">
              This policy stays tied to the microsite so guest download behavior remains predictable across recovery or relaunch work.
            </p>
          </div>
        </section>

        <section className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <form onSubmit={handleCreateGallery} className="border border-white/10 rounded-xl p-5 bg-zinc-900/30 space-y-3">
            <h2 className="text-xl font-serif">Gallery Management</h2>
            <p className="text-sm text-white/60">
              Create the gallery first so uploads land in a clear guest-facing destination instead of an ambiguous backlog.
            </p>
            <input
              value={galleryTitle}
              onChange={(e) => setGalleryTitle(e.target.value)}
              placeholder="New gallery title"
              className="w-full rounded-md bg-zinc-950 border border-white/20 px-3 py-2"
              required
            />
            <Button type="submit">Create Gallery</Button>
            <ul className="text-sm text-white/70 space-y-1">
              {galleries.map((gallery) => (
                <li key={gallery.id}>
                  #{gallery.id} {gallery.title}
                </li>
              ))}
            </ul>
          </form>

          <form onSubmit={handleUploadPhoto} className="border border-white/10 rounded-xl p-5 bg-zinc-900/30 space-y-3">
            <h2 className="text-xl font-serif">Upload Photos</h2>
            <p className="text-sm text-white/60">
              Pick the target gallery before uploading so couples and guests see the right media in the right place.
            </p>
            <select
              value={selectedGalleryId ?? ""}
              onChange={(e) => setSelectedGalleryId(Number(e.target.value))}
              className="w-full rounded-md bg-zinc-950 border border-white/20 px-3 py-2"
              required
            >
              <option value="" disabled>
                Select gallery
              </option>
              {galleries.map((gallery) => (
                <option key={gallery.id} value={gallery.id}>
                  {gallery.title}
                </option>
              ))}
            </select>
            <input
              type="file"
              accept=".jpg,.jpeg,.png,.webp"
              onChange={(e) => setSelectedFile(e.target.files?.[0] || null)}
              className="w-full rounded-md bg-zinc-950 border border-white/20 px-3 py-2"
              required
            />
            {selectedFile ? (
              <p className="text-xs text-white/55">
                Ready to upload: {selectedFile.name}
              </p>
            ) : (
              <p className="text-xs text-white/55">
                Supported files: `.jpg`, `.jpeg`, `.png`, `.webp`
              </p>
            )}
            <Button type="submit" disabled={isUploadingPhoto}>
              {isUploadingPhoto ? "Uploading..." : "Upload"}
            </Button>
          </form>
        </section>

        <section className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="border border-white/10 rounded-xl p-5 bg-zinc-900/30 space-y-3">
            <h2 className="text-xl font-serif">Approve Wishes</h2>
            {pendingWishes.length === 0 ? (
              <p className="text-white/60 text-sm">No pending wishes. Guest messages that need moderation will appear here.</p>
            ) : (
              pendingWishes.map((wish) => (
                <article key={wish.id} className="border border-white/10 rounded-lg p-3 space-y-2">
                  <h3 className="font-medium">{wish.author_name}</h3>
                  <p className="text-sm text-white/70">{wish.content}</p>
                  <Button variant="outline" onClick={() => handleApproveWish(wish.id)}>
                    Approve
                  </Button>
                </article>
              ))
            )}
          </div>

          <form onSubmit={handleAnnouncement} className="border border-white/10 rounded-xl p-5 bg-zinc-900/30 space-y-3">
            <h2 className="text-xl font-serif">Post Announcement</h2>
            <input
              value={announcementTitle}
              onChange={(e) => setAnnouncementTitle(e.target.value)}
              placeholder="Announcement title"
              className="w-full rounded-md bg-zinc-950 border border-white/20 px-3 py-2"
              required
            />
            <textarea
              value={announcementBody}
              onChange={(e) => setAnnouncementBody(e.target.value)}
              placeholder="Announcement details"
              className="w-full rounded-md bg-zinc-950 border border-white/20 px-3 py-2 min-h-24"
              required
            />
            <Button type="submit">Post</Button>
          </form>
        </section>

        <section className="border border-white/10 rounded-xl p-5 bg-zinc-900/30">
          <h2 className="text-xl font-serif mb-4">RSVP Responses</h2>
          {rsvpSummaryRows.length === 0 ? (
            <p className="text-white/60 text-sm">No RSVP responses yet. Once guests reply, this table becomes the operational source of truth for follow-up.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-left text-white/60 border-b border-white/10">
                    <th className="py-2">Guest ID</th>
                    <th className="py-2">Guest Name</th>
                    <th className="py-2">Guest Email</th>
                    <th className="py-2">Phone Number</th>
                    <th className="py-2">Haldi Adults</th>
                    <th className="py-2">Haldi Kids</th>
                    <th className="py-2">Wedding Adults</th>
                    <th className="py-2">Wedding Kids</th>
                    <th className="py-2">Note</th>
                  </tr>
                </thead>
                <tbody>
                  {rsvpSummaryRows.map((row) => (
                    <tr key={row.guest_id} className="border-b border-white/5">
                      <td className="py-2">{row.guest_id}</td>
                      <td className="py-2">{row.guest_name || "-"}</td>
                      <td className="py-2">{row.guest_email || "-"}</td>
                      <td className="py-2">{row.guest_phone || "-"}</td>
                      <td className="py-2">{row.haldi.adults}</td>
                      <td className="py-2">{row.haldi.kids}</td>
                      <td className="py-2">{row.wedding.adults}</td>
                      <td className="py-2">{row.wedding.kids}</td>
                      <td className="py-2 text-white/70">{row.note || "-"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <section className="border border-white/10 rounded-xl p-5 bg-zinc-900/30">
          <h2 className="text-xl font-serif mb-4">Top Liked Photos</h2>
          {topLikedPhotos.length === 0 ? (
            <p className="text-white/60 text-sm">No liked photos yet. Guest favorites will surface here after the microsite starts getting traffic.</p>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {topLikedPhotos.map(({ image, likes }) => (
                <article key={image.id} className="border border-white/10 rounded-lg p-3 flex gap-3 items-center">
                  <img
                    src={image.cdn_url}
                    alt={image.original_filename}
                    className="w-20 h-20 rounded-md object-cover border border-white/10"
                  />
                  <div className="min-w-0">
                    <p className="text-sm text-white/85 truncate">{image.original_filename}</p>
                    <p className="text-xs uppercase tracking-[0.14em] text-white/50 mt-1">
                      {likes} favorite{likes === 1 ? "" : "s"}
                    </p>
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>
      </div>
    </main>
  );
}
