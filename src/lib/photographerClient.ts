import type { ApiGallery, ApiImage, ApiMicrosite, ApiMicrositeContent, ApiUser } from "@/lib/api";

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

export async function photographerUploadImage(payload: { gallery_id: number; file: File }): Promise<ApiImage> {
  const formData = new FormData();
  formData.append("gallery_id", String(payload.gallery_id));
  formData.append("file", payload.file);
  return internalFetch<ApiImage>("/api/photographer/backend/images/upload", {
    method: "POST",
    body: formData,
  });
}

export async function photographerGetMicrositeContent(slug: string): Promise<ApiMicrositeContent | null> {
  try {
    return await internalFetch<ApiMicrositeContent>(`/api/photographer/backend/microsites/${slug}/content`);
  } catch {
    return null;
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
