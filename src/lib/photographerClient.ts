import type { ApiGallery, ApiGalleryRelease, ApiImage, ApiImageCurationSummary, ApiImagePage, ApiMicrosite, ApiMicrositeContent, ApiPhotographerWebsite, ApiPortfolioImage, ApiUser } from "@/lib/api";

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

  if (response.status === 401 && retry && !path.includes("/api/photographer/auth/")) {
    const refresh = await fetch("/api/photographer/auth/refresh", {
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

export async function photographerLogin(email: string, password: string): Promise<{ user: ApiUser }> {
  return internalFetch<{ user: ApiUser }>("/api/photographer/auth/login", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, password }),
  });
}

export async function photographerLogout(): Promise<{ ok: boolean }> {
  return internalFetch<{ ok: boolean }>("/api/photographer/auth/logout", { method: "POST" }, false);
}

export async function photographerRefresh(): Promise<{ ok: boolean }> {
  return internalFetch<{ ok: boolean }>("/api/photographer/auth/refresh", { method: "POST" }, false);
}

export async function photographerChangePassword(currentPassword: string, newPassword: string): Promise<string> {
  const response = await internalFetch<{ detail: string }>("/api/photographer/auth/change-password", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ current_password: currentPassword, new_password: newPassword }),
  });
  return response.detail;
}

export async function photographerGetMe(): Promise<ApiUser> {
  return internalFetch<ApiUser>("/api/photographer/auth/me");
}

export async function photographerListMyMicrosites(): Promise<ApiMicrosite[]> {
  return internalFetch<ApiMicrosite[]>("/api/photographer/backend/microsites/mine");
}

export async function photographerListGalleries(micrositeId: number): Promise<ApiGallery[]> {
  return internalFetch<ApiGallery[]>(`/api/photographer/backend/galleries?microsite_id=${micrositeId}`);
}

export async function photographerCreateGallery(payload: {
  microsite_id: number;
  title: string;
  is_public: boolean;
  cover_image_url?: string | null;
}): Promise<ApiGallery> {
  return internalFetch<ApiGallery>("/api/photographer/backend/galleries", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
}

export async function photographerUpdateGallery(
  galleryId: number,
  payload: {
    title?: string | null;
    is_public?: boolean;
    cover_image_id?: number | null;
    cover_image_url?: string | null;
  }
): Promise<ApiGallery> {
  return internalFetch<ApiGallery>(`/api/photographer/backend/galleries/${galleryId}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
}

export async function photographerListGalleryReleases(galleryId: number): Promise<ApiGalleryRelease[]> {
  return internalFetch<ApiGalleryRelease[]>(`/api/photographer/backend/galleries/${galleryId}/releases`);
}

export async function photographerReleaseGallery(
  galleryId: number,
  payload: { release_note?: string | null }
): Promise<ApiGalleryRelease> {
  return internalFetch<ApiGalleryRelease>(`/api/photographer/backend/galleries/${galleryId}/release`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
}

export async function photographerListImages(galleryId: number, approvedOnly = false): Promise<ApiImage[]> {
  return internalFetch<ApiImage[]>(
    `/api/photographer/backend/images?gallery_id=${galleryId}&approved_only=${approvedOnly}`
  );
}

export async function photographerListImagesPaged(
  galleryId: number,
  page = 1,
  pageSize = 50,
  approvedOnly = false
): Promise<ApiImagePage> {
  return internalFetch<ApiImagePage>(
    `/api/photographer/backend/images/paged?gallery_id=${galleryId}&approved_only=${approvedOnly}&page=${page}&page_size=${pageSize}`
  );
}

export async function photographerGetImageCurationSummary(galleryId: number): Promise<ApiImageCurationSummary> {
  return internalFetch<ApiImageCurationSummary>(`/api/photographer/backend/images/curation-summary?gallery_id=${galleryId}`);
}

export async function photographerUploadImage(payload: { gallery_id: number; file: File }): Promise<ApiImage> {
  const formData = new FormData();
  formData.append("gallery_id", String(payload.gallery_id));
  formData.append("file", payload.file);
  return internalFetch<ApiImage>("/api/photographer/backend/images/upload", {
    method: "POST",
    body: formData,
  });
}

export async function photographerUpdateImageLabels(
  imageId: number,
  payload: { is_favorite?: boolean; is_family?: boolean; is_approved?: boolean }
): Promise<ApiImage> {
  return internalFetch<ApiImage>(`/api/photographer/backend/images/${imageId}/labels`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
}

export async function photographerBulkUpdateImageLabels(
  galleryId: number,
  imageIds: number[],
  payload: { is_favorite?: boolean; is_family?: boolean; is_approved?: boolean }
): Promise<ApiImage[]> {
  return internalFetch<ApiImage[]>("/api/photographer/backend/images/bulk-labels", {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ gallery_id: galleryId, image_ids: imageIds, ...payload }),
  });
}

export async function photographerReorderGalleryImages(
  galleryId: number,
  imageIds: number[]
): Promise<ApiImage[]> {
  return internalFetch<ApiImage[]>("/api/photographer/backend/images/reorder", {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ gallery_id: galleryId, image_ids: imageIds }),
  });
}

export async function photographerMoveGalleryImage(
  galleryId: number,
  imageId: number,
  targetImageId: number,
  position: "before" | "after" = "before"
): Promise<ApiImage> {
  return internalFetch<ApiImage>("/api/photographer/backend/images/move", {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      gallery_id: galleryId,
      image_id: imageId,
      target_image_id: targetImageId,
      position,
    }),
  });
}

export async function photographerGetMicrositeContent(slug: string): Promise<ApiMicrositeContent | null> {
  try {
    return await internalFetch<ApiMicrositeContent>(`/api/photographer/backend/microsites/${slug}/content`);
  } catch {
    return null;
  }
}

export async function photographerGetMyWebsite(): Promise<ApiPhotographerWebsite> {
  return internalFetch<ApiPhotographerWebsite>("/api/photographer/backend/photographer/website");
}

export async function photographerUpdateMyWebsite(payload: {
  custom_domain?: string | null;
  tagline?: string | null;
  bio?: string | null;
  hero_image_url?: string | null;
  hero_video_url?: string | null;
  instagram_url?: string | null;
  website_url?: string | null;
  is_published?: boolean | null;
}): Promise<ApiPhotographerWebsite> {
  return internalFetch<ApiPhotographerWebsite>("/api/photographer/backend/photographer/website", {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
}

export async function photographerUploadPortfolioImage(
  file: File,
  caption?: string,
  display_order?: number,
): Promise<ApiPortfolioImage> {
  const formData = new FormData();
  formData.append("file", file);
  if (caption) formData.append("caption", caption);
  if (display_order !== undefined) formData.append("display_order", String(display_order));
  return internalFetch<ApiPortfolioImage>("/api/photographer/backend/photographer/website/portfolio/upload", {
    method: "POST",
    body: formData,
  });
}

export async function photographerDeletePortfolioImage(imageId: number): Promise<void> {
  const response = await fetch(`/api/photographer/backend/photographer/website/portfolio/${imageId}`, {
    method: "DELETE",
    credentials: "include",
  });
  if (!response.ok && response.status !== 204) {
    throw new Error(`HTTP ${response.status}`);
  }
}

export async function photographerUpdateMicrositeContent(
  slug: string,
  payload: {
    bride_name?: string | null;
    groom_name?: string | null;
    bride_image_url?: string | null;
    groom_image_url?: string | null;
  }
): Promise<ApiMicrositeContent> {
  return internalFetch<ApiMicrositeContent>(`/api/photographer/backend/microsites/${slug}/content`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
}
