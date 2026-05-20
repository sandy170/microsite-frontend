'use client';

import { DragEvent, FormEvent, KeyboardEvent, useCallback, useEffect, useMemo, useState } from "react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { AlertTriangle, ArrowDown, ArrowUp, ChevronsDown, ChevronsUp, CheckCircle2, CheckSquare, ExternalLink, Eye, EyeOff, Filter, GripVertical, ImageIcon, ListChecks, RotateCcw, Square, Star, Users, X } from "lucide-react";

import { Button } from "@/components/ui/Button";
import { PortalSettingsMenu } from "@/components/ui/PortalSettingsMenu";
import {
  photographerBulkUpdateImageLabels,
  photographerChangePassword,
  photographerCreateGallery,
  photographerDeletePortfolioImage,
  photographerGetImageCurationSummary,
  photographerGetMicrositeContent,
  photographerGetMe,
  photographerGetMyWebsite,
  photographerListImagesPaged,
  photographerListGalleryReleases,
  photographerListGalleries,
  photographerListMyMicrosites,
  photographerLogout,
  photographerMoveGalleryImage,
  photographerReorderGalleryImages,
  photographerRefresh,
  photographerReleaseGallery,
  photographerUpdateGallery,
  photographerUpdateImageLabels,
  photographerUpdateMicrositeContent,
  photographerUpdateMyWebsite,
  photographerUploadImage,
  photographerUploadPortfolioImage,
} from "@/lib/photographerClient";
import { resolveAssetUrl } from "@/lib/assetUrl";
import type { ApiGallery, ApiGalleryRelease, ApiImage, ApiImageCurationSummary, ApiMicrosite, ApiPhotographerWebsite, ApiUser } from "@/lib/api";

type UploadQueueItem = {
  id: string;
  file: File;
  status: "queued" | "uploading" | "uploaded" | "failed";
  message?: string;
};

type StatusTone = "info" | "success" | "error";
type ProjectDeliveryStatusKey = "upcoming" | "active" | "released" | "archived";
type ProjectDeliveryStatus = {
  key: ProjectDeliveryStatusKey;
  label: "Upcoming" | "Active" | "Released" | "Archived";
  detail: string;
  tone: "info" | "warning" | "success" | "muted";
};

function daysUntilWedding(microsite: ApiMicrosite): number | null {
  if (!microsite.wedding_date) return null;
  const weddingDate = new Date(microsite.wedding_date).getTime();
  if (Number.isNaN(weddingDate)) return null;
  const now = Date.now();
  return Math.ceil((weddingDate - now) / (24 * 60 * 60 * 1000));
}

function deriveProjectDeliveryStatus(microsite: ApiMicrosite, hasRelease: boolean): ProjectDeliveryStatus {
  const daysUntil = daysUntilWedding(microsite);

  if (daysUntil !== null && daysUntil < -30) {
    return {
      key: "archived",
      label: "Archived",
      detail: "Event window has passed. Keep this project available for support, downloads, and final corrections.",
      tone: "muted",
    };
  }

  if (hasRelease) {
    return {
      key: "released",
      label: "Released",
      detail: "At least one gallery handoff checkpoint exists. Watch for drift before the next couple or guest update.",
      tone: "success",
    };
  }

  if (daysUntil !== null && daysUntil > 14) {
    return {
      key: "upcoming",
      label: "Upcoming",
      detail: "Wedding date is ahead. Prepare gallery structure, access, and upload plan before event week.",
      tone: "info",
    };
  }

  return {
    key: "active",
    label: "Active",
    detail: "This project is in the working window. Prioritize upload, approval, cover, visibility, and handoff.",
    tone: "warning",
  };
}

type ActiveTab = "projects" | "website";
type CurationFilter = "all" | "approved" | "hidden" | "featured" | "family";
const CURATION_PAGE_SIZE = 50;
type CurationLabelSnapshot = Pick<ApiImage, "id" | "is_approved" | "is_favorite" | "is_family">;
type CurationUndoAction =
  | {
      kind: "labels";
      galleryId: number;
      label: string;
      images: CurationLabelSnapshot[];
    }
  | {
      kind: "order";
      galleryId: number;
      label: string;
      imageIds: number[];
      images: ApiImage[];
    }
  | {
      kind: "move";
      galleryId: number;
      label: string;
      imageId: number;
      targetImageId: number;
      position: "before" | "after";
      images: ApiImage[];
    };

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

function buildGalleryStateSignature(gallery: ApiGallery, microsite: ApiMicrosite, images: ApiImage[]): string {
  const parts = [
    `gallery_public=${gallery.is_public ? 1 : 0}`,
    `microsite_public=${microsite.is_public ? 1 : 0}`,
    `cover_id=${gallery.cover_image_id ?? ""}`,
    `cover_url=${gallery.cover_image_url ?? ""}`,
    ...images.map((image) =>
      `${image.id}:${image.display_order}:${image.is_approved ? 1 : 0}:${image.is_favorite ? 1 : 0}:${image.is_family ? 1 : 0}:${image.cdn_url}`
    ),
  ];
  let hash = 0x811c9dc5;
  const value = parts.join("\n");
  for (let index = 0; index < value.length; index += 1) {
    hash ^= value.charCodeAt(index);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return hash.toString(16).padStart(8, "0");
}

function formatCountChange(current: number, previous: number, noun: string): string {
  const delta = current - previous;
  const signedDelta = delta > 0 ? `+${delta}` : String(delta);
  return `${signedDelta} ${noun}${Math.abs(delta) === 1 ? "" : "s"} since last release (${previous} -> ${current}).`;
}

function captureImageLabelSnapshot(image: ApiImage): CurationLabelSnapshot {
  return {
    id: image.id,
    is_approved: image.is_approved,
    is_favorite: image.is_favorite,
    is_family: image.is_family,
  };
}

function formatUndoLabel(value: string): string {
  return value.replace(/\.$/, "");
}

export default function PhotographerDashboardPage() {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<ActiveTab>("projects");
  const [user, setUser] = useState<ApiUser | null>(null);
  const [microsites, setMicrosites] = useState<ApiMicrosite[]>([]);
  const [projectReleaseSignals, setProjectReleaseSignals] = useState<Record<number, boolean>>({});
  const [selectedMicrositeId, setSelectedMicrositeId] = useState<number | null>(null);
  const [galleries, setGalleries] = useState<ApiGallery[]>([]);
  const [galleryTitle, setGalleryTitle] = useState("");
  const [selectedGalleryId, setSelectedGalleryId] = useState<number | null>(null);
  const [uploadQueue, setUploadQueue] = useState<UploadQueueItem[]>([]);
  const [brideName, setBrideName] = useState("");
  const [groomName, setGroomName] = useState("");
  const [brideImageUrl, setBrideImageUrl] = useState("");
  const [groomImageUrl, setGroomImageUrl] = useState("");
  const [status, setStatus] = useState<string | null>(null);
  const [statusTone, setStatusTone] = useState<StatusTone>("info");
  const [uploadingBatch, setUploadingBatch] = useState(false);
  const [galleryImages, setGalleryImages] = useState<ApiImage[]>([]);
  const [galleryImageSummary, setGalleryImageSummary] = useState<ApiImageCurationSummary | null>(null);
  const [galleryImagePage, setGalleryImagePage] = useState(1);
  const [galleryImagesHasMore, setGalleryImagesHasMore] = useState(false);
  const [loadingGalleryImages, setLoadingGalleryImages] = useState(false);
  const [loadingMoreGalleryImages, setLoadingMoreGalleryImages] = useState(false);
  const [curationActionId, setCurationActionId] = useState<string | null>(null);
  const [draggedCurationImageId, setDraggedCurationImageId] = useState<number | null>(null);
  const [dragOverCurationImageId, setDragOverCurationImageId] = useState<number | null>(null);
  const [curationUndo, setCurationUndo] = useState<CurationUndoAction | null>(null);
  const [selectedCurationImageIds, setSelectedCurationImageIds] = useState<number[]>([]);
  const [curationFilter, setCurationFilter] = useState<CurationFilter>("all");
  const [galleryReleases, setGalleryReleases] = useState<ApiGalleryRelease[]>([]);
  const [loadingGalleryReleases, setLoadingGalleryReleases] = useState(false);
  const [releaseNote, setReleaseNote] = useState("");
  const [releasingGallery, setReleasingGallery] = useState(false);
  const [showCoupleHandoffPreview, setShowCoupleHandoffPreview] = useState(false);

  // Website editor state
  const [website, setWebsite] = useState<ApiPhotographerWebsite | null>(null);
  const [wsTagline, setWsTagline] = useState("");
  const [wsBio, setWsBio] = useState("");
  const [wsHeroImage, setWsHeroImage] = useState("");
  const [wsHeroVideo, setWsHeroVideo] = useState("");
  const [wsInstagram, setWsInstagram] = useState("");
  const [wsWebsiteUrl, setWsWebsiteUrl] = useState("");
  const [wsCustomDomain, setWsCustomDomain] = useState("");
  const [wsPublished, setWsPublished] = useState(false);
  const [wsPortfolioFile, setWsPortfolioFile] = useState<File | null>(null);
  const [wsPortfolioCaption, setWsPortfolioCaption] = useState("");
  const [wsSaving, setWsSaving] = useState(false);

  const selectedMicrosite = useMemo(
    () => microsites.find((microsite) => microsite.id === selectedMicrositeId) || null,
    [microsites, selectedMicrositeId]
  );
  const projectDeliveryStatuses = useMemo(() => {
    const selectedHasRelease = selectedMicrositeId ? galleryReleases.length > 0 : false;
    return microsites.reduce<Record<number, ProjectDeliveryStatus>>((acc, microsite) => {
      acc[microsite.id] = deriveProjectDeliveryStatus(
        microsite,
        Boolean(projectReleaseSignals[microsite.id]) || (microsite.id === selectedMicrositeId && selectedHasRelease)
      );
      return acc;
    }, {});
  }, [galleryReleases.length, microsites, projectReleaseSignals, selectedMicrositeId]);
  const projectStatusCounts = useMemo(
    () =>
      Object.values(projectDeliveryStatuses).reduce<Record<ProjectDeliveryStatusKey, number>>(
        (acc, status) => {
          acc[status.key] += 1;
          return acc;
        },
        { upcoming: 0, active: 0, released: 0, archived: 0 }
      ),
    [projectDeliveryStatuses]
  );
  const liveProjectsCount = projectStatusCounts.upcoming + projectStatusCounts.active + projectStatusCounts.released;
  const uploadSummary = useMemo(() => {
    const total = uploadQueue.length;
    const uploaded = uploadQueue.filter((item) => item.status === "uploaded").length;
    const failed = uploadQueue.filter((item) => item.status === "failed").length;
    const uploading = uploadQueue.filter((item) => item.status === "uploading").length;
    return { total, uploaded, failed, uploading };
  }, [uploadQueue]);
  const selectedGallery = useMemo(
    () => galleries.find((gallery) => gallery.id === selectedGalleryId) ?? null,
    [galleries, selectedGalleryId]
  );
  const curationSummary = useMemo(() => {
    const total = galleryImageSummary?.total_images ?? galleryImages.length;
    const approved = galleryImageSummary?.approved_images ?? galleryImages.filter((image) => image.is_approved).length;
    const hidden = galleryImageSummary?.hidden_images ?? total - approved;
    const favorite = galleryImageSummary?.featured_images ?? galleryImages.filter((image) => image.is_favorite).length;
    const family = galleryImageSummary?.family_images ?? galleryImages.filter((image) => image.is_family).length;
    return { total, approved, hidden, favorite, family };
  }, [galleryImageSummary, galleryImages]);
  const allGalleryImagesLoaded = galleryImages.length > 0 && galleryImages.length >= curationSummary.total && !galleryImagesHasMore;
  const selectedGalleryCover = selectedGallery?.cover_image_url
    ? resolveAssetUrl(selectedGallery.cover_image_url) || selectedGallery.cover_image_url
    : null;
  const selectedGalleryCoverImage = useMemo(
    () =>
      selectedGallery
        ? galleryImages.find((image) =>
            selectedGallery.cover_image_id
              ? image.id === selectedGallery.cover_image_id
              : image.cdn_url === selectedGallery.cover_image_url
          ) ?? null
        : null,
    [galleryImages, selectedGallery]
  );
  const selectedCurationImages = useMemo(
    () => galleryImages.filter((image) => selectedCurationImageIds.includes(image.id)),
    [galleryImages, selectedCurationImageIds]
  );
  const visibleGalleryImages = useMemo(
    () =>
      galleryImages.filter((image) => {
        if (curationFilter === "approved") return image.is_approved;
        if (curationFilter === "hidden") return !image.is_approved;
        if (curationFilter === "featured") return image.is_favorite;
        if (curationFilter === "family") return image.is_family;
        return true;
      }),
    [curationFilter, galleryImages]
  );
  const selectedVisibleImageCount = visibleGalleryImages.filter((image) =>
    selectedCurationImageIds.includes(image.id)
  ).length;
  const allVisibleGalleryImagesSelected =
    visibleGalleryImages.length > 0 && selectedVisibleImageCount === visibleGalleryImages.length;
  const deliveryChecklist = useMemo(
    () => [
      {
        label: "Images uploaded",
        done: curationSummary.total > 0,
        detail: curationSummary.total > 0
          ? `${curationSummary.total} image${curationSummary.total === 1 ? "" : "s"} loaded for review.`
          : "Upload the gallery batch before delivery review.",
        required: true,
      },
      {
        label: "Guest-ready approvals",
        done: curationSummary.approved > 0,
        detail: curationSummary.approved > 0
          ? `${curationSummary.approved} approved image${curationSummary.approved === 1 ? "" : "s"} will be visible.`
          : "Approve at least one image before release.",
        required: true,
      },
      {
        label: "Cover selected",
        done: Boolean(selectedGallery?.cover_image_id || selectedGallery?.cover_image_url),
        detail: selectedGalleryCoverImage?.is_approved
          ? "The gallery has an intentional guest-facing cover."
          : selectedGalleryCoverImage
            ? "Approve the selected cover before release."
            : selectedGallery?.cover_image_id || selectedGallery?.cover_image_url
              ? "A cover is selected. Load its page if you need to review the exact image here."
              : "Select a cover image so the folder preview is controlled.",
        required: true,
      },
      {
        label: "Gallery visibility",
        done: Boolean(selectedGallery?.is_public),
        detail: selectedGallery?.is_public
          ? "This gallery is visible to guests with microsite access."
          : "This gallery is hidden until you show it.",
        required: true,
      },
      {
        label: "Story moments",
        done: true,
        detail: curationSummary.favorite > 0 || curationSummary.family > 0
          ? `${curationSummary.favorite} featured and ${curationSummary.family} family image${curationSummary.family === 1 ? "" : "s"} marked.`
          : "Optional: mark featured or family images when this gallery needs curated sections.",
        required: false,
      },
    ],
    [curationSummary, selectedGallery, selectedGalleryCoverImage]
  );
  const deliveryRequiredChecks = deliveryChecklist.filter((item) => item.required !== false);
  const deliveryReadyCount = deliveryRequiredChecks.filter((item) => item.done).length;
  const deliveryReady = deliveryReadyCount === deliveryRequiredChecks.length;
  const latestGalleryRelease = galleryReleases[0] ?? null;
  const guestGalleryPreviewHref = selectedMicrosite && selectedGallery
    ? `/${selectedMicrosite.slug}/gallery/${selectedGallery.id}`
    : null;
  const currentGalleryStateSignature = selectedGallery && selectedMicrosite && allGalleryImagesLoaded
    ? buildGalleryStateSignature(selectedGallery, selectedMicrosite, galleryImages)
    : null;
  const latestReleaseNeedsRefresh = Boolean(
    latestGalleryRelease &&
      currentGalleryStateSignature &&
      latestGalleryRelease.state_signature &&
      latestGalleryRelease.state_signature !== currentGalleryStateSignature
  );
  const releaseChangeSummary = useMemo(() => {
    if (!selectedGallery || !selectedMicrosite) return [];
    if (!latestGalleryRelease) {
      return [
        {
          label: "First handoff",
          detail: `${curationSummary.approved} approved image${curationSummary.approved === 1 ? "" : "s"} will be delivered when you record this release.`,
          tone: "info" as const,
        },
        {
          label: "Guest visibility",
          detail: selectedGallery.is_public
            ? "The gallery is visible to guests with microsite access."
            : "Show the gallery before release so guests can reach it.",
          tone: selectedGallery.is_public ? "ok" as const : "warning" as const,
        },
      ];
    }

    const changes: Array<{ label: string; detail: string; tone: "info" | "ok" | "warning" }> = [];
    if (!allGalleryImagesLoaded) {
      changes.push({
        label: "Paged review",
        detail: `${galleryImages.length} of ${curationSummary.total} images are loaded. Load all images before relying on order or per-image drift checks.`,
        tone: "info",
      });
    }
    const countChecks = [
      {
        label: "Total images",
        current: curationSummary.total,
        previous: latestGalleryRelease.total_images,
        noun: "image",
      },
      {
        label: "Approved images",
        current: curationSummary.approved,
        previous: latestGalleryRelease.approved_images,
        noun: "approved image",
      },
      {
        label: "Hidden images",
        current: curationSummary.hidden,
        previous: latestGalleryRelease.hidden_images,
        noun: "hidden image",
      },
      {
        label: "Featured moments",
        current: curationSummary.favorite,
        previous: latestGalleryRelease.featured_images,
        noun: "featured image",
      },
      {
        label: "Family images",
        current: curationSummary.family,
        previous: latestGalleryRelease.family_images,
        noun: "family image",
      },
    ];

    countChecks.forEach((item) => {
      if (item.current !== item.previous) {
        changes.push({
          label: item.label,
          detail: formatCountChange(item.current, item.previous, item.noun),
          tone: "warning",
        });
      }
    });

    const coverChanged = latestGalleryRelease.cover_image_id
      ? latestGalleryRelease.cover_image_id !== selectedGallery.cover_image_id
      : latestGalleryRelease.cover_image_url !== selectedGallery.cover_image_url;
    if (coverChanged) {
      changes.push({
        label: "Cover changed",
        detail: "The guest-facing gallery cover no longer matches the latest release checkpoint.",
        tone: "warning",
      });
    }
    if (latestGalleryRelease.gallery_is_public !== selectedGallery.is_public) {
      changes.push({
        label: "Gallery visibility",
        detail: selectedGallery.is_public
          ? "The gallery is now visible; the latest release recorded it as hidden."
          : "The gallery is now hidden; the latest release recorded it as visible.",
        tone: "warning",
      });
    }
    if (latestGalleryRelease.microsite_is_public !== selectedMicrosite.is_public) {
      changes.push({
        label: "Microsite visibility",
        detail: selectedMicrosite.is_public
          ? "The microsite is now public; the latest release recorded it as private."
          : "The microsite is now private; the latest release recorded it as public.",
        tone: "warning",
      });
    }
    if (latestReleaseNeedsRefresh && allGalleryImagesLoaded && changes.length === 0) {
      changes.push({
        label: "Order or media state",
        detail: "Counts match, but image order, image URLs, or per-image labels changed after the latest release.",
        tone: "warning",
      });
    }
    if (!latestReleaseNeedsRefresh && allGalleryImagesLoaded) {
      changes.push({
        label: "No release drift",
        detail: "The current gallery state matches the latest handoff checkpoint.",
        tone: "ok",
      });
    }
    return changes;
  }, [allGalleryImagesLoaded, curationSummary, galleryImages.length, latestGalleryRelease, latestReleaseNeedsRefresh, selectedGallery, selectedMicrosite]);
  const coupleHandoffPreviewRows = useMemo(() => {
    const releaseSource = latestReleaseNeedsRefresh || !latestGalleryRelease
      ? {
          approved_images: curationSummary.approved,
          hidden_images: curationSummary.hidden,
          featured_images: curationSummary.favorite,
          family_images: curationSummary.family,
          released_by_name: user?.full_name ?? null,
          released_by_email: user?.email ?? null,
          release_note: releaseNote.trim() || null,
        }
      : latestGalleryRelease;
    return [
      { label: "Approved", value: releaseSource.approved_images },
      { label: "Hidden", value: releaseSource.hidden_images },
      { label: "Featured", value: releaseSource.featured_images },
      { label: "Family", value: releaseSource.family_images },
      {
        label: "Released by",
        value: releaseSource.released_by_name || releaseSource.released_by_email || "Portal user",
      },
    ];
  }, [curationSummary, latestGalleryRelease, latestReleaseNeedsRefresh, releaseNote, user]);
  const selectedProjectStatus = selectedMicrosite ? projectDeliveryStatuses[selectedMicrosite.id] : null;
  const deliveryBlockers = useMemo(() => {
    if (!selectedGallery) {
      return [
        {
          label: "Choose or create a gallery",
          detail: "Select a gallery destination before upload, curation, cover selection, or handoff can start.",
        },
      ];
    }

    const blockers: Array<{ label: string; detail: string }> = [];
    if (curationSummary.total === 0) {
      blockers.push({
        label: "First upload needed",
        detail: "Upload at least three images into this gallery, then return here to approve, order, and pick a cover.",
      });
    }
    if (curationSummary.total > 0 && curationSummary.approved === 0) {
      blockers.push({
        label: "No approved images",
        detail: "Switch to All or Hidden, approve the guest-ready frames, then review the public gallery preview.",
      });
    }
    if (!selectedGallery.cover_image_id && !selectedGallery.cover_image_url) {
      blockers.push({
        label: "Missing cover",
        detail:
          curationSummary.approved > 0
            ? "Choose an approved image as the cover so the gallery folder has an intentional first impression."
            : "Approve at least one image first, then choose it as the gallery cover.",
      });
    }
    if (!selectedGallery.is_public) {
      blockers.push({
        label: "Gallery hidden",
        detail: "Show the gallery before release so guests and the couple can reach the delivered album.",
      });
    }
    return blockers;
  }, [curationSummary.approved, curationSummary.total, selectedGallery]);
  const projectReadiness = useMemo(
    () => [
      {
        label: "Project selected",
        done: Boolean(selectedMicrosite),
        detail: selectedMicrosite
          ? `${selectedMicrosite.slug} is active in the portal.`
          : "Choose the wedding project you are preparing for delivery.",
      },
      {
        label: "Project delivery phase",
        done: selectedProjectStatus ? selectedProjectStatus.key === "released" : false,
        detail: selectedProjectStatus
          ? `${selectedProjectStatus.label}: ${selectedProjectStatus.detail}`
          : "Choose a microsite to see whether this project is upcoming, active, released, or archived.",
      },
      {
        label: "Gallery destination",
        done: galleries.length > 0,
        detail: galleries.length > 0
          ? `${galleries.length} gallery${galleries.length === 1 ? "" : "ies"} ready for this microsite.`
          : "Create at least one gallery before delivering media to the couple or guests.",
      },
      {
        label: "Gallery curation",
        done: curationSummary.approved > 0 && Boolean(selectedGalleryCoverImage?.is_approved),
        detail: selectedGallery
          ? curationSummary.approved > 0 && selectedGalleryCoverImage?.is_approved
            ? `${curationSummary.approved} approved image${curationSummary.approved === 1 ? "" : "s"} with a selected cover.`
            : "Select a cover and approve at least one image before handoff."
          : "Choose a gallery to review delivery curation.",
      },
      {
        label: "Upload queue health",
        done: uploadSummary.failed === 0,
        detail: uploadSummary.failed === 0
          ? "No failed uploads are blocking delivery right now."
          : `${uploadSummary.failed} failed upload${uploadSummary.failed === 1 ? "" : "s"} need review before handoff.`,
      },
      {
        label: "Guest visibility",
        done: Boolean(selectedMicrosite?.is_public),
        detail: selectedMicrosite
          ? selectedMicrosite.is_public
            ? "This microsite is public for guest access."
            : "This microsite is private while setup or corrections are in progress."
          : "Guest visibility appears after you choose a microsite.",
      },
    ],
    [curationSummary.approved, galleries.length, selectedGallery, selectedGalleryCoverImage, selectedMicrosite, selectedProjectStatus, uploadSummary.failed]
  );
  const websiteReadiness = useMemo(
    () => [
      {
        label: "Brand story",
        done: Boolean(wsTagline.trim() || wsBio.trim()),
        detail: wsTagline.trim() || wsBio.trim()
          ? "Your photographer website already has brand context."
          : "Add a tagline or bio so couples understand your voice before they inquire.",
      },
      {
        label: "Portfolio proof",
        done: (website?.portfolio_images.length ?? 0) >= 3,
        detail: (website?.portfolio_images.length ?? 0) >= 3
          ? `${website?.portfolio_images.length ?? 0} portfolio images are ready for review.`
          : "Add at least three strong portfolio images before publishing.",
      },
      {
        label: "Publish state",
        done: wsPublished,
        detail: wsPublished
          ? "The photographer website is currently published."
          : "Keep it in draft until your latest brand details and portfolio are ready.",
      },
    ],
    [website?.portfolio_images.length, wsBio, wsPublished, wsTagline]
  );

  const showStatus = useCallback((message: string, tone: StatusTone = "info") => {
    setStatus(message);
    setStatusTone(tone);
  }, []);

  const loadGalleryImages = useCallback(async (galleryId: number | null) => {
    if (!galleryId) {
      setGalleryImages([]);
      setGalleryImageSummary(null);
      setGalleryImagePage(1);
      setGalleryImagesHasMore(false);
      setSelectedCurationImageIds([]);
      return;
    }
    setLoadingGalleryImages(true);
    try {
      const [summary, page] = await Promise.all([
        photographerGetImageCurationSummary(galleryId),
        photographerListImagesPaged(galleryId, 1, CURATION_PAGE_SIZE, false),
      ]);
      setGalleryImageSummary(summary);
      setGalleryImages(page.items);
      setGalleryImagePage(page.page);
      setGalleryImagesHasMore(page.has_more);
      setSelectedCurationImageIds([]);
    } catch (err) {
      showStatus(err instanceof Error ? err.message : "Failed to load gallery images", "error");
    } finally {
      setLoadingGalleryImages(false);
    }
  }, [showStatus]);

  const refreshGalleryImageSummary = useCallback(async (galleryId: number | null) => {
    if (!galleryId) {
      setGalleryImageSummary(null);
      return;
    }
    try {
      const summary = await photographerGetImageCurationSummary(galleryId);
      setGalleryImageSummary(summary);
    } catch (err) {
      showStatus(err instanceof Error ? err.message : "Failed to refresh gallery summary", "error");
    }
  }, [showStatus]);

  async function loadMoreGalleryImages() {
    if (!selectedGalleryId || loadingMoreGalleryImages || !galleryImagesHasMore) return;
    setLoadingMoreGalleryImages(true);
    try {
      const nextPage = galleryImagePage + 1;
      const page = await photographerListImagesPaged(selectedGalleryId, nextPage, CURATION_PAGE_SIZE, false);
      setGalleryImages((current) => {
        const existingIds = new Set(current.map((image) => image.id));
        return [...current, ...page.items.filter((image) => !existingIds.has(image.id))];
      });
      setGalleryImagePage(page.page);
      setGalleryImagesHasMore(page.has_more);
    } catch (err) {
      showStatus(err instanceof Error ? err.message : "Failed to load more gallery images", "error");
    } finally {
      setLoadingMoreGalleryImages(false);
    }
  }

  const loadGalleryReleases = useCallback(async (galleryId: number | null) => {
    if (!galleryId) {
      setGalleryReleases([]);
      return;
    }
    setLoadingGalleryReleases(true);
    try {
      const rows = await photographerListGalleryReleases(galleryId);
      setGalleryReleases(rows);
      if (selectedGallery?.microsite_id) {
        setProjectReleaseSignals((current) => ({
          ...current,
          [selectedGallery.microsite_id]: current[selectedGallery.microsite_id] || rows.length > 0,
        }));
      }
    } catch (err) {
      showStatus(err instanceof Error ? err.message : "Failed to load release history", "error");
    } finally {
      setLoadingGalleryReleases(false);
    }
  }, [selectedGallery?.microsite_id, showStatus]);

  useEffect(() => {
    async function load() {
      try {
        const [me, mine, ws] = await Promise.all([
          photographerGetMe(),
          photographerListMyMicrosites(),
          photographerGetMyWebsite(),
        ]);
        setUser(me);
        setMicrosites(mine);
        setWebsite(ws);
        setWsTagline(ws.tagline ?? "");
        setWsBio(ws.bio ?? "");
        setWsHeroImage(ws.hero_image_url ?? "");
        setWsHeroVideo(ws.hero_video_url ?? "");
        setWsInstagram(ws.instagram_url ?? "");
        setWsWebsiteUrl(ws.website_url ?? "");
        setWsCustomDomain(ws.custom_domain ?? "");
        setWsPublished(ws.is_published);
        const first = mine[0]?.id ?? null;
        setSelectedMicrositeId(first);
        if (first) {
          const rows = await photographerListGalleries(first);
          setGalleries(rows);
          setSelectedGalleryId(rows[0]?.id ?? null);
        }
      } catch (err) {
        const message = err instanceof Error ? err.message : "Failed to load dashboard";
        if (message.includes("401")) {
          router.replace("/photographer/login?next=/photographer/dashboard");
          return;
        }
        showStatus(message, "error");
      }
    }
    void load();
  }, [router, showStatus]);

  useEffect(() => {
    if (microsites.length === 0) {
      setProjectReleaseSignals({});
      return;
    }

    let cancelled = false;
    void (async () => {
      const entries = await Promise.all(
        microsites.map(async (microsite) => {
          try {
            const projectGalleries = await photographerListGalleries(microsite.id);
            const releaseChecks = await Promise.all(
              projectGalleries.map((gallery) =>
                photographerListGalleryReleases(gallery.id)
                  .then((releases) => releases.length > 0)
                  .catch(() => false)
              )
            );
            return [microsite.id, releaseChecks.some(Boolean)] as const;
          } catch {
            return [microsite.id, false] as const;
          }
        })
      );
      if (!cancelled) {
        setProjectReleaseSignals(Object.fromEntries(entries));
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [microsites]);

  useEffect(() => {
    const interval = setInterval(() => {
      void photographerRefresh().catch(() => {
        router.replace("/photographer/login?next=/photographer/dashboard");
      });
    }, 10 * 60 * 1000);
    return () => clearInterval(interval);
  }, [router]);

  useEffect(() => {
    if (!selectedMicrositeId) return;
    void (async () => {
      try {
        const rows = await photographerListGalleries(selectedMicrositeId);
        setGalleries(rows);
        setSelectedGalleryId(rows[0]?.id ?? null);
        const selected = microsites.find((item) => item.id === selectedMicrositeId);
        if (selected) {
          const content = await photographerGetMicrositeContent(selected.slug);
          if (content) {
            setBrideName(content.couple.bride_name || "");
            setGroomName(content.couple.groom_name || "");
            setBrideImageUrl(content.couple.bride_image_url || "");
            setGroomImageUrl(content.couple.groom_image_url || "");
          }
        }
      } catch (err) {
        showStatus(err instanceof Error ? err.message : "Failed to load galleries", "error");
      }
    })();
  }, [microsites, selectedMicrositeId, showStatus]);

  useEffect(() => {
    void loadGalleryImages(selectedGalleryId);
    void loadGalleryReleases(selectedGalleryId);
    setShowCoupleHandoffPreview(false);
    setCurationUndo(null);
    setDraggedCurationImageId(null);
    setDragOverCurationImageId(null);
  }, [loadGalleryImages, loadGalleryReleases, selectedGalleryId]);

  async function handleSaveCoupleIntro(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selectedMicrosite) return;
    try {
      await photographerUpdateMicrositeContent(selectedMicrosite.slug, {
        bride_name: brideName,
        groom_name: groomName,
        bride_image_url: brideImageUrl,
        groom_image_url: groomImageUrl,
      });
      showStatus("Couple introduction updated.", "success");
    } catch (err) {
      showStatus(err instanceof Error ? err.message : "Failed to update introduction", "error");
    }
  }

  async function handleCreateGallery(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selectedMicrositeId) return;
    try {
      const created = await photographerCreateGallery({
        microsite_id: selectedMicrositeId,
        title: galleryTitle,
        is_public: true,
      });
      setGalleries((prev) => [created, ...prev]);
      setGalleryTitle("");
      setSelectedGalleryId(created.id);
      showStatus("Gallery created.", "success");
    } catch (err) {
      showStatus(err instanceof Error ? err.message : "Failed to create gallery", "error");
    }
  }

  async function handleUpload(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selectedGalleryId || uploadQueue.length === 0) return;

    setUploadingBatch(true);
    showStatus(`Starting upload for ${uploadQueue.length} file${uploadQueue.length === 1 ? "" : "s"}.`);

    let uploadedCount = 0;
    let failedCount = 0;

    for (const queueItem of uploadQueue) {
      setUploadQueue((current) =>
        current.map((item) =>
          item.id === queueItem.id ? { ...item, status: "uploading", message: "Uploading now." } : item
        )
      );

      try {
        await photographerUploadImage({ gallery_id: selectedGalleryId, file: queueItem.file });
        uploadedCount += 1;
        setUploadQueue((current) =>
          current.map((item) =>
            item.id === queueItem.id ? { ...item, status: "uploaded", message: "Upload complete." } : item
          )
        );
        showStatus(
          `Uploaded ${uploadedCount} of ${uploadQueue.length} file${uploadQueue.length === 1 ? "" : "s"}.`
        );
      } catch (err) {
        failedCount += 1;
        const message = err instanceof Error ? err.message : "Upload failed";
        setUploadQueue((current) =>
          current.map((item) =>
            item.id === queueItem.id ? { ...item, status: "failed", message } : item
          )
        );
        showStatus(`Upload issue on ${queueItem.file.name}. ${message}`, "error");
      }
    }

    try {
      const rows = await photographerListGalleries(selectedMicrositeId ?? 0);
      setGalleries(rows);
      await loadGalleryImages(selectedGalleryId);
    } catch {
      // Preserve upload completion feedback even if the gallery refresh misses.
    } finally {
      setUploadingBatch(false);
    }

    if (failedCount === 0) {
      showStatus(`Upload complete. ${uploadedCount} file${uploadedCount === 1 ? "" : "s"} added to ${selectedGallery?.title ?? "the selected gallery"}.`, "success");
      setUploadQueue([]);
      return;
    }

    showStatus(
      `Upload finished with issues. ${uploadedCount} uploaded, ${failedCount} failed. Review the queue below and retry failed items.`
    , "error");
  }

  async function handleSaveWebsite(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setWsSaving(true);
    try {
      const updated = await photographerUpdateMyWebsite({
        custom_domain: wsCustomDomain || null,
        tagline: wsTagline || null,
        bio: wsBio || null,
        hero_image_url: wsHeroImage || null,
        hero_video_url: wsHeroVideo || null,
        instagram_url: wsInstagram || null,
        website_url: wsWebsiteUrl || null,
        is_published: wsPublished,
      });
      setWebsite(updated);
      showStatus("Photographer website settings saved.", "success");
    } catch (err) {
      showStatus(err instanceof Error ? err.message : "Failed to save photographer website", "error");
    } finally {
      setWsSaving(false);
    }
  }

  async function handleAddPortfolioImage(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!wsPortfolioFile) return;
    setWsSaving(true);
    try {
      const newImage = await photographerUploadPortfolioImage(
        wsPortfolioFile,
        wsPortfolioCaption || undefined,
        website?.portfolio_images.length ?? 0,
      );
      setWebsite((prev) => prev ? { ...prev, portfolio_images: [...prev.portfolio_images, newImage] } : prev);
      setWsPortfolioFile(null);
      setWsPortfolioCaption("");
      showStatus("Portfolio image added.", "success");
    } catch (err) {
      showStatus(err instanceof Error ? err.message : "Upload failed", "error");
    } finally {
      setWsSaving(false);
    }
  }

  async function handleDeletePortfolioImage(imageId: number) {
    try {
      await photographerDeletePortfolioImage(imageId);
      setWebsite((prev) =>
        prev ? { ...prev, portfolio_images: prev.portfolio_images.filter((img) => img.id !== imageId) } : prev
      );
      showStatus("Portfolio image removed.", "success");
    } catch (err) {
      showStatus(err instanceof Error ? err.message : "Delete failed", "error");
    }
  }

  async function handleLogout() {
    await photographerLogout();
    router.push("/photographer/login");
  }

  async function handleChangePassword(currentPassword: string, newPassword: string) {
    return photographerChangePassword(currentPassword, newPassword);
  }

  function replaceGalleryImage(nextImage: ApiImage) {
    setGalleryImages((current) =>
      current.map((image) => (image.id === nextImage.id ? nextImage : image))
    );
  }

  function toggleCurationImageSelection(imageId: number) {
    setSelectedCurationImageIds((current) =>
      current.includes(imageId)
        ? current.filter((id) => id !== imageId)
        : [...current, imageId]
    );
  }

  function toggleAllCurationImages() {
    const visibleIds = visibleGalleryImages.map((image) => image.id);
    setSelectedCurationImageIds((current) => {
      const visibleIdSet = new Set(visibleIds);
      if (visibleIds.length > 0 && visibleIds.every((id) => current.includes(id))) {
        return current.filter((id) => !visibleIdSet.has(id));
      }
      return Array.from(new Set([...current, ...visibleIds]));
    });
  }

  async function handleBulkImageLabelUpdate(
    payload: { is_favorite?: boolean; is_family?: boolean; is_approved?: boolean },
    successMessage: string
  ) {
    if (!selectedGalleryId || selectedCurationImageIds.length === 0) return;
    const galleryId = selectedGalleryId;
    const previousLabels = selectedCurationImages.map(captureImageLabelSnapshot);
    setCurationActionId("bulk-labels");
    try {
      const updated = await photographerBulkUpdateImageLabels(
        galleryId,
        selectedCurationImageIds,
        payload
      );
      const updatedById = new Map(updated.map((image) => [image.id, image]));
      setGalleryImages((current) => current.map((image) => updatedById.get(image.id) ?? image));
      setSelectedCurationImageIds([]);
      await refreshGalleryImageSummary(galleryId);
      setCurationUndo({
        kind: "labels",
        galleryId,
        label: formatUndoLabel(successMessage),
        images: previousLabels,
      });
      showStatus(successMessage, "success");
    } catch (err) {
      showStatus(err instanceof Error ? err.message : "Failed to update selected images", "error");
    } finally {
      setCurationActionId(null);
    }
  }

  async function handleToggleImageLabel(
    image: ApiImage,
    payload: { is_favorite?: boolean; is_family?: boolean; is_approved?: boolean },
    successMessage: string
  ) {
    if (!selectedGalleryId) return;
    const galleryId = selectedGalleryId;
    const previousLabel = captureImageLabelSnapshot(image);
    setCurationActionId(`label-${image.id}`);
    try {
      const updated = await photographerUpdateImageLabels(image.id, payload);
      replaceGalleryImage(updated);
      await refreshGalleryImageSummary(galleryId);
      setCurationUndo({
        kind: "labels",
        galleryId,
        label: formatUndoLabel(successMessage),
        images: [previousLabel],
      });
      showStatus(successMessage, "success");
    } catch (err) {
      showStatus(err instanceof Error ? err.message : "Failed to update image", "error");
    } finally {
      setCurationActionId(null);
    }
  }

  async function handleSetGalleryCover(image: ApiImage) {
    if (!selectedGalleryId) return;
    setCurationActionId(`cover-${image.id}`);
    try {
      const updated = await photographerUpdateGallery(selectedGalleryId, {
        cover_image_id: image.id,
      });
      setGalleries((current) =>
        current.map((gallery) => (gallery.id === updated.id ? updated : gallery))
      );
      showStatus("Gallery cover selected.", "success");
    } catch (err) {
      showStatus(err instanceof Error ? err.message : "Failed to set gallery cover", "error");
    } finally {
      setCurationActionId(null);
    }
  }

  async function handleToggleGalleryVisibility() {
    if (!selectedGallery) return;
    setCurationActionId(`gallery-${selectedGallery.id}`);
    try {
      const updated = await photographerUpdateGallery(selectedGallery.id, {
        is_public: !selectedGallery.is_public,
      });
      setGalleries((current) =>
        current.map((gallery) => (gallery.id === updated.id ? updated : gallery))
      );
      showStatus(updated.is_public ? "Gallery is visible to guests." : "Gallery hidden from guests.", "success");
    } catch (err) {
      showStatus(err instanceof Error ? err.message : "Failed to update gallery visibility", "error");
    } finally {
      setCurationActionId(null);
    }
  }

  async function handleReleaseGallery() {
    if (!selectedGalleryId || !deliveryReady) return;
    setReleasingGallery(true);
    try {
      const release = await photographerReleaseGallery(selectedGalleryId, {
        release_note: releaseNote.trim() || null,
      });
      setGalleryReleases((current) => [release, ...current]);
      if (selectedGallery?.microsite_id) {
        setProjectReleaseSignals((current) => ({ ...current, [selectedGallery.microsite_id]: true }));
      }
      setReleaseNote("");
      showStatus("Gallery release recorded. The handoff history now has a durable checkpoint.", "success");
    } catch (err) {
      showStatus(err instanceof Error ? err.message : "Failed to release gallery", "error");
    } finally {
      setReleasingGallery(false);
    }
  }

  async function persistGalleryImageOrder(nextImages: ApiImage[], actionId: string, successMessage: string) {
    if (!selectedGalleryId) return;
    if (!allGalleryImagesLoaded) {
      showStatus("Load all images before changing global gallery order.", "error");
      return;
    }
    const galleryId = selectedGalleryId;
    const previousImages = galleryImages;
    setGalleryImages(nextImages);
    setCurationActionId(actionId);

    try {
      const reordered = await photographerReorderGalleryImages(
        galleryId,
        nextImages.map((image) => image.id)
      );
      setGalleryImages(reordered);
      setCurationUndo({
        kind: "order",
        galleryId,
        label: formatUndoLabel(successMessage),
        imageIds: previousImages.map((image) => image.id),
        images: previousImages,
      });
      showStatus(successMessage, "success");
    } catch (err) {
      setGalleryImages(previousImages);
      showStatus(err instanceof Error ? err.message : "Failed to update gallery order", "error");
    } finally {
      setCurationActionId(null);
    }
  }

  async function persistGalleryImageMove(
    movedImageId: number,
    targetImageId: number,
    nextImages: ApiImage[],
    actionId: string,
    successMessage: string
  ) {
    if (!selectedGalleryId) return;
    const galleryId = selectedGalleryId;
    const previousImages = galleryImages;
    const previousIndex = previousImages.findIndex((image) => image.id === movedImageId);
    const previousTarget =
      previousIndex > 0
        ? { targetImageId: previousImages[previousIndex - 1].id, position: "after" as const }
        : previousImages[previousIndex + 1]
          ? { targetImageId: previousImages[previousIndex + 1].id, position: "before" as const }
          : null;
    if (!previousTarget) return;
    setGalleryImages(nextImages);
    setCurationActionId(actionId);

    try {
      await photographerMoveGalleryImage(galleryId, movedImageId, targetImageId, "before");
      setCurationUndo({
        kind: "move",
        galleryId,
        label: formatUndoLabel(successMessage),
        imageId: movedImageId,
        targetImageId: previousTarget.targetImageId,
        position: previousTarget.position,
        images: previousImages,
      });
      showStatus(successMessage, "success");
    } catch (err) {
      setGalleryImages(previousImages);
      showStatus(err instanceof Error ? err.message : "Failed to update gallery order", "error");
    } finally {
      setCurationActionId(null);
    }
  }

  async function handleUndoCuration() {
    if (!curationUndo || selectedGalleryId !== curationUndo.galleryId) return;
    setCurationActionId("undo-curation");
    try {
      if (curationUndo.kind === "order") {
        setGalleryImages(curationUndo.images);
        const reordered = await photographerReorderGalleryImages(curationUndo.galleryId, curationUndo.imageIds);
        setGalleryImages(reordered);
      } else if (curationUndo.kind === "move") {
        setGalleryImages(curationUndo.images);
        await photographerMoveGalleryImage(
          curationUndo.galleryId,
          curationUndo.imageId,
          curationUndo.targetImageId,
          curationUndo.position
        );
      } else {
        const restoredImages = await Promise.all(
          curationUndo.images.map((image) =>
            photographerUpdateImageLabels(image.id, {
              is_approved: image.is_approved,
              is_favorite: image.is_favorite,
              is_family: image.is_family,
            })
          )
        );
        const restoredById = new Map(restoredImages.map((image) => [image.id, image]));
        setGalleryImages((current) =>
          current.map((image) => restoredById.get(image.id) ?? image)
        );
        await refreshGalleryImageSummary(curationUndo.galleryId);
        setSelectedCurationImageIds([]);
      }
      showStatus(`Undid: ${curationUndo.label}.`, "success");
      setCurationUndo(null);
    } catch (err) {
      showStatus(err instanceof Error ? err.message : "Failed to undo curation change", "error");
    } finally {
      setCurationActionId(null);
    }
  }

  async function handleImageDragStart(event: DragEvent<HTMLButtonElement>, imageId: number) {
    if (curationActionId) {
      event.preventDefault();
      return;
    }
    setDraggedCurationImageId(imageId);
    setDragOverCurationImageId(null);
    event.dataTransfer.effectAllowed = "move";
    event.dataTransfer.setData("text/plain", String(imageId));
  }

  function handleImageDragOver(event: DragEvent<HTMLElement>, imageId: number) {
    if (!draggedCurationImageId || draggedCurationImageId === imageId || curationActionId) return;
    event.preventDefault();
    event.dataTransfer.dropEffect = "move";
    setDragOverCurationImageId(imageId);
  }

  async function handleImageDrop(event: DragEvent<HTMLElement>, targetImageId: number) {
    event.preventDefault();
    const draggedId = Number(event.dataTransfer.getData("text/plain")) || draggedCurationImageId;
    setDraggedCurationImageId(null);
    setDragOverCurationImageId(null);
    if (!draggedId || draggedId === targetImageId || curationActionId) return;

    const currentIndex = galleryImages.findIndex((image) => image.id === draggedId);
    const targetIndex = galleryImages.findIndex((image) => image.id === targetImageId);
    if (currentIndex < 0 || targetIndex < 0) return;

    const nextImages = [...galleryImages];
    const [moved] = nextImages.splice(currentIndex, 1);
    nextImages.splice(targetIndex, 0, moved);
    if (allGalleryImagesLoaded) {
      await persistGalleryImageOrder(nextImages, `drag-${draggedId}`, "Gallery order updated by drag and drop.");
      return;
    }
    await persistGalleryImageMove(
      draggedId,
      targetImageId,
      nextImages,
      `drag-${draggedId}`,
      "Gallery order updated by drag and drop."
    );
  }

  function handleImageDragEnd() {
    setDraggedCurationImageId(null);
    setDragOverCurationImageId(null);
  }

  async function handleMoveImage(imageId: number, direction: -1 | 1) {
    const currentIndex = galleryImages.findIndex((image) => image.id === imageId);
    const nextIndex = currentIndex + direction;
    if (currentIndex < 0 || nextIndex < 0 || nextIndex >= galleryImages.length) return;

    const nextImages = [...galleryImages];
    const [moved] = nextImages.splice(currentIndex, 1);
    nextImages.splice(nextIndex, 0, moved);
    await persistGalleryImageOrder(nextImages, `move-${imageId}`, "Gallery order updated.");
  }

  async function handleMoveImageToEdge(imageId: number, edge: "first" | "last") {
    const currentIndex = galleryImages.findIndex((image) => image.id === imageId);
    if (currentIndex < 0) return;
    if ((edge === "first" && currentIndex === 0) || (edge === "last" && currentIndex === galleryImages.length - 1)) {
      return;
    }

    const nextImages = [...galleryImages];
    const [moved] = nextImages.splice(currentIndex, 1);
    nextImages.splice(edge === "first" ? 0 : nextImages.length, 0, moved);
    await persistGalleryImageOrder(
      nextImages,
      `move-${imageId}`,
      edge === "first" ? "Image moved to the start." : "Image moved to the end."
    );
  }

  function handleImageCardKeyDown(event: KeyboardEvent<HTMLElement>, imageId: number) {
    if (curationActionId) return;
    if (!event.altKey) return;

    if (event.key === "ArrowUp") {
      event.preventDefault();
      void handleMoveImage(imageId, -1);
    } else if (event.key === "ArrowDown") {
      event.preventDefault();
      void handleMoveImage(imageId, 1);
    } else if (event.key === "Home") {
      event.preventDefault();
      void handleMoveImageToEdge(imageId, "first");
    } else if (event.key === "End") {
      event.preventDefault();
      void handleMoveImageToEdge(imageId, "last");
    }
  }

  function queueFiles(nextFiles: FileList | null) {
    if (!nextFiles) return;
    setUploadQueue((current) => {
      const queued = [...current];
      const existing = new Set(
        current.map((item) => `${item.file.name}-${item.file.size}-${item.file.lastModified}`)
      );
      for (const file of Array.from(nextFiles)) {
        const key = `${file.name}-${file.size}-${file.lastModified}`;
        if (existing.has(key)) continue;
        existing.add(key);
        queued.push({
          id: `${key}-${queued.length}`,
          file,
          status: "queued",
          message: "Ready to upload.",
        });
      }
      return queued;
    });
  }

  function removeQueuedFile(id: string) {
    if (uploadingBatch) return;
    setUploadQueue((current) => current.filter((item) => item.id !== id));
  }

  function retryFailedUploads() {
    if (uploadingBatch) return;
    setUploadQueue((current) =>
      current.map((item) =>
        item.status === "failed"
          ? { ...item, status: "queued", message: "Queued for retry." }
          : item
      )
    );
    showStatus("Failed uploads moved back into the queue.");
  }

  return (
    <main className="min-h-screen bg-[var(--background)] text-white px-6 py-8 md:px-12">
      <div className="max-w-6xl mx-auto space-y-8">
        <header className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 border border-[var(--border)] rounded-xl p-5 bg-[var(--card)]">
          <div>
            <p className="text-xs uppercase tracking-[0.16em] text-white/50">Photographer Portal</p>
            <h1 className="text-3xl font-serif mt-1">Wedding Projects Dashboard</h1>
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
                  : "border border-[var(--border)] bg-[var(--surface)] text-white/85"
            }`}
          >
            {status}
          </div>
        ) : null}

        <section className="grid gap-4 md:grid-cols-3">
          <article className="rounded-xl border border-[var(--border)] bg-[var(--card)] p-5">
            <p className="text-xs uppercase tracking-[0.16em] text-white/45">Active Projects</p>
            <p className="mt-3 text-3xl font-serif">{liveProjectsCount}</p>
            <p className="mt-2 text-sm text-white/60">
              {projectStatusCounts.upcoming} upcoming, {projectStatusCounts.active} active, {projectStatusCounts.released} released, {projectStatusCounts.archived} archived.
            </p>
          </article>
          <article className="rounded-xl border border-[var(--border)] bg-[var(--card)] p-5">
            <p className="text-xs uppercase tracking-[0.16em] text-white/45">Portfolio Images</p>
            <p className="mt-3 text-3xl font-serif">{website?.portfolio_images.length ?? 0}</p>
            <p className="mt-2 text-sm text-white/60">Premium proof that powers your public-facing website.</p>
          </article>
          <article className="rounded-xl border border-[var(--border)] bg-[var(--card)] p-5">
            <p className="text-xs uppercase tracking-[0.16em] text-white/45">Publishing Status</p>
            <p className="mt-3 text-3xl font-serif">{website?.is_published ? "Live" : "Draft"}</p>
            <p className="mt-2 text-sm text-white/60">
              Your photographer website is {website?.is_published ? "visible to visitors" : "still private"}.
            </p>
          </article>
        </section>

        {/* Tab navigation */}
        <div className="flex gap-1 border-b border-[var(--border)]">
          {(["projects", "website"] as ActiveTab[]).map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => { setActiveTab(tab); setStatus(null); }}
              className={`px-5 py-2.5 text-sm uppercase tracking-[0.12em] transition-colors border-b-2 -mb-px ${
                activeTab === tab
                  ? "border-[var(--color-gold)] text-white"
                  : "border-transparent text-white/50 hover:text-white/80"
              }`}
            >
              {tab === "projects" ? "Wedding Projects" : "My Website"}
            </button>
          ))}
        </div>

        {activeTab === "website" && (
          <div className="space-y-6">
            <section className="grid gap-4 md:grid-cols-3">
              {websiteReadiness.map((item) => (
                <article
                  key={item.label}
                  className={`rounded-xl border p-5 ${
                    item.done
                      ? "border-emerald-400/20 bg-emerald-500/8"
                      : "border-[var(--border)] bg-[var(--card)]"
                  }`}
                >
                  <p className="text-xs uppercase tracking-[0.16em] text-white/45">{item.label}</p>
                  <p className={`mt-3 text-lg font-medium ${item.done ? "text-emerald-200" : "text-white/90"}`}>
                    {item.done ? "Ready" : "Needs attention"}
                  </p>
                  <p className="mt-2 text-sm text-white/60">{item.detail}</p>
                </article>
              ))}
            </section>
            <form onSubmit={handleSaveWebsite} className="border border-[var(--border)] rounded-xl p-5 bg-[var(--card)] space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-xl font-serif">Website Settings</h2>
              {website?.is_published && (
                  <span className="text-xs text-[var(--color-gold)]/70 uppercase tracking-[0.12em]">Published</span>
                )}
            </div>
            <p className="text-sm text-white/60">
              Keep this page guest-ready before publishing. Save here first, then review the public-facing result with your latest portfolio and brand details.
            </p>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label className="text-xs uppercase tracking-[0.12em] text-white/50">Tagline</label>
                  <input
                    value={wsTagline}
                    onChange={(e) => setWsTagline(e.target.value)}
                    placeholder="Your photography tagline"
                    maxLength={250}
                    className="w-full rounded-md bg-[var(--surface)] border border-white/20 px-3 py-2 text-sm"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs uppercase tracking-[0.12em] text-white/50">Custom Domain</label>
                  <input
                    value={wsCustomDomain}
                    onChange={(e) => setWsCustomDomain(e.target.value)}
                    placeholder="portfolio.yourdomain.com"
                    className="w-full rounded-md bg-[var(--surface)] border border-white/20 px-3 py-2 text-sm"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs uppercase tracking-[0.12em] text-white/50">Instagram URL</label>
                  <input
                    value={wsInstagram}
                    onChange={(e) => setWsInstagram(e.target.value)}
                    placeholder="https://instagram.com/yourhandle"
                    className="w-full rounded-md bg-[var(--surface)] border border-white/20 px-3 py-2 text-sm"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs uppercase tracking-[0.12em] text-white/50">Hero Image URL</label>
                  <input
                    value={wsHeroImage}
                    onChange={(e) => setWsHeroImage(e.target.value)}
                    placeholder="https://..."
                    className="w-full rounded-md bg-[var(--surface)] border border-white/20 px-3 py-2 text-sm"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs uppercase tracking-[0.12em] text-white/50">Hero Video URL</label>
                  <input
                    value={wsHeroVideo}
                    onChange={(e) => setWsHeroVideo(e.target.value)}
                    placeholder="https://..."
                    className="w-full rounded-md bg-[var(--surface)] border border-white/20 px-3 py-2 text-sm"
                  />
                </div>
                <div className="space-y-1 md:col-span-2">
                  <label className="text-xs uppercase tracking-[0.12em] text-white/50">External Website URL</label>
                  <input
                    value={wsWebsiteUrl}
                    onChange={(e) => setWsWebsiteUrl(e.target.value)}
                    placeholder="https://yoursite.com"
                    className="w-full rounded-md bg-[var(--surface)] border border-white/20 px-3 py-2 text-sm"
                  />
                </div>
                <div className="space-y-1 md:col-span-2">
                  <label className="text-xs uppercase tracking-[0.12em] text-white/50">About / Bio</label>
                  <textarea
                    value={wsBio}
                    onChange={(e) => setWsBio(e.target.value)}
                    placeholder="Tell couples about your style and approach..."
                    maxLength={5000}
                    rows={5}
                    className="w-full rounded-md bg-[var(--surface)] border border-white/20 px-3 py-2 text-sm resize-y"
                  />
                </div>
              </div>
              <label className="flex items-center gap-3 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={wsPublished}
                  onChange={(e) => setWsPublished(e.target.checked)}
                  className="w-4 h-4 rounded accent-[var(--color-gold)]"
                />
                <span className="text-sm text-white/80">Publish my website (visible at fotryx.com/[your-slug])</span>
              </label>
              <Button type="submit" disabled={wsSaving}>{wsSaving ? "Saving..." : "Save Photographer Website"}</Button>
            </form>

            <div className="border border-[var(--border)] rounded-xl p-5 bg-[var(--card)] space-y-4">
              <h2 className="text-xl font-serif">Portfolio Images</h2>
              {website && website.portfolio_images.length > 0 ? (
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
                  {website.portfolio_images.map((img) => (
                    <div key={img.id} className="relative group rounded-md overflow-hidden aspect-square bg-[var(--surface)]">
                      <Image
                        src={img.cdn_url}
                        alt={img.caption ?? ""}
                        fill
                        unoptimized
                        sizes="(max-width: 768px) 50vw, 25vw"
                        className="object-cover"
                      />
                      <button
                        type="button"
                        onClick={() => void handleDeletePortfolioImage(img.id)}
                        className="absolute inset-0 flex items-center justify-center bg-black/60 opacity-0 group-hover:opacity-100 transition-opacity text-white text-xs uppercase tracking-[0.12em]"
                      >
                        Remove
                      </button>
                      {img.caption && (
                        <p className="absolute bottom-0 left-0 right-0 px-2 py-1 text-[10px] bg-black/60 text-white/70 truncate">
                          {img.caption}
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-sm text-white/60">
                  No portfolio images yet. Add a few strong samples so couples see immediate proof of style before they contact you.
                </p>
              )}

              <form onSubmit={handleAddPortfolioImage} className="flex flex-col sm:flex-row gap-3 items-start sm:items-end pt-2 border-t border-white/10">
                <div className="flex-1 space-y-1 w-full">
                  <label className="text-xs uppercase tracking-[0.12em] text-white/50">Add Image</label>
                  <input
                    type="file"
                    accept=".jpg,.jpeg,.png,.webp"
                    onChange={(e) => setWsPortfolioFile(e.target.files?.[0] ?? null)}
                    className="w-full rounded-md bg-[var(--surface)] border border-white/20 px-3 py-2 text-sm"
                    required
                  />
                </div>
                <div className="w-full sm:w-48 space-y-1">
                  <label className="text-xs uppercase tracking-[0.12em] text-white/50">Caption (optional)</label>
                  <input
                    value={wsPortfolioCaption}
                    onChange={(e) => setWsPortfolioCaption(e.target.value)}
                    placeholder="Caption"
                    maxLength={300}
                    className="w-full rounded-md bg-[var(--surface)] border border-white/20 px-3 py-2 text-sm"
                  />
                </div>
                <Button type="submit" disabled={!wsPortfolioFile || wsSaving} className="shrink-0">
                  {wsSaving ? "Uploading..." : "Add"}
                </Button>
              </form>
            </div>
          </div>
        )}

        {activeTab === "projects" && <>
        <section className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
          {projectReadiness.map((item) => (
            <article
              key={item.label}
              className={`rounded-xl border p-5 ${
                item.done
                  ? "border-emerald-400/20 bg-emerald-500/8"
                  : "border-[var(--border)] bg-[var(--card)]"
              }`}
            >
              <p className="text-xs uppercase tracking-[0.16em] text-white/45">{item.label}</p>
              <p className={`mt-3 text-lg font-medium ${item.done ? "text-emerald-200" : "text-white/90"}`}>
                {item.done ? "Ready" : "Needs attention"}
              </p>
              <p className="mt-2 text-sm text-white/60">{item.detail}</p>
            </article>
          ))}
        </section>

        <section className="grid gap-4 md:grid-cols-3">
          <article className="rounded-xl border border-[var(--border)] bg-[var(--card)] p-5">
            <p className="text-xs uppercase tracking-[0.16em] text-white/45">Selected Project</p>
            <p className="mt-3 text-2xl font-serif">{selectedMicrosite?.slug ?? "None selected"}</p>
            <p className="mt-2 text-sm text-white/60">
              {selectedMicrosite
                ? "This is the project your edits and uploads will affect."
                : "Pick a wedding project first so couple updates and gallery uploads land in the right place."}
            </p>
          </article>
          <article className="rounded-xl border border-[var(--border)] bg-[var(--card)] p-5">
            <p className="text-xs uppercase tracking-[0.16em] text-white/45">Gallery Target</p>
            <p className="mt-3 text-2xl font-serif">{selectedGallery?.title ?? "Choose a gallery"}</p>
            <p className="mt-2 text-sm text-white/60">
              {selectedGallery
                ? "Uploads will land in this guest-facing gallery."
                : "Create or select a gallery before starting a batch so media does not end up in the wrong place."}
            </p>
          </article>
          <article className="rounded-xl border border-[var(--border)] bg-[var(--card)] p-5">
            <p className="text-xs uppercase tracking-[0.16em] text-white/45">Project Delivery Status</p>
            <p className="mt-3 text-2xl font-serif">
              {selectedProjectStatus?.label ?? "Waiting"}
            </p>
            <p className="mt-2 text-sm text-white/60">
              {selectedMicrosite
                ? selectedProjectStatus?.detail
                : "Choose a project to see whether you are working on upcoming, active, released, or archived work."}
            </p>
          </article>
        </section>

        <section className="border border-[var(--border)] rounded-xl p-5 bg-[var(--card)]">
          <h2 className="text-xl font-serif mb-4">Wedding Projects</h2>
          {microsites.length === 0 ? (
            <p className="text-sm text-white/60">
              No wedding projects are linked to this photographer yet. Ask an admin to assign a microsite before editing couple content or uploading galleries.
            </p>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {microsites.map((microsite) => {
                const status = projectDeliveryStatuses[microsite.id] ?? deriveProjectDeliveryStatus(microsite, false);
                return (
                  <button
                    key={microsite.id}
                    type="button"
                    onClick={() => setSelectedMicrositeId(microsite.id)}
                    className={`text-left border rounded-lg p-4 transition-colors ${
                      selectedMicrositeId === microsite.id
                        ? "border-[rgba(212,175,55,0.6)] bg-[rgba(212,175,55,0.08)]"
                        : "border-white/10 bg-[var(--surface)] hover:border-white/30"
                    }`}
                  >
                    <h3 className="text-lg font-medium">{microsite.slug}</h3>
                    <p className="text-xs uppercase tracking-[0.14em] text-white/55 mt-1">{status.label}</p>
                    <p className="mt-2 text-sm text-white/55">{status.detail}</p>
                  </button>
                );
              })}
            </div>
          )}
        </section>

        <section className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <form onSubmit={handleSaveCoupleIntro} className="border border-[var(--border)] rounded-xl p-5 bg-[var(--card)] space-y-3">
            <h2 className="text-xl font-serif">Couple Introduction</h2>
            <p className="text-sm text-white/70">Selected project: {selectedMicrosite?.slug || "None"}</p>
            <p className="text-sm text-white/55">Keep the couple names and portraits aligned with the guest-facing microsite cover story.</p>
            {!selectedMicrosite ? (
              <div className="rounded-lg border border-white/10 bg-[var(--surface)] px-4 py-3 text-sm text-white/70">
                Select a wedding project first. This editor only becomes active after a project is chosen.
              </div>
            ) : null}
            <input
              value={groomName}
              onChange={(event) => setGroomName(event.target.value)}
              placeholder="Groom name"
              className="w-full rounded-md bg-[var(--surface)] border border-white/20 px-3 py-2"
            />
            <input
              value={brideName}
              onChange={(event) => setBrideName(event.target.value)}
              placeholder="Bride name"
              className="w-full rounded-md bg-[var(--surface)] border border-white/20 px-3 py-2"
            />
            <input
              value={groomImageUrl}
              onChange={(event) => setGroomImageUrl(event.target.value)}
              placeholder="Groom image URL"
              className="w-full rounded-md bg-[var(--surface)] border border-white/20 px-3 py-2"
            />
            <input
              value={brideImageUrl}
              onChange={(event) => setBrideImageUrl(event.target.value)}
              placeholder="Bride image URL"
              className="w-full rounded-md bg-[var(--surface)] border border-white/20 px-3 py-2"
            />
            <Button type="submit" disabled={!selectedMicrosite}>Save Introduction</Button>
          </form>

          <form onSubmit={handleCreateGallery} className="border border-[var(--border)] rounded-xl p-5 bg-[var(--card)] space-y-3">
            <h2 className="text-xl font-serif">Gallery Upload Manager</h2>
            <p className="text-sm text-white/70">Selected project: {selectedMicrosite?.slug || "None"}</p>
            <p className="text-sm text-white/55">Create the destination gallery first so couples and guests see a clean, intentional album structure.</p>
            {!selectedMicrositeId ? (
              <div className="rounded-lg border border-white/10 bg-[var(--surface)] px-4 py-3 text-sm text-white/70">
                Select a project before creating a gallery. Each gallery belongs to one wedding microsite.
              </div>
            ) : null}
            <input
              value={galleryTitle}
              onChange={(event) => setGalleryTitle(event.target.value)}
              placeholder="New gallery title"
              className="w-full rounded-md bg-[var(--surface)] border border-white/20 px-3 py-2"
              required
            />
            <Button type="submit" disabled={!selectedMicrositeId}>Create Gallery</Button>
          </form>

          <form onSubmit={handleUpload} className="border border-[var(--border)] rounded-xl p-5 bg-[var(--card)] space-y-3">
            <div className="space-y-1">
              <h2 className="text-xl font-serif">Batch Upload Queue</h2>
              <p className="text-sm text-white/55">
                Add a group of image files, review the queue, then upload them into the selected gallery with clear status for each file.
              </p>
            </div>
            {!selectedMicrositeId ? (
              <div className="rounded-lg border border-white/10 bg-[var(--surface)] px-4 py-3 text-sm text-white/70">
                Select a project first, then create or choose a gallery before adding files to the upload queue.
              </div>
            ) : null}
            <select
              value={selectedGalleryId ?? ""}
              onChange={(event) => setSelectedGalleryId(Number(event.target.value))}
              className="w-full rounded-md bg-[var(--surface)] border border-white/20 px-3 py-2"
              required
              disabled={!selectedMicrositeId || galleries.length === 0}
            >
              <option value="" disabled>Select gallery</option>
              {galleries.map((gallery) => (
                <option key={gallery.id} value={gallery.id}>{gallery.title}</option>
              ))}
            </select>
            {selectedMicrositeId && galleries.length === 0 ? (
              <p className="text-sm text-white/60">
                No galleries exist for this project yet. Create one in the Gallery Upload Manager before starting a batch.
              </p>
            ) : null}
            <input
              type="file"
              accept=".jpg,.jpeg,.png,.webp"
              multiple
              onChange={(event) => {
                queueFiles(event.target.files);
                event.target.value = "";
              }}
              className="w-full rounded-md bg-[var(--surface)] border border-white/20 px-3 py-2"
              disabled={!selectedGalleryId}
            />
            <div className="rounded-lg border border-white/10 bg-[var(--surface)] px-4 py-3 text-sm text-white/75">
              <p>
                Queue status: {uploadSummary.total} file{uploadSummary.total === 1 ? "" : "s"} ready,
                {" "}{uploadSummary.uploading} uploading,
                {" "}{uploadSummary.uploaded} complete,
                {" "}{uploadSummary.failed} failed.
              </p>
            </div>
            {uploadQueue.length > 0 ? (
              <div className="space-y-2">
                {uploadQueue.map((item) => (
                  <div
                    key={item.id}
                    className="flex flex-col gap-2 rounded-lg border border-white/10 bg-[var(--surface)] px-4 py-3 text-sm md:flex-row md:items-center md:justify-between"
                  >
                    <div>
                      <p className="font-medium text-white/90">{item.file.name}</p>
                      <p className="text-white/55">
                        {(item.file.size / 1024 / 1024).toFixed(2)} MB
                      </p>
                    </div>
                    <div className="flex items-center gap-3">
                      <p className="text-white/75">
                        {item.status === "queued" ? "Queued" : item.status === "uploading" ? "Uploading" : item.status === "uploaded" ? "Completed" : "Failed"}
                        {item.message ? ` - ${item.message}` : ""}
                      </p>
                      <button
                        type="button"
                        onClick={() => removeQueuedFile(item.id)}
                        disabled={uploadingBatch || item.status === "uploading"}
                        className="text-xs uppercase tracking-[0.12em] text-[var(--color-gold)] disabled:text-white/30"
                      >
                        Remove
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-sm text-white/55">No upload files queued yet. Add one or more `.jpg`, `.jpeg`, `.png`, or `.webp` files to begin.</p>
            )}
            <div className="flex flex-col gap-3 sm:flex-row">
              <Button type="submit" disabled={!selectedGalleryId || uploadQueue.length === 0 || uploadingBatch}>
                {uploadingBatch ? "Uploading..." : "Start Batch Upload"}
              </Button>
              <Button
                type="button"
                variant="outline"
                onClick={retryFailedUploads}
                disabled={uploadingBatch || uploadSummary.failed === 0}
              >
                Retry Failed Uploads
              </Button>
            </div>
          </form>

          <section className="border border-[var(--border)] rounded-xl p-5 bg-[var(--card)] space-y-5 md:col-span-2">
            <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
              <div>
                <p className="text-xs uppercase tracking-[0.16em] text-white/45">Curation Console</p>
                <h2 className="mt-2 text-xl font-serif">Gallery Delivery Review</h2>
                <p className="mt-2 max-w-2xl text-sm text-white/60">
                  Choose the guest-facing order, cover, approvals, featured moments, and family selections before the couple or guests see the gallery.
                </p>
              </div>
              <Button
                type="button"
                variant="outline"
                onClick={handleToggleGalleryVisibility}
                disabled={!selectedGallery || curationActionId === `gallery-${selectedGallery?.id}`}
              >
                {selectedGallery?.is_public ? "Hide Gallery" : "Show Gallery"}
              </Button>
            </div>

            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
              {[
                { label: "Total", value: curationSummary.total },
                { label: "Approved", value: curationSummary.approved },
                { label: "Hidden", value: curationSummary.hidden },
                { label: "Featured", value: curationSummary.favorite },
                { label: "Family", value: curationSummary.family },
              ].map((item) => (
                <article key={item.label} className="rounded-lg border border-white/10 bg-[var(--surface)] px-4 py-3">
                  <p className="text-xs uppercase tracking-[0.14em] text-white/45">{item.label}</p>
                  <p className="mt-2 text-2xl font-serif">{item.value}</p>
                </article>
              ))}
            </div>

            <div
              className={`rounded-xl border p-4 ${
                deliveryBlockers.length === 0
                  ? "border-emerald-300/25 bg-emerald-500/10"
                  : "border-amber-300/25 bg-amber-500/10"
              }`}
            >
              <div className="flex flex-col gap-2 md:flex-row md:items-start md:justify-between">
                <div>
                  <p className="flex items-center gap-2 text-xs uppercase tracking-[0.14em] text-white/55">
                    <ListChecks size={14} /> Delivery Next Actions
                  </p>
                  <p className="mt-2 text-sm text-white/70">
                    {deliveryBlockers.length === 0
                      ? "No release blockers are visible for this gallery. Preview the guest output, then record handoff."
                      : `${deliveryBlockers.length} release blocker${deliveryBlockers.length === 1 ? "" : "s"} need attention before handoff.`}
                  </p>
                </div>
                <span
                  className={`rounded-full border px-3 py-1.5 text-xs uppercase tracking-[0.12em] ${
                    deliveryBlockers.length === 0
                      ? "border-emerald-300/40 text-emerald-100"
                      : "border-amber-300/40 text-amber-100"
                  }`}
                >
                  {deliveryBlockers.length === 0 ? "Clear" : "Blocked"}
                </span>
              </div>
              {deliveryBlockers.length > 0 ? (
                <div className="mt-4 grid gap-3 md:grid-cols-2">
                  {deliveryBlockers.map((item) => (
                    <div key={item.label} className="rounded-lg border border-white/10 bg-black/15 p-3">
                      <p className="text-sm font-medium text-white/90">{item.label}</p>
                      <p className="mt-1 text-xs leading-relaxed text-white/60">{item.detail}</p>
                    </div>
                  ))}
                </div>
              ) : null}
            </div>

            <div className="flex flex-col gap-3 rounded-xl border border-white/10 bg-[var(--surface)] p-4 md:flex-row md:items-center md:justify-between">
              <div>
                <p className="flex items-center gap-2 text-xs uppercase tracking-[0.14em] text-white/45">
                  <RotateCcw size={14} /> Curation Recovery
                </p>
                <p className="mt-2 text-sm text-white/60">
                  {curationUndo
                    ? `Last change: ${curationUndo.label}.`
                    : "Undo becomes available after a label or ordering change."}
                </p>
              </div>
              <button
                type="button"
                onClick={() => void handleUndoCuration()}
                disabled={!curationUndo || Boolean(curationActionId)}
                className="inline-flex items-center justify-center gap-2 rounded-full border border-white/10 px-4 py-2 text-xs uppercase tracking-[0.12em] text-white/75 hover:bg-white/5 disabled:text-white/30"
              >
                <RotateCcw size={14} /> {curationActionId === "undo-curation" ? "Undoing..." : "Undo Last Change"}
              </button>
            </div>

            <div className="rounded-xl border border-white/10 bg-[var(--surface)] p-4">
              <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
                <div>
                  <p className="flex items-center gap-2 text-xs uppercase tracking-[0.14em] text-white/45">
                    <ListChecks size={14} /> Delivery Checklist
                  </p>
                  <p className="mt-2 text-sm text-white/65">
                    {deliveryReadyCount} of {deliveryRequiredChecks.length} required checks ready for this gallery.
                  </p>
                </div>
                <div className={`rounded-full border px-3 py-1.5 text-xs uppercase tracking-[0.12em] ${
                  deliveryReady
                    ? "border-emerald-300/40 text-emerald-100"
                    : "border-amber-300/35 text-amber-100"
                }`}>
                  {deliveryReady ? "Ready" : "Needs Review"}
                </div>
              </div>
              <div className="mt-4 grid gap-3 md:grid-cols-2 xl:grid-cols-5">
                {deliveryChecklist.map((item) => (
                  <div key={item.label} className="rounded-lg border border-white/10 bg-black/10 p-3">
                    <p className="flex items-center gap-2 text-sm text-white/85">
                      {item.done ? <CheckCircle2 size={15} className="text-emerald-200" /> : <Square size={15} className="text-white/35" />}
                      {item.label}
                      {item.required === false ? <span className="text-xs text-white/35">Optional</span> : null}
                    </p>
                    <p className="mt-2 text-xs leading-relaxed text-white/55">{item.detail}</p>
                  </div>
                ))}
              </div>
            </div>

            <div className="grid gap-4 lg:grid-cols-[1fr_320px]">
              <div className="rounded-xl border border-white/10 bg-[var(--surface)] p-4">
                <p className="text-xs uppercase tracking-[0.14em] text-white/45">Release Confirmation</p>
                <h3 className="mt-2 text-lg font-serif">Record Photographer Handoff</h3>
                <p className="mt-2 text-sm text-white/60">
                  Release creates a permanent checkpoint with the approved, hidden, featured, family, cover, and visibility state at the moment of handoff.
                </p>
                {latestReleaseNeedsRefresh ? (
                  <div className="mt-4 flex gap-2 rounded-lg border border-amber-300/25 bg-amber-500/10 p-3 text-sm text-amber-100">
                    <AlertTriangle size={16} className="mt-0.5 shrink-0" />
                    <p>
                      This gallery changed after the latest release. Record an updated handoff when the live guest-facing state is ready.
                    </p>
                  </div>
                ) : null}
                {releaseChangeSummary.length > 0 ? (
                  <div className="mt-4 rounded-lg border border-white/10 bg-black/10 p-3">
                    <p className="flex items-center gap-2 text-xs uppercase tracking-[0.14em] text-white/45">
                      <ListChecks size={14} /> Release Summary
                    </p>
                    <div className="mt-3 grid gap-2 md:grid-cols-2">
                      {releaseChangeSummary.map((item) => (
                        <div
                          key={item.label}
                          className={`rounded-md border px-3 py-2 ${
                            item.tone === "warning"
                              ? "border-amber-300/25 bg-amber-500/10"
                              : item.tone === "ok"
                                ? "border-emerald-300/25 bg-emerald-500/10"
                                : "border-white/10 bg-white/[0.03]"
                          }`}
                        >
                          <p className="text-sm text-white/85">{item.label}</p>
                          <p className="mt-1 text-xs leading-relaxed text-white/55">{item.detail}</p>
                        </div>
                      ))}
                    </div>
                  </div>
                ) : null}
                <div className="mt-4 rounded-lg border border-white/10 bg-black/10 p-3">
                  <p className="flex items-center gap-2 text-xs uppercase tracking-[0.14em] text-white/45">
                    <Eye size={14} /> Preview Confidence
                  </p>
                  <div className="mt-3 flex flex-col gap-2 sm:flex-row sm:flex-wrap">
                    {guestGalleryPreviewHref ? (
                      <a
                        href={guestGalleryPreviewHref}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center justify-center gap-2 rounded-full border border-[rgba(212,175,55,0.45)] px-4 py-2 text-xs uppercase tracking-[0.12em] text-white hover:bg-[rgba(212,175,55,0.12)]"
                      >
                        <ExternalLink size={14} /> Preview Guest Gallery
                      </a>
                    ) : (
                      <button
                        type="button"
                        disabled
                        className="inline-flex items-center justify-center gap-2 rounded-full border border-white/10 px-4 py-2 text-xs uppercase tracking-[0.12em] text-white/30"
                      >
                        <ExternalLink size={14} /> Preview Guest Gallery
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setShowCoupleHandoffPreview((current) => !current)}
                      disabled={!selectedGallery}
                      className="inline-flex items-center justify-center gap-2 rounded-full border border-white/10 px-4 py-2 text-xs uppercase tracking-[0.12em] text-white/75 hover:bg-white/5 disabled:text-white/30"
                    >
                      <Users size={14} /> {showCoupleHandoffPreview ? "Hide Couple Preview" : "Preview Couple Handoff"}
                    </button>
                  </div>
                  <p className="mt-3 text-xs leading-relaxed text-white/50">
                    {selectedGallery?.is_public && selectedMicrosite?.is_public
                      ? "Guest preview opens the live guest-facing gallery."
                      : "Private microsites or hidden galleries may require access before the guest preview is reachable."}
                  </p>
                </div>
                {showCoupleHandoffPreview && selectedGallery ? (
                  <div className="mt-4 rounded-lg border border-[rgba(212,175,55,0.24)] bg-[rgba(212,175,55,0.08)] p-3">
                    <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
                      <div>
                        <p className="text-xs uppercase tracking-[0.14em] text-[var(--color-gold)]">Couple Handoff Preview</p>
                        <p className="mt-1 text-sm text-white/65">
                          {latestGalleryRelease && !latestReleaseNeedsRefresh
                            ? `Couple portal shows the latest release recorded ${formatReleaseTime(latestGalleryRelease.released_at)}.`
                            : "Recording release will update the couple handoff summary with the current gallery state."}
                        </p>
                      </div>
                      <div className={`rounded-full border px-3 py-1.5 text-xs uppercase tracking-[0.12em] ${
                        latestGalleryRelease && !latestReleaseNeedsRefresh
                          ? "border-emerald-300/35 text-emerald-100"
                          : "border-amber-300/35 text-amber-100"
                      }`}>
                        {latestGalleryRelease && !latestReleaseNeedsRefresh ? "Released" : "Pending Update"}
                      </div>
                    </div>
                    <div className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-5">
                      {coupleHandoffPreviewRows.map((item) => (
                        <div key={item.label} className="rounded-md border border-white/10 bg-black/10 px-3 py-2">
                          <p className="text-xs uppercase tracking-[0.12em] text-white/40">{item.label}</p>
                          <p className="mt-1 text-sm text-white/85">{item.value}</p>
                        </div>
                      ))}
                    </div>
                    {releaseNote.trim() && (latestReleaseNeedsRefresh || !latestGalleryRelease) ? (
                      <p className="mt-3 rounded-md border border-white/10 bg-black/10 px-3 py-2 text-sm text-white/65">
                        {releaseNote.trim()}
                      </p>
                    ) : latestGalleryRelease?.release_note && !latestReleaseNeedsRefresh ? (
                      <p className="mt-3 rounded-md border border-white/10 bg-black/10 px-3 py-2 text-sm text-white/65">
                        {latestGalleryRelease.release_note}
                      </p>
                    ) : null}
                  </div>
                ) : null}
                <textarea
                  value={releaseNote}
                  onChange={(event) => setReleaseNote(event.target.value)}
                  rows={3}
                  maxLength={1000}
                  placeholder="Optional note for the couple or internal handoff history."
                  className="mt-4 w-full rounded-lg border border-white/10 bg-black/15 px-3 py-2 text-sm text-white/85 outline-none focus:border-[rgba(212,175,55,0.55)]"
                />
                <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <p className="text-xs text-white/50">
                    {deliveryReady
                      ? "All release checks are complete."
                      : "Complete the readiness checks before recording handoff."}
                  </p>
                  <Button
                    type="button"
                    onClick={() => void handleReleaseGallery()}
                    disabled={!selectedGallery || !deliveryReady || releasingGallery}
                  >
                    {releasingGallery ? "Recording..." : latestReleaseNeedsRefresh ? "Record Updated Release" : "Record Release"}
                  </Button>
                </div>
              </div>

              <aside className="rounded-xl border border-white/10 bg-[var(--surface)] p-4">
                <p className="text-xs uppercase tracking-[0.14em] text-white/45">Handoff History</p>
                {loadingGalleryReleases ? (
                  <p className="mt-3 text-sm text-white/60">Loading release history...</p>
                ) : latestGalleryRelease ? (
                  <div className="mt-3 space-y-3">
                    <div className="rounded-lg border border-[rgba(212,175,55,0.28)] bg-black/15 p-3">
                      <p className="text-sm text-white/85">{formatReleaseTime(latestGalleryRelease.released_at)}</p>
                      <p className="mt-1 text-xs text-white/50">
                        {latestGalleryRelease.approved_images} approved | {latestGalleryRelease.hidden_images} hidden
                      </p>
                      <p className={`mt-2 text-xs ${latestReleaseNeedsRefresh ? "text-amber-100" : "text-emerald-100"}`}>
                        {latestReleaseNeedsRefresh ? "Live gallery changed after this handoff" : "Matches the current gallery state"}
                      </p>
                      {latestGalleryRelease.release_note ? (
                        <p className="mt-2 text-sm text-white/65">{latestGalleryRelease.release_note}</p>
                      ) : null}
                      <p className="mt-2 text-xs text-white/45">
                        By {latestGalleryRelease.released_by_name || latestGalleryRelease.released_by_email || "portal user"}
                      </p>
                    </div>
                    {galleryReleases.slice(1, 4).map((release) => (
                      <div key={release.id} className="rounded-lg border border-white/10 bg-black/10 p-3">
                        <p className="text-sm text-white/75">{formatReleaseTime(release.released_at)}</p>
                        <p className="mt-1 text-xs text-white/45">
                          {release.approved_images} approved | {release.hidden_images} hidden
                        </p>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="mt-3 text-sm text-white/60">
                    No releases recorded yet. The first release becomes the canonical handoff checkpoint for this gallery.
                  </p>
                )}
              </aside>
            </div>

            {selectedGallery ? (
              <div className="grid gap-4 lg:grid-cols-[220px_1fr]">
                <aside className="rounded-xl border border-white/10 bg-[var(--surface)] p-4">
                  <p className="text-xs uppercase tracking-[0.14em] text-white/45">Selected Cover</p>
                  {selectedGalleryCover ? (
                    <div className="relative mt-3 aspect-[4/5] overflow-hidden rounded-lg border border-white/10">
                      <Image
                        src={selectedGalleryCover}
                        alt={`${selectedGallery.title} cover`}
                        fill
                        unoptimized
                        sizes="220px"
                        className="object-cover"
                      />
                    </div>
                  ) : (
                    <div className="mt-3 flex aspect-[4/5] flex-col items-center justify-center rounded-lg border border-dashed border-amber-300/25 bg-amber-500/8 px-4 text-center text-amber-100">
                      <ImageIcon size={26} />
                      <p className="mt-3 text-sm font-medium">Missing cover</p>
                      <p className="mt-1 text-xs leading-relaxed text-white/55">
                        {curationSummary.approved > 0
                          ? "Pick an approved image from the grid."
                          : "Approve an image before cover selection."}
                      </p>
                    </div>
                  )}
                  <p className="mt-3 text-sm text-white/60">
                    {selectedGallery.cover_image_url
                      ? "This image anchors the gallery folder preview."
                      : "Pick a cover from the grid so guests see an intentional first frame."}
                  </p>
                </aside>

                <div className="space-y-3">
                  {loadingGalleryImages ? (
                    <p className="text-sm uppercase tracking-[0.16em] text-white/60">Loading gallery curation...</p>
                  ) : galleryImages.length === 0 ? (
                    <div className="rounded-xl border border-amber-300/25 bg-amber-500/10 p-5">
                      <p className="text-xs uppercase tracking-[0.14em] text-amber-100">First Upload Needed</p>
                      <h3 className="mt-2 text-lg font-serif text-white">Start this gallery with a small review batch</h3>
                      <p className="mt-2 text-sm leading-relaxed text-white/65">
                        Upload at least three images in the Batch Upload Queue, then approve the guest-ready frames, choose one approved cover, show the gallery, and record handoff.
                      </p>
                    </div>
                  ) : (
                    <>
                      {curationSummary.approved === 0 ? (
                        <div className="rounded-xl border border-amber-300/25 bg-amber-500/10 p-4 text-sm text-amber-50">
                          <p className="font-medium">No approved images yet.</p>
                          <p className="mt-1 text-white/65">
                            Guests will not see any photos from this gallery until you approve at least one image. Use the All or Hidden view, select the keepers, then choose Approve.
                          </p>
                        </div>
                      ) : null}
                      {!selectedGallery.is_public ? (
                        <div className="rounded-xl border border-amber-300/25 bg-amber-500/10 p-4 text-sm text-amber-50">
                          <p className="font-medium">This gallery is hidden from guests.</p>
                          <p className="mt-1 text-white/65">
                            Curation can continue while hidden, but release is blocked until you choose Show Gallery.
                          </p>
                        </div>
                      ) : null}
                      <div className="flex flex-col gap-3 rounded-xl border border-white/10 bg-[var(--surface)] p-3 xl:flex-row xl:items-center xl:justify-between">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="inline-flex items-center gap-2 text-xs uppercase tracking-[0.14em] text-white/45">
                            <Filter size={14} /> View
                          </span>
                          {[
                            { id: "all", label: "All" },
                            { id: "approved", label: "Approved" },
                            { id: "hidden", label: "Hidden" },
                            { id: "featured", label: "Featured" },
                            { id: "family", label: "Family" },
                          ].map((item) => (
                            <button
                              key={item.id}
                              type="button"
                              onClick={() => setCurationFilter(item.id as CurationFilter)}
                              className={`rounded-full border px-3 py-1.5 text-xs ${
                                curationFilter === item.id
                                  ? "border-[rgba(212,175,55,0.55)] text-[var(--color-gold)]"
                                  : "border-white/10 text-white/65"
                              }`}
                            >
                              {item.label}
                            </button>
                          ))}
                        </div>
                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            onClick={toggleAllCurationImages}
                            disabled={visibleGalleryImages.length === 0 || Boolean(curationActionId)}
                            className="inline-flex items-center gap-2 rounded-full border border-white/10 px-3 py-1.5 text-xs text-white/75 disabled:text-white/30"
                          >
                            {allVisibleGalleryImagesSelected ? <CheckSquare size={14} /> : <Square size={14} />}
                            {allVisibleGalleryImagesSelected ? "Clear Visible" : "Select Visible"}
                          </button>
                          <span className="text-xs uppercase tracking-[0.14em] text-white/45">
                            {selectedCurationImages.length} selected | {visibleGalleryImages.length} shown | {galleryImages.length} of {curationSummary.total} loaded
                          </span>
                          <button
                            type="button"
                            onClick={() => void handleBulkImageLabelUpdate({ is_approved: true }, "Selected images approved for guests.")}
                            disabled={selectedCurationImages.length === 0 || Boolean(curationActionId)}
                            className="inline-flex items-center gap-1.5 rounded-full border border-white/10 px-3 py-1.5 text-xs text-white/75 disabled:text-white/30"
                          >
                            <Eye size={13} /> Approve
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleBulkImageLabelUpdate({ is_approved: false }, "Selected images hidden from guests.")}
                            disabled={selectedCurationImages.length === 0 || Boolean(curationActionId)}
                            className="inline-flex items-center gap-1.5 rounded-full border border-white/10 px-3 py-1.5 text-xs text-white/75 disabled:text-white/30"
                          >
                            <EyeOff size={13} /> Hide
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleBulkImageLabelUpdate({ is_favorite: true }, "Selected images added to featured moments.")}
                            disabled={selectedCurationImages.length === 0 || Boolean(curationActionId)}
                            className="inline-flex items-center gap-1.5 rounded-full border border-white/10 px-3 py-1.5 text-xs text-white/75 disabled:text-white/30"
                          >
                            <Star size={13} /> Feature
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleBulkImageLabelUpdate({ is_favorite: false }, "Selected images removed from featured moments.")}
                            disabled={selectedCurationImages.length === 0 || Boolean(curationActionId)}
                            className="inline-flex items-center gap-1.5 rounded-full border border-white/10 px-3 py-1.5 text-xs text-white/75 disabled:text-white/30"
                          >
                            <X size={13} /> Unfeature
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleBulkImageLabelUpdate({ is_family: true }, "Selected images added to family section.")}
                            disabled={selectedCurationImages.length === 0 || Boolean(curationActionId)}
                            className="inline-flex items-center gap-1.5 rounded-full border border-white/10 px-3 py-1.5 text-xs text-white/75 disabled:text-white/30"
                          >
                            <Users size={13} /> Family
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleBulkImageLabelUpdate({ is_family: false }, "Selected images removed from family section.")}
                            disabled={selectedCurationImages.length === 0 || Boolean(curationActionId)}
                            className="inline-flex items-center gap-1.5 rounded-full border border-white/10 px-3 py-1.5 text-xs text-white/75 disabled:text-white/30"
                          >
                            <X size={13} /> Remove Family
                          </button>
                        </div>
                      </div>

                      {visibleGalleryImages.length === 0 ? (
                        <div className="space-y-3 rounded-lg border border-white/10 bg-[var(--surface)] px-4 py-3 text-sm text-white/60">
                          <p className="font-medium text-white/85">
                            {curationFilter === "approved"
                              ? "No approved images match this view."
                              : curationFilter === "hidden"
                                ? "No hidden images match this view."
                                : curationFilter === "featured"
                                  ? "No featured moments match this view."
                                  : curationFilter === "family"
                                    ? "No family images match this view."
                                    : "No loaded images match this review filter."}
                          </p>
                          <p>
                            {curationFilter === "approved"
                              ? "Use All or Hidden to approve guest-ready frames before release."
                              : curationFilter === "hidden"
                                ? "Hide images from All when they should stay out of the guest gallery."
                                : curationFilter === "featured"
                                  ? "Mark story moments from All or Approved when the gallery needs a stronger highlight section."
                                  : curationFilter === "family"
                                    ? "Mark family images from All or Approved when those moments should group together."
                                    : "Change filters or load more images to continue reviewing."}
                          </p>
                          {galleryImagesHasMore ? (
                            <Button
                              type="button"
                              variant="outline"
                              onClick={() => void loadMoreGalleryImages()}
                              disabled={loadingMoreGalleryImages}
                            >
                              {loadingMoreGalleryImages ? "Loading..." : `Load More (${galleryImages.length}/${curationSummary.total})`}
                            </Button>
                          ) : null}
                        </div>
                      ) : (
                        <>
                          {!allGalleryImagesLoaded ? (
                            <div className="rounded-lg border border-white/10 bg-black/10 px-4 py-3 text-sm text-white/60">
                              Showing {galleryImages.length} of {curationSummary.total} images. Drag/drop works between loaded cards; load all images for First, Earlier, Later, and Last controls.
                            </div>
                          ) : null}
                          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                            {visibleGalleryImages.map((image) => {
                          const index = galleryImages.findIndex((item) => item.id === image.id);
                          const imageSrc = resolveAssetUrl(image.cdn_url) || image.cdn_url;
                          const isCover = selectedGallery.cover_image_id
                            ? selectedGallery.cover_image_id === image.id
                            : selectedGallery.cover_image_url === image.cdn_url;
                          const busy = curationActionId?.endsWith(`-${image.id}`) || curationActionId === "bulk-labels";
                          const isSelected = selectedCurationImageIds.includes(image.id);
                          const isDragging = draggedCurationImageId === image.id;
                          const isDragTarget = dragOverCurationImageId === image.id;
                          return (
                            <article
                              key={image.id}
                              tabIndex={0}
                              onKeyDown={(event) => handleImageCardKeyDown(event, image.id)}
                              onDragOver={(event) => handleImageDragOver(event, image.id)}
                              onDrop={(event) => void handleImageDrop(event, image.id)}
                              aria-label={`${image.original_filename}. Alt plus arrow keys reorder this image.`}
                              className={`overflow-hidden rounded-xl border bg-[var(--surface)] ${
                                isDragTarget
                                  ? "border-[rgba(212,175,55,0.85)] ring-2 ring-[rgba(212,175,55,0.22)]"
                                  : isSelected
                                  ? "border-[rgba(212,175,55,0.55)]"
                                  : image.is_approved
                                    ? "border-white/10"
                                    : "border-amber-300/30"
                              } ${isDragging ? "opacity-60" : ""}`}
                            >
                            <div className="relative aspect-[4/5] bg-black/30">
                              <Image
                                src={imageSrc}
                                alt={image.original_filename}
                                fill
                                unoptimized
                                sizes="(max-width: 1280px) 50vw, 33vw"
                                className={`object-cover ${image.is_approved ? "" : "opacity-55"}`}
                              />
                              <div className="absolute left-3 top-3 rounded-full bg-black/65 px-2.5 py-1 text-xs text-white/80">
                                #{index + 1}
                              </div>
                              <button
                                type="button"
                                onClick={() => toggleCurationImageSelection(image.id)}
                                disabled={Boolean(curationActionId)}
                                className="absolute bottom-3 left-3 inline-flex items-center gap-2 rounded-full border border-white/15 bg-black/65 px-2.5 py-1.5 text-xs text-white/80 disabled:text-white/30"
                              >
                                {isSelected ? <CheckSquare size={14} /> : <Square size={14} />}
                                Select
                              </button>
                              <button
                                type="button"
                                draggable={!Boolean(curationActionId)}
                                onDragStart={(event) => void handleImageDragStart(event, image.id)}
                                onDragEnd={handleImageDragEnd}
                                disabled={Boolean(curationActionId)}
                                aria-label={`Drag ${image.original_filename} to reorder`}
                                title="Drag to reorder"
                                className="absolute bottom-3 right-3 inline-flex h-8 w-8 items-center justify-center rounded-full border border-white/15 bg-black/65 text-white/80 disabled:text-white/30"
                              >
                                <GripVertical size={15} />
                              </button>
                              {isCover ? (
                                <div className="absolute right-3 top-3 rounded-full border border-[rgba(212,175,55,0.45)] bg-black/65 px-2.5 py-1 text-xs uppercase tracking-[0.12em] text-[var(--color-gold)]">
                                  Cover
                                </div>
                              ) : null}
                            </div>

                            <div className="space-y-3 p-4">
                              <div>
                                <p className="truncate text-sm font-medium text-white/90">{image.original_filename}</p>
                                <p className="mt-1 text-xs text-white/50">
                                  {image.is_approved ? "Visible to guests" : "Hidden from guests"}
                                  {image.is_favorite ? " | Featured" : ""}
                                  {image.is_family ? " | Family" : ""}
                                </p>
                              </div>

                              <div className="grid grid-cols-2 gap-2">
                                <button
                                  type="button"
                                  onClick={() => void handleMoveImageToEdge(image.id, "first")}
                                  disabled={index === 0 || Boolean(curationActionId) || !allGalleryImagesLoaded}
                                  aria-label={`Move ${image.original_filename} to first position`}
                                  className="flex items-center justify-center gap-2 rounded-md border border-white/10 px-3 py-2 text-xs text-white/75 disabled:text-white/25"
                                >
                                  <ChevronsUp size={14} /> First
                                </button>
                                <button
                                  type="button"
                                  onClick={() => void handleMoveImage(image.id, -1)}
                                  disabled={index === 0 || Boolean(curationActionId) || !allGalleryImagesLoaded}
                                  aria-label={`Move ${image.original_filename} earlier`}
                                  className="flex items-center justify-center gap-2 rounded-md border border-white/10 px-3 py-2 text-xs text-white/75 disabled:text-white/25"
                                >
                                  <ArrowUp size={14} /> Earlier
                                </button>
                                <button
                                  type="button"
                                  onClick={() => void handleMoveImage(image.id, 1)}
                                  disabled={index === galleryImages.length - 1 || Boolean(curationActionId) || !allGalleryImagesLoaded}
                                  aria-label={`Move ${image.original_filename} later`}
                                  className="flex items-center justify-center gap-2 rounded-md border border-white/10 px-3 py-2 text-xs text-white/75 disabled:text-white/25"
                                >
                                  <ArrowDown size={14} /> Later
                                </button>
                                <button
                                  type="button"
                                  onClick={() => void handleMoveImageToEdge(image.id, "last")}
                                  disabled={index === galleryImages.length - 1 || Boolean(curationActionId) || !allGalleryImagesLoaded}
                                  aria-label={`Move ${image.original_filename} to last position`}
                                  className="flex items-center justify-center gap-2 rounded-md border border-white/10 px-3 py-2 text-xs text-white/75 disabled:text-white/25"
                                >
                                  <ChevronsDown size={14} /> Last
                                </button>
                              </div>

                              <div className="flex flex-wrap gap-2">
                                <button
                                  type="button"
                                  onClick={() => void handleToggleImageLabel(image, { is_approved: !image.is_approved }, image.is_approved ? "Image hidden from guests." : "Image approved for guests.")}
                                  disabled={busy}
                                  className="inline-flex items-center gap-1.5 rounded-full border border-white/10 px-3 py-1.5 text-xs text-white/75 disabled:text-white/30"
                                >
                                  {image.is_approved ? <EyeOff size={13} /> : <Eye size={13} />}
                                  {image.is_approved ? "Hide" : "Approve"}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => void handleToggleImageLabel(image, { is_favorite: !image.is_favorite }, image.is_favorite ? "Removed from featured moments." : "Added to featured moments.")}
                                  disabled={busy}
                                  className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs disabled:text-white/30 ${
                                    image.is_favorite
                                      ? "border-[rgba(212,175,55,0.45)] text-[var(--color-gold)]"
                                      : "border-white/10 text-white/75"
                                  }`}
                                >
                                  <Star size={13} /> Featured
                                </button>
                                <button
                                  type="button"
                                  onClick={() => void handleToggleImageLabel(image, { is_family: !image.is_family }, image.is_family ? "Removed from family section." : "Added to family section.")}
                                  disabled={busy}
                                  className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs disabled:text-white/30 ${
                                    image.is_family
                                      ? "border-sky-300/45 text-sky-100"
                                      : "border-white/10 text-white/75"
                                  }`}
                                >
                                  <Users size={13} /> Family
                                </button>
                                <button
                                  type="button"
                                  onClick={() => void handleSetGalleryCover(image)}
                                  disabled={busy || isCover || !image.is_approved}
                                  title={image.is_approved ? "Use as gallery cover" : "Approve this image before selecting it as cover"}
                                  className="inline-flex items-center gap-1.5 rounded-full border border-white/10 px-3 py-1.5 text-xs text-white/75 disabled:text-white/30"
                                >
                                  <CheckCircle2 size={13} /> Cover
                                </button>
                              </div>
                            </div>
                          </article>
                          );
                          })}
                          </div>
                          {galleryImagesHasMore ? (
                            <div className="flex justify-center">
                              <Button
                                type="button"
                                variant="outline"
                                onClick={() => void loadMoreGalleryImages()}
                                disabled={loadingMoreGalleryImages}
                              >
                                {loadingMoreGalleryImages ? "Loading..." : `Load More (${galleryImages.length}/${curationSummary.total})`}
                              </Button>
                            </div>
                          ) : null}
                        </>
                      )}
                    </>
                  )}
                </div>
              </div>
            ) : (
              <p className="rounded-lg border border-white/10 bg-[var(--surface)] px-4 py-3 text-sm text-white/60">
                Select a gallery to open the curation console.
              </p>
            )}
          </section>
        </section>
        </>}
      </div>
    </main>
  );
}

