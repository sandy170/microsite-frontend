import type { ApiAnnouncement, ApiCouple, ApiGallery, ApiGalleryDeliveryTimeline, ApiGalleryRelease, ApiImage, ApiMicrosite, ApiMicrositeContent, ApiMicrositeRecovery, ApiOperationalHealth, ApiPhotographer, ApiRsvp, ApiUser, ApiWish } from "@/lib/api";
import type { ApiGalleryInteractionState } from "@/lib/api";

async function parseError(response: Response): Promise<string> {
  try {
    const body = (await response.json()) as { detail?: unknown };
    if (typeof body.detail === "string") {
      return body.detail;
    }
    if (Array.isArray(body.detail)) {
      return body.detail
        .map((item) => {
          if (!item || typeof item !== "object") return String(item);
          const record = item as { loc?: unknown; msg?: unknown };
          const location = Array.isArray(record.loc) ? record.loc.join(".") : "request";
          return `${location}: ${String(record.msg ?? "Invalid value")}`;
        })
        .join("; ");
    }
    if (body.detail && typeof body.detail === "object") {
      return JSON.stringify(body.detail);
    }
    return `HTTP ${response.status}`;
  } catch {
    return `HTTP ${response.status}`;
  }
}

async function internalFetch<T>(path: string, init?: RequestInit, retry = true): Promise<T> {
  let response = await fetch(path, {
    ...init,
    credentials: "include",
  });

  if (response.status === 401 && retry && !path.includes("/api/admin/auth/")) {
    const refresh = await fetch("/api/admin/auth/refresh", {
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
  return (await response.json()) as T;
}

export async function adminLogin(email: string, password: string): Promise<{ user: ApiUser }> {
  return internalFetch<{ user: ApiUser }>("/api/admin/auth/login", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, password }),
  });
}

export async function adminLogout(): Promise<{ ok: boolean }> {
  return internalFetch<{ ok: boolean }>("/api/admin/auth/logout", { method: "POST" }, false);
}

export async function adminRefresh(): Promise<{ ok: boolean }> {
  return internalFetch<{ ok: boolean }>("/api/admin/auth/refresh", { method: "POST" }, false);
}

export async function adminChangePassword(currentPassword: string, newPassword: string): Promise<string> {
  const response = await internalFetch<{ detail: string }>("/api/admin/auth/change-password", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ current_password: currentPassword, new_password: newPassword }),
  });
  return response.detail;
}

export async function adminGetMe(): Promise<ApiUser> {
  return internalFetch<ApiUser>("/api/admin/auth/me");
}

export async function adminListPortalUsers(filters?: {
  role?: "admin" | "photographer" | "couple";
  photographer_id?: number;
  couple_id?: number;
}): Promise<ApiUser[]> {
  const search = new URLSearchParams();
  if (filters?.role) {
    search.set("role", filters.role);
  }
  if (typeof filters?.photographer_id === "number") {
    search.set("photographer_id", String(filters.photographer_id));
  }
  if (typeof filters?.couple_id === "number") {
    search.set("couple_id", String(filters.couple_id));
  }
  const query = search.toString();
  return internalFetch<ApiUser[]>(`/api/admin/backend/auth/users${query ? `?${query}` : ""}`);
}

export async function adminGetMicrositeContent(slug: string): Promise<ApiMicrositeContent | null> {
  try {
    return await internalFetch<ApiMicrositeContent>(`/api/admin/microsites/${slug}/content`);
  } catch {
    return null;
  }
}

export async function adminGetOperationalHealth(): Promise<ApiOperationalHealth> {
  return internalFetch<ApiOperationalHealth>("/api/admin/backend/ops/health");
}

export async function adminGetMicrositeRecovery(slug: string): Promise<ApiMicrositeRecovery> {
  return internalFetch<ApiMicrositeRecovery>(`/api/admin/backend/ops/microsites/${slug}/recovery`);
}

export async function adminGetGalleryDeliveryTimeline(galleryId: number): Promise<ApiGalleryDeliveryTimeline> {
  return internalFetch<ApiGalleryDeliveryTimeline>(`/api/admin/backend/ops/gallery-delivery/${galleryId}`);
}

export async function adminListPhotographers(): Promise<ApiPhotographer[]> {
  return internalFetch<ApiPhotographer[]>("/api/admin/backend/photographers");
}

export async function adminCreatePhotographer(payload: {
  name: string;
  slug: string;
  email: string;
  is_active?: boolean;
}): Promise<ApiPhotographer> {
  return internalFetch<ApiPhotographer>("/api/admin/backend/photographers", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      name: payload.name,
      slug: payload.slug,
      email: payload.email,
      is_active: payload.is_active ?? true,
    }),
  });
}

export async function adminListCouples(): Promise<ApiCouple[]> {
  return internalFetch<ApiCouple[]>("/api/admin/backend/microsites/couples/list");
}

export async function adminCreateCouple(payload: {
  bride_name: string;
  groom_name: string;
}): Promise<ApiCouple> {
  return internalFetch<ApiCouple>("/api/admin/backend/microsites/couples", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      bride_name: payload.bride_name,
      groom_name: payload.groom_name,
    }),
  });
}

export async function adminCreateMicrosite(payload: {
  slug: string;
  photographer_id: number;
  couple_id: number;
  is_public?: boolean;
}): Promise<ApiMicrosite> {
  return internalFetch<ApiMicrosite>("/api/admin/backend/microsites", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      slug: payload.slug,
      photographer_id: payload.photographer_id,
      couple_id: payload.couple_id,
      is_public: payload.is_public ?? true,
    }),
  });
}

export async function adminListRsvps(micrositeId: number): Promise<ApiRsvp[]> {
  return internalFetch<ApiRsvp[]>(`/api/admin/backend/rsvp?microsite_id=${micrositeId}`);
}

export async function adminListWishes(micrositeId: number, approvedOnly = false): Promise<ApiWish[]> {
  return internalFetch<ApiWish[]>(
    `/api/admin/backend/wishes?microsite_id=${micrositeId}&approved_only=${approvedOnly}`
  );
}

export async function adminApproveWish(wishId: number): Promise<ApiWish> {
  return internalFetch<ApiWish>(`/api/admin/backend/wishes/${wishId}/approve`, {
    method: "PATCH",
  });
}

export async function adminListGalleries(micrositeId: number): Promise<ApiGallery[]> {
  return internalFetch<ApiGallery[]>(`/api/admin/backend/galleries?microsite_id=${micrositeId}`);
}

export async function adminListGalleryReleases(galleryId: number): Promise<ApiGalleryRelease[]> {
  return internalFetch<ApiGalleryRelease[]>(`/api/admin/backend/galleries/${galleryId}/releases`);
}

export async function adminListImages(
  galleryId: number,
  approvedOnly = false
): Promise<ApiImage[]> {
  return internalFetch<ApiImage[]>(
    `/api/admin/backend/images?gallery_id=${galleryId}&approved_only=${approvedOnly}`
  );
}

export async function adminCreateGallery(payload: {
  microsite_id: number;
  title: string;
  is_public: boolean;
  cover_image_url?: string | null;
}): Promise<ApiGallery> {
  return internalFetch<ApiGallery>("/api/admin/backend/galleries", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
}

export async function adminUploadImage(payload: {
  gallery_id: number;
  file: File;
}): Promise<ApiImage> {
  const formData = new FormData();
  formData.append("gallery_id", String(payload.gallery_id));
  formData.append("file", payload.file);
  return internalFetch<ApiImage>("/api/admin/backend/images/upload", {
    method: "POST",
    body: formData,
  });
}

export async function adminPostAnnouncement(payload: {
  microsite_id: number;
  title: string;
  body: string;
  publish_date?: string | null;
}): Promise<ApiAnnouncement> {
  return internalFetch<ApiAnnouncement>("/api/admin/backend/announcements", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
}

export async function adminUpdateMicrositeVisibility(
  slug: string,
  isPublic: boolean
): Promise<void> {
  await internalFetch(`/api/admin/backend/microsites/${slug}/visibility`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ is_public: isPublic }),
  });
}

export async function adminUpdateMicrositeContent(
  slug: string,
  payload: {
    rsvp_email_notifications_enabled?: boolean;
    guest_rsvp_confirmation_enabled?: boolean;
    wish_email_notifications_enabled?: boolean;
    guest_photo_upload_notifications_enabled?: boolean;
    gallery_published_notifications_enabled?: boolean;
    download_activity_notifications_enabled?: boolean;
    event_reminder_enabled?: boolean;
    event_reminder_summary_enabled?: boolean;
  }
): Promise<ApiMicrositeContent> {
  return internalFetch<ApiMicrositeContent>(`/api/admin/backend/microsites/${slug}/content`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
}

export async function adminGetInteractionState(
  micrositeId: number,
  clientId = "admin"
): Promise<ApiGalleryInteractionState> {
  return internalFetch<ApiGalleryInteractionState>(
    `/api/admin/backend/interactions/state?microsite_id=${micrositeId}&client_id=${encodeURIComponent(clientId)}`
  );
}

export async function adminSetDownloadPolicy(
  micrositeId: number,
  downloadPolicy: "guests" | "none" | "couple_only"
): Promise<void> {
  await internalFetch("/api/admin/backend/interactions/download-policy", {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ microsite_id: micrositeId, download_policy: downloadPolicy }),
  });
}

export async function adminCreatePortalUser(payload: {
  email: string;
  full_name: string;
  password: string;
  role: "photographer" | "couple";
  photographer_id?: number;
  couple_id?: number;
}): Promise<ApiUser> {
  return internalFetch<ApiUser>("/api/admin/backend/auth/users", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      email: payload.email,
      full_name: payload.full_name,
      password: payload.password,
      role: payload.role,
      is_active: true,
      photographer_id: payload.photographer_id ?? null,
      couple_id: payload.couple_id ?? null,
    }),
  });
}

export async function adminInvitePortalUser(payload: {
  email: string;
  full_name: string;
  role: "photographer" | "couple";
  photographer_id?: number;
  couple_id?: number;
}): Promise<ApiUser> {
  return internalFetch<ApiUser>("/api/admin/backend/auth/users/invite", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      email: payload.email,
      full_name: payload.full_name,
      role: payload.role,
      is_active: true,
      photographer_id: payload.photographer_id ?? null,
      couple_id: payload.couple_id ?? null,
    }),
  });
}

export async function adminResendPortalInvite(userId: number): Promise<string> {
  const response = await internalFetch<{ detail: string }>(
    `/api/admin/backend/auth/users/${userId}/invite/resend`,
    { method: "POST" }
  );
  return response.detail;
}
