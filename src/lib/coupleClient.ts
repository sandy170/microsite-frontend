import type { ApiAnnouncement, ApiEvent, ApiGallery, ApiGalleryRelease, ApiImage, ApiMicrosite, ApiMicrositeContent, ApiRsvp, ApiUser, ApiWish } from "@/lib/api";
import type { ApiGalleryInteractionState } from "@/lib/api";

async function parseError(response: Response): Promise<string> {
  try {
    const body = (await response.json()) as { detail?: string };
    return body.detail || `HTTP ${response.status}`;
  } catch {
    return `HTTP ${response.status}`;
  }
}

async function internalFetch<T>(path: string, init?: RequestInit, retry = true): Promise<T> {
  let response = await fetch(path, {
    ...init,
    credentials: "include",
  });

  if (response.status === 401 && retry && !path.includes("/api/couple/auth/")) {
    const refresh = await fetch("/api/couple/auth/refresh", {
      method: "POST",
      credentials: "include",
    });
    if (refresh.ok) {
      response = await fetch(path, {
        ...init,
        credentials: "include",
      });
    }
  }

  if (!response.ok) {
    throw new Error(await parseError(response));
  }
  if (response.status === 204) {
    return undefined as T;
  }
  return (await response.json()) as T;
}

export async function coupleLogin(email: string, password: string): Promise<{ user: ApiUser }> {
  return internalFetch<{ user: ApiUser }>("/api/couple/auth/login", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, password }),
  });
}

export async function coupleLogout(): Promise<{ ok: boolean }> {
  return internalFetch<{ ok: boolean }>("/api/couple/auth/logout", { method: "POST" }, false);
}

export async function coupleRefresh(): Promise<{ ok: boolean }> {
  return internalFetch<{ ok: boolean }>("/api/couple/auth/refresh", { method: "POST" }, false);
}

export async function coupleChangePassword(currentPassword: string, newPassword: string): Promise<string> {
  const response = await internalFetch<{ detail: string }>("/api/couple/auth/change-password", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ current_password: currentPassword, new_password: newPassword }),
  });
  return response.detail;
}

export async function coupleGetMe(): Promise<ApiUser> {
  return internalFetch<ApiUser>("/api/couple/auth/me");
}

export async function coupleListMyMicrosites(): Promise<ApiMicrosite[]> {
  return internalFetch<ApiMicrosite[]>("/api/couple/backend/microsites/mine");
}

export async function coupleGetMicrositeContent(slug: string): Promise<ApiMicrositeContent | null> {
  try {
    return await internalFetch<ApiMicrositeContent>(`/api/couple/microsites/${slug}/content`);
  } catch {
    return null;
  }
}

export async function coupleListRsvps(micrositeId: number): Promise<ApiRsvp[]> {
  return internalFetch<ApiRsvp[]>(`/api/couple/backend/rsvp?microsite_id=${micrositeId}`);
}

export async function coupleListWishes(micrositeId: number, approvedOnly = false): Promise<ApiWish[]> {
  return internalFetch<ApiWish[]>(
    `/api/couple/backend/wishes?microsite_id=${micrositeId}&approved_only=${approvedOnly}`
  );
}

export async function coupleApproveWish(wishId: number): Promise<ApiWish> {
  return internalFetch<ApiWish>(`/api/couple/backend/wishes/${wishId}/approve`, { method: "PATCH" });
}

export async function coupleDeleteWish(wishId: number): Promise<void> {
  await internalFetch(`/api/couple/backend/wishes/${wishId}`, { method: "DELETE" });
}

export async function couplePostAnnouncement(payload: {
  microsite_id: number;
  title: string;
  body: string;
  publish_date?: string | null;
}): Promise<ApiAnnouncement> {
  return internalFetch<ApiAnnouncement>("/api/couple/backend/announcements", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
}

export async function coupleCreateEvent(payload: {
  microsite_id: number;
  title: string;
  event_type: "haldi" | "mehendi" | "sangeet" | "wedding" | "reception" | "other";
  body: string;
  starts_at?: string | null;
  venue?: string | null;
  address?: string | null;
  dress_code?: string | null;
  map_url?: string | null;
  cover_image_url?: string | null;
}): Promise<ApiEvent> {
  return internalFetch<ApiEvent>("/api/couple/backend/events", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
}

export async function coupleUpdateEvent(
  eventId: number,
  payload: {
    title?: string | null;
    event_type?: "haldi" | "mehendi" | "sangeet" | "wedding" | "reception" | "other" | null;
    body?: string | null;
    starts_at?: string | null;
    venue?: string | null;
    address?: string | null;
    dress_code?: string | null;
    map_url?: string | null;
    cover_image_url?: string | null;
  }
): Promise<ApiEvent> {
  return internalFetch<ApiEvent>(`/api/couple/backend/events/${eventId}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
}

export async function coupleDeleteEvent(eventId: number): Promise<void> {
  await internalFetch(`/api/couple/backend/events/${eventId}`, {
    method: "DELETE",
  });
}

export async function coupleSendEventReminder(eventId: number): Promise<{ status: string; sent_count: number }> {
  return internalFetch<{ status: string; sent_count: number }>(`/api/couple/backend/events/${eventId}/send-reminder`, {
    method: "POST",
  });
}

export async function coupleScheduleEventReminder(
  eventId: number,
  scheduledFor?: string | null
): Promise<{ status: string; sent_count: number }> {
  return internalFetch<{ status: string; sent_count: number }>(`/api/couple/backend/events/${eventId}/schedule-reminder`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ scheduled_for: scheduledFor || null }),
  });
}

export async function coupleUpdateMicrositeVisibility(slug: string, isPublic: boolean): Promise<void> {
  await internalFetch(`/api/couple/backend/microsites/${slug}/visibility`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ is_public: isPublic }),
  });
}

export async function coupleUpdateMicrositeContent(
  slug: string,
  payload: {
    story?: string | null;
    wedding_date?: string | null;
    location?: string | null;
    custom_domain?: string | null;
    hero_title?: string | null;
    hero_subtitle?: string | null;
    hero_image_url?: string | null;
    hero_video_url?: string | null;
    background_song_title?: string | null;
    background_song_url?: string | null;
    show_family_section?: boolean;
    show_featured_moments_section?: boolean;
    show_gallery_section?: boolean;
    show_live_photos_section?: boolean;
    show_guest_upload_section?: boolean;
    bride_name?: string | null;
    groom_name?: string | null;
    bride_image_url?: string | null;
    groom_image_url?: string | null;
    bride_image_focus_x?: number | null;
    bride_image_focus_y?: number | null;
    bride_image_zoom?: number | null;
    groom_image_focus_x?: number | null;
    groom_image_focus_y?: number | null;
    groom_image_zoom?: number | null;
    rsvp_email_notifications_enabled?: boolean;
    guest_rsvp_confirmation_enabled?: boolean;
    rsvp_confirmation_subject?: string | null;
    rsvp_confirmation_body?: string | null;
    event_reminder_enabled?: boolean;
    event_reminder_subject?: string | null;
    event_reminder_body?: string | null;
  }
): Promise<ApiMicrositeContent> {
  return internalFetch<ApiMicrositeContent>(`/api/couple/backend/microsites/${slug}/content`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
}

export async function coupleGetInteractionState(
  micrositeId: number,
  clientId = "couple"
): Promise<ApiGalleryInteractionState> {
  return internalFetch<ApiGalleryInteractionState>(
    `/api/couple/backend/interactions/state?microsite_id=${micrositeId}&client_id=${encodeURIComponent(clientId)}`
  );
}

export async function coupleSetDownloadPolicy(
  micrositeId: number,
  downloadPolicy: "guests" | "none" | "couple_only"
): Promise<void> {
  await internalFetch("/api/couple/backend/interactions/download-policy", {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ microsite_id: micrositeId, download_policy: downloadPolicy }),
  });
}

export async function coupleListGalleries(micrositeId: number): Promise<ApiGallery[]> {
  return internalFetch<ApiGallery[]>(`/api/couple/backend/galleries?microsite_id=${micrositeId}`);
}

export async function coupleListGalleryReleases(galleryId: number): Promise<ApiGalleryRelease[]> {
  return internalFetch<ApiGalleryRelease[]>(`/api/couple/backend/galleries/${galleryId}/releases`);
}

export async function coupleListImages(galleryId: number, approvedOnly = false): Promise<ApiImage[]> {
  return internalFetch<ApiImage[]>(
    `/api/couple/backend/images?gallery_id=${galleryId}&approved_only=${approvedOnly}`
  );
}

export async function coupleCreateGallery(payload: {
  microsite_id: number;
  title: string;
  is_public: boolean;
  cover_image_url?: string | null;
}): Promise<ApiGallery> {
  return internalFetch<ApiGallery>("/api/couple/backend/galleries", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
}

export async function coupleUploadImage(payload: { gallery_id: number; file: File }): Promise<ApiImage> {
  const formData = new FormData();
  formData.append("gallery_id", String(payload.gallery_id));
  formData.append("file", payload.file);
  return internalFetch<ApiImage>("/api/couple/backend/images/upload", {
    method: "POST",
    body: formData,
  });
}

export async function coupleUploadAsset(
  file: File,
  options?: { micrositeId?: number; galleryId?: number }
): Promise<{ url: string; width?: number; height?: number; size_bytes?: number }> {
  const formData = new FormData();
  formData.append("file", file);
  if (options?.micrositeId) {
    formData.append("microsite_id", String(options.micrositeId));
  }
  if (options?.galleryId) {
    formData.append("gallery_id", String(options.galleryId));
  }
  return internalFetch<{ url: string; width?: number; height?: number; size_bytes?: number }>(
    "/api/couple/backend/images/upload-asset",
    {
      method: "POST",
      body: formData,
    }
  );
}

export async function coupleUpdateImageLabels(
  imageId: number,
  payload: { is_favorite?: boolean; is_family?: boolean; is_approved?: boolean }
): Promise<ApiImage> {
  return internalFetch<ApiImage>(`/api/couple/backend/images/${imageId}/labels`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
}

export async function coupleDeleteImage(imageId: number): Promise<void> {
  await internalFetch(`/api/couple/backend/images/${imageId}`, {
    method: "DELETE",
  });
}

export async function coupleDownloadImagesZip(payload: {
  image_ids: number[];
}): Promise<{ blob: Blob; filename: string }> {
  let response = await fetch("/api/couple/backend/images/download-zip", {
    method: "POST",
    credentials: "include",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });

  if (response.status === 401) {
    const refresh = await fetch("/api/couple/auth/refresh", {
      method: "POST",
      credentials: "include",
    });
    if (refresh.ok) {
      response = await fetch("/api/couple/backend/images/download-zip", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
    }
  }

  if (!response.ok) {
    throw new Error(await parseError(response));
  }

  const disposition = response.headers.get("content-disposition") || "";
  const match = disposition.match(/filename="?([^"]+)"?/i);
  return {
    blob: await response.blob(),
    filename: match?.[1] || "gallery.zip",
  };
}
