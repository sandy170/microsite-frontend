import type { ApiAnnouncement, ApiGallery, ApiImage, ApiMicrositeContent, ApiRsvp, ApiUser, ApiWish } from "@/lib/api";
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

export async function adminGetMe(): Promise<ApiUser> {
  return internalFetch<ApiUser>("/api/admin/auth/me");
}

export async function adminGetMicrositeContent(slug: string): Promise<ApiMicrositeContent | null> {
  try {
    return await internalFetch<ApiMicrositeContent>(`/api/admin/microsites/${slug}/content`);
  } catch {
    return null;
  }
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
