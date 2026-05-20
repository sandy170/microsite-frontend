export type ApiUserRole = "admin" | "photographer" | "couple";

export type ApiPhotographer = {
  id: number;
  name: string;
  slug: string;
  email: string;
  custom_domain: string | null;
  is_active: boolean;
};

export type ApiUser = {
  id: number;
  email: string;
  full_name: string;
  role: ApiUserRole;
  is_active: boolean;
  photographer_id: number | null;
  couple_id?: number | null;
};

export type ApiAuthLoginResponse = {
  access_token: string;
  token_type: string;
  expires_in: number;
  user: ApiUser;
};

export type ApiMicrosite = {
  id: number;
  slug: string;
  photographer_id: number | null;
  couple_id: number;
  custom_domain: string | null;
  wedding_date: string | null;
  location: string | null;
  hero_title: string | null;
  hero_subtitle: string | null;
  hero_image_url: string | null;
  hero_video_url: string | null;
  background_song_title: string | null;
  background_song_url: string | null;
  show_family_section: boolean;
  show_featured_moments_section: boolean;
  show_gallery_section: boolean;
  show_live_photos_section: boolean;
  show_guest_upload_section: boolean;
  rsvp_email_notifications_enabled: boolean;
  guest_rsvp_confirmation_enabled: boolean;
  wish_email_notifications_enabled: boolean;
  guest_photo_upload_notifications_enabled: boolean;
  gallery_published_notifications_enabled: boolean;
  download_activity_notifications_enabled: boolean;
  rsvp_confirmation_subject: string;
  rsvp_confirmation_body: string;
  event_reminder_enabled: boolean;
  event_reminder_summary_enabled: boolean;
  event_reminder_subject: string;
  event_reminder_body: string;
  is_public: boolean;
};

export type ApiCouple = {
  id: number;
  bride_name: string;
  groom_name: string;
  bride_image_url: string | null;
  groom_image_url: string | null;
  bride_image_focus_x: number;
  bride_image_focus_y: number;
  bride_image_zoom: number;
  groom_image_focus_x: number;
  groom_image_focus_y: number;
  groom_image_zoom: number;
  story: string | null;
};

export type ApiListPreview<T> = {
  items: T[];
  total: number;
  returned: number;
  has_more: boolean;
  is_partial: boolean;
};

export type ApiGallery = {
  id: number;
  microsite_id: number;
  title: string;
  is_public: boolean;
  cover_image_id: number | null;
  cover_image_url: string | null;
};

export type ApiGalleryRelease = {
  id: number;
  gallery_id: number;
  released_by_user_id: number | null;
  released_by_name: string | null;
  released_by_email: string | null;
  release_note: string | null;
  total_images: number;
  approved_images: number;
  hidden_images: number;
  featured_images: number;
  family_images: number;
  cover_image_id: number | null;
  cover_image_url: string | null;
  gallery_is_public: boolean;
  microsite_is_public: boolean;
  state_signature: string;
  released_at: string;
};

export type ApiOperationalHealthSignal = {
  label: string;
  state: "ok" | "warning";
  detail: string;
  group?: string | null;
  action?: string | null;
  runbook_key?: string | null;
};

export type ApiOperationalHealth = {
  status: "ok" | "review";
  warning_count: number;
  metrics: Record<string, number>;
  signals: ApiOperationalHealthSignal[];
};

export type ApiOperationalSetupGroup = {
  key: string;
  label: string;
  state: "ok" | "warning";
  summary: string;
  signals: ApiOperationalHealthSignal[];
};

export type ApiPortalAccessDiagnostic = {
  role: "photographer" | "couple";
  expected_scope_id: number | null;
  user_id: number | null;
  email: string | null;
  full_name: string | null;
  is_active: boolean | null;
  link_state: "linked" | "missing" | "inactive" | "mismatch";
  token_state: "active_invite" | "active_reset" | "expired_or_used" | "none";
  latest_token_purpose: string | null;
  latest_token_created_at: string | null;
  latest_token_expires_at: string | null;
  latest_token_used_at: string | null;
  active_invite_token_count: number;
  active_reset_token_count: number;
  email_delivery_observable: boolean;
  email_delivery_detail: string;
  latest_delivery_status: string | null;
  latest_delivery_purpose: string | null;
  latest_delivery_subject: string | null;
  latest_delivery_attempted_at: string | null;
  latest_delivery_accepted_at: string | null;
  latest_delivery_failed_at: string | null;
  latest_delivery_error: string | null;
  latest_delivery_provider_status_code: number | null;
  latest_delivery_provider_message_id: string | null;
  latest_delivery_event: string | null;
  latest_delivery_event_reason: string | null;
  latest_delivery_delivered_at: string | null;
  latest_delivery_bounced_at: string | null;
  latest_delivery_opened_at: string | null;
  latest_delivery_clicked_at: string | null;
  latest_delivery_deferred_at: string | null;
  latest_delivery_dropped_at: string | null;
  latest_delivery_spam_reported_at: string | null;
  guidance: string;
};

export type ApiSupportRunbookEntry = {
  key: string;
  title: string;
  trigger: string;
  first_response: string;
  escalation: string;
  owner: string;
};

export type ApiPolicyDecision = {
  key: string;
  decision: string;
  rationale: string;
  revisit_when: string;
};

export type ApiMicrositeRecovery = {
  microsite_id: number;
  microsite_slug: string;
  status: "ok" | "review";
  warning_count: number;
  groups: ApiOperationalSetupGroup[];
  portal_diagnostics: ApiPortalAccessDiagnostic[];
  runbooks: ApiSupportRunbookEntry[];
  policy_decision: ApiPolicyDecision;
};

export type ApiGalleryDeliveryDrift = {
  total_images_delta: number;
  approved_images_delta: number;
  hidden_images_delta: number;
  featured_images_delta: number;
  family_images_delta: number;
  cover_changed: boolean;
  gallery_visibility_changed: boolean;
  microsite_visibility_changed: boolean;
};

export type ApiGalleryDeliveryTimelineEvent = {
  id: number | null;
  event_type: string;
  label: string;
  detail: string;
  occurred_at: string | null;
  actor_name: string | null;
  actor_email: string | null;
  release_id: number | null;
  image_id: number | null;
  details: Record<string, unknown> | null;
};

export type ApiGalleryDeliveryTimeline = {
  gallery_id: number;
  gallery_title: string;
  microsite_id: number;
  microsite_slug: string;
  gallery_is_public: boolean;
  microsite_is_public: boolean;
  current_state_signature: string;
  latest_release_state_signature: string | null;
  needs_release: boolean;
  current_summary: ApiImageCurationSummary;
  drift: ApiGalleryDeliveryDrift | null;
  latest_release: ApiGalleryRelease | null;
  timeline: ApiGalleryDeliveryTimelineEvent[];
};

export type ApiImage = {
  id: number;
  gallery_id: number;
  original_filename: string;
  cdn_url: string;
  width: number | null;
  height: number | null;
  size_bytes: number | null;
  is_approved: boolean;
  is_favorite: boolean;
  is_family: boolean;
  display_order: number;
};

export type ApiImagePage = {
  page: number;
  page_size: number;
  total: number;
  has_more: boolean;
  items: ApiImage[];
};

export type ApiImageCurationSummary = {
  gallery_id: number;
  total_images: number;
  approved_images: number;
  hidden_images: number;
  featured_images: number;
  family_images: number;
};

export type ApiWish = {
  id: number;
  microsite_id: number;
  author_name: string;
  content: string;
  is_approved: boolean;
  created_at?: string;
  updated_at?: string;
};

export type ApiAnnouncement = {
  id: number;
  microsite_id: number;
  title: string;
  body: string;
  publish_date: string | null;
};

export type ApiEvent = {
  id: number;
  microsite_id: number;
  title: string;
  event_type: "haldi" | "mehendi" | "sangeet" | "wedding" | "reception" | "other";
  body: string;
  starts_at: string | null;
  venue: string | null;
  address: string | null;
  dress_code: string | null;
  map_url: string | null;
  cover_image_url: string | null;
  reminder_sent_at: string | null;
  reminder_status: string | null;
  reminder_scheduled_for: string | null;
  reminder_last_error: string | null;
  reminder_pending_count: number;
  reminder_failed_count: number;
};

export type ApiGuest = {
  id: number;
  microsite_id: number;
  full_name: string;
  email: string | null;
};

export type ApiRsvp = {
  id: number;
  microsite_id: number;
  full_name: string;
  phone: string | null;
  email: string | null;
  attending: boolean;
  message: string | null;
  events: Array<{
    id: number;
    event_id: number;
    event_title: string | null;
    adults: number;
    kids: number;
  }>;
};

export type ApiMicrositeContent = {
  microsite: ApiMicrosite;
  couple: ApiCouple;
  couple_display_name: string;
  galleries: ApiGallery[];
  events: ApiEvent[];
  announcements: ApiAnnouncement[];
  wishes_preview: ApiListPreview<ApiWish>;
  announcements_preview: ApiListPreview<ApiAnnouncement>;
};

export type ApiGalleryInteractionState = {
  download_policy: string;
  reactions_by_image: Record<number, Record<string, number>>;
  my_reactions: Record<number, string>;
  favorite_count_by_image: Record<number, number>;
  my_favorites: number[];
};

export type ApiDomainResolve = {
  host: string;
  target_type: "microsite" | "photographer";
  slug: string;
  custom_domain: string;
};

export class ApiError extends Error {
  status: number;

  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://127.0.0.1:8000";

async function apiFetch<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`${API_URL}${path}`, {
    ...init,
    headers: {
      ...(init?.body instanceof FormData ? {} : { "Content-Type": "application/json" }),
      ...(init?.headers || {}),
    },
    cache: init?.cache || "no-store",
  });

  if (!response.ok) {
    let detail = "";
    try {
      const data = (await response.json()) as { detail?: string };
      detail = data.detail ? `: ${data.detail}` : "";
    } catch {
      detail = "";
    }
    throw new ApiError(response.status, `API request failed (${response.status}) for ${path}${detail}`);
  }

  return (await response.json()) as T;
}

function authHeaders(token: string): HeadersInit {
  return { Authorization: `Bearer ${token}` };
}

function micrositeAccessHeaders(accessCode?: string): HeadersInit {
  return accessCode ? { "X-Microsite-Access-Code": accessCode } : {};
}

export async function getMicrositeContent(slug: string, accessCode?: string): Promise<ApiMicrositeContent> {
  return apiFetch<ApiMicrositeContent>(`/api/microsites/${slug}/content`, {
    cache: "no-store",
    headers: micrositeAccessHeaders(accessCode),
  });
}

export async function login(email: string, password: string): Promise<ApiAuthLoginResponse> {
  return apiFetch<ApiAuthLoginResponse>("/api/auth/login", {
    method: "POST",
    body: JSON.stringify({ email, password }),
  });
}

export async function getMe(token: string): Promise<ApiUser> {
  return apiFetch<ApiUser>("/api/auth/me", {
    headers: authHeaders(token),
  });
}

export async function listRsvps(token: string, micrositeId: number): Promise<ApiRsvp[]> {
  return apiFetch<ApiRsvp[]>(`/api/rsvp?microsite_id=${micrositeId}`, {
    headers: authHeaders(token),
  });
}

export async function listWishes(
  micrositeId: number,
  approvedOnly = true,
  accessCode?: string
): Promise<ApiWish[]> {
  return apiFetch<ApiWish[]>(`/api/wishes?microsite_id=${micrositeId}&approved_only=${approvedOnly}`, {
    headers: micrositeAccessHeaders(accessCode),
  });
}

export async function approveWish(token: string, wishId: number): Promise<ApiWish> {
  return apiFetch<ApiWish>(`/api/wishes/${wishId}/approve`, {
    method: "PATCH",
    headers: authHeaders(token),
  });
}

export async function postAnnouncement(
  token: string,
  payload: { microsite_id: number; title: string; body: string; publish_date?: string | null }
): Promise<ApiAnnouncement> {
  return apiFetch<ApiAnnouncement>("/api/announcements", {
    method: "POST",
    headers: authHeaders(token),
    body: JSON.stringify(payload),
  });
}

export async function createGallery(
  token: string,
  payload: { microsite_id: number; title: string; is_public: boolean; cover_image_url?: string | null }
): Promise<ApiGallery> {
  return apiFetch<ApiGallery>("/api/galleries", {
    method: "POST",
    headers: authHeaders(token),
    body: JSON.stringify(payload),
  });
}

export async function listGalleries(micrositeId: number, accessCode?: string): Promise<ApiGallery[]> {
  return apiFetch<ApiGallery[]>(`/api/galleries?microsite_id=${micrositeId}`, {
    headers: micrositeAccessHeaders(accessCode),
  });
}

export async function listImages(
  galleryId: number,
  approvedOnly = true,
  accessCode?: string
): Promise<ApiImage[]> {
  return apiFetch<ApiImage[]>(`/api/images?gallery_id=${galleryId}&approved_only=${approvedOnly}`, {
    headers: micrositeAccessHeaders(accessCode),
  });
}

export async function listImagesPaged(
  galleryId: number,
  page = 1,
  pageSize = 8,
  approvedOnly = true,
  accessCode?: string
): Promise<ApiImagePage> {
  return apiFetch<ApiImagePage>(`/api/images/paged?gallery_id=${galleryId}&approved_only=${approvedOnly}&page=${page}&page_size=${pageSize}`, {
    headers: micrositeAccessHeaders(accessCode),
  });
}

export async function uploadImage(
  token: string,
  payload: { gallery_id: number; file: File }
): Promise<ApiImage> {
  const formData = new FormData();
  formData.append("gallery_id", String(payload.gallery_id));
  formData.append("file", payload.file);
  return apiFetch<ApiImage>("/api/images/upload", {
    method: "POST",
    headers: authHeaders(token),
    body: formData,
  });
}

export async function submitWish(payload: {
  microsite_id: number;
  author_name: string;
  content: string;
  access_code?: string;
}): Promise<ApiWish> {
  return apiFetch<ApiWish>("/api/wishes", {
    method: "POST",
    headers: micrositeAccessHeaders(payload.access_code),
    body: JSON.stringify({
      microsite_id: payload.microsite_id,
      author_name: payload.author_name,
      content: payload.content,
      is_approved: false,
    }),
  });
}

export async function listWishesPaged(
  micrositeId: number,
  page = 1,
  pageSize = 10,
  approvedOnly = true,
  accessCode?: string
): Promise<ApiListPreview<ApiWish>> {
  return apiFetch<ApiListPreview<ApiWish>>(
    `/api/wishes/paged?microsite_id=${micrositeId}&approved_only=${approvedOnly}&page=${page}&page_size=${pageSize}`,
    {
      headers: micrositeAccessHeaders(accessCode),
    }
  );
}

export async function listAnnouncementsPaged(
  micrositeId: number,
  page = 1,
  pageSize = 10,
  accessCode?: string
): Promise<ApiListPreview<ApiAnnouncement>> {
  return apiFetch<ApiListPreview<ApiAnnouncement>>(
    `/api/announcements/paged?microsite_id=${micrositeId}&page=${page}&page_size=${pageSize}`,
    {
      headers: micrositeAccessHeaders(accessCode),
    }
  );
}

export async function submitRsvp(payload: {
  microsite_id: number;
  full_name: string;
  email?: string;
  phone?: string;
  attending: boolean;
  message?: string;
  events: Array<{
    event_id: number;
    selected: boolean;
    adults: number;
    kids: number;
  }>;
  access_code?: string;
}): Promise<ApiRsvp> {
  return apiFetch<ApiRsvp>("/api/rsvp", {
    method: "POST",
    headers: micrositeAccessHeaders(payload.access_code),
    body: JSON.stringify({
      microsite_id: payload.microsite_id,
      full_name: payload.full_name,
      email: payload.email || null,
      phone: payload.phone || null,
      attending: payload.attending,
      message: payload.message || null,
      events: payload.events,
    }),
  });
}

export async function submitGuestPhoto(payload: {
  microsite_id: number;
  file: File;
  guest_name?: string;
  access_code?: string;
}): Promise<ApiImage> {
  const formData = new FormData();
  formData.append("microsite_id", String(payload.microsite_id));
  formData.append("file", payload.file);
  if (payload.guest_name) {
    formData.append("guest_name", payload.guest_name);
  }
  return apiFetch<ApiImage>("/api/images/guest-upload", {
    method: "POST",
    headers: micrositeAccessHeaders(payload.access_code),
    body: formData,
  });
}

export async function getInteractionState(
  micrositeId: number,
  clientId: string,
  accessCode?: string
): Promise<ApiGalleryInteractionState> {
  return apiFetch<ApiGalleryInteractionState>(`/api/interactions/state?microsite_id=${micrositeId}&client_id=${encodeURIComponent(clientId)}`, {
    headers: micrositeAccessHeaders(accessCode),
  });
}

export async function setImageReaction(payload: {
  microsite_id: number;
  image_id: number;
  reaction: string;
  client_id: string;
  access_code?: string;
}): Promise<ApiGalleryInteractionState> {
  return apiFetch<ApiGalleryInteractionState>("/api/interactions/reaction", {
    method: "POST",
    headers: micrositeAccessHeaders(payload.access_code),
    body: JSON.stringify(payload),
  });
}

export async function setImageFavorite(payload: {
  microsite_id: number;
  image_id: number;
  is_favorite: boolean;
  client_id: string;
  access_code?: string;
}): Promise<ApiGalleryInteractionState> {
  return apiFetch<ApiGalleryInteractionState>("/api/interactions/favorite", {
    method: "POST",
    headers: micrositeAccessHeaders(payload.access_code),
    body: JSON.stringify(payload),
  });
}

export async function getImageDownloadUrl(imageId: number, accessCode?: string): Promise<string> {
  const data = await apiFetch<{ download_url: string }>(`/api/images/${imageId}/download-token`, {
    headers: micrositeAccessHeaders(accessCode),
  });
  return data.download_url;
}

export type ApiPortfolioImage = {
  id: number;
  cdn_url: string;
  caption: string | null;
  display_order: number;
};

export type ApiPhotographerWebsite = {
  id: number;
  photographer_id: number;
  custom_domain: string | null;
  tagline: string | null;
  bio: string | null;
  hero_image_url: string | null;
  hero_video_url: string | null;
  instagram_url: string | null;
  website_url: string | null;
  is_published: boolean;
  portfolio_images: ApiPortfolioImage[];
};

export async function getPhotographerBySlug(slug: string): Promise<ApiPhotographer> {
  return apiFetch<ApiPhotographer>(`/api/photographers/${encodeURIComponent(slug)}`);
}

export async function getPhotographerWebsite(slug: string): Promise<ApiPhotographerWebsite> {
  return apiFetch<ApiPhotographerWebsite>(`/api/photographers/${encodeURIComponent(slug)}/website`);
}

export async function resolveDomain(host: string): Promise<ApiDomainResolve> {
  return apiFetch<ApiDomainResolve>(`/api/domains/resolve?host=${encodeURIComponent(host)}`, {
    cache: "no-store",
  });
}
