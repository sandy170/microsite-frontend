'use client';

import { FormEvent, useEffect, useMemo, useState } from "react";
import Image from "next/image";
import { useRouter } from "next/navigation";

import { Button } from "@/components/ui/Button";
import { PortalSettingsMenu } from "@/components/ui/PortalSettingsMenu";
import {
  photographerChangePassword,
  photographerCreateGallery,
  photographerDeletePortfolioImage,
  photographerGetMicrositeContent,
  photographerGetMe,
  photographerGetMyWebsite,
  photographerListGalleries,
  photographerListMyMicrosites,
  photographerLogout,
  photographerRefresh,
  photographerUpdateMicrositeContent,
  photographerUpdateMyWebsite,
  photographerUploadImage,
  photographerUploadPortfolioImage,
} from "@/lib/photographerClient";
import type { ApiGallery, ApiMicrosite, ApiPhotographerWebsite, ApiUser } from "@/lib/api";

type UploadQueueItem = {
  id: string;
  file: File;
  status: "queued" | "uploading" | "uploaded" | "failed";
  message?: string;
};

type StatusTone = "info" | "success" | "error";

function projectStatus(microsite: ApiMicrosite): "Active" | "Archived" | "Live Event" {
  if (!microsite.wedding_date) return "Active";
  const weddingDate = new Date(microsite.wedding_date).getTime();
  const now = Date.now();
  const oneDay = 24 * 60 * 60 * 1000;
  if (Math.abs(weddingDate - now) <= oneDay) return "Live Event";
  if (weddingDate < now) return "Archived";
  return "Active";
}

type ActiveTab = "projects" | "website";

export default function PhotographerDashboardPage() {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<ActiveTab>("projects");
  const [user, setUser] = useState<ApiUser | null>(null);
  const [microsites, setMicrosites] = useState<ApiMicrosite[]>([]);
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
  const liveProjectsCount = useMemo(
    () => microsites.filter((microsite) => projectStatus(microsite) !== "Archived").length,
    [microsites]
  );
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
  const selectedProjectStatus = selectedMicrosite ? projectStatus(selectedMicrosite) : null;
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
        label: "Gallery destination",
        done: galleries.length > 0,
        detail: galleries.length > 0
          ? `${galleries.length} gallery${galleries.length === 1 ? "" : "ies"} ready for this microsite.`
          : "Create at least one gallery before delivering media to the couple or guests.",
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
    [galleries.length, selectedMicrosite, uploadSummary.failed]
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

  function showStatus(message: string, tone: StatusTone = "info") {
    setStatus(message);
    setStatusTone(tone);
  }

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
  }, [router]);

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
  }, [microsites, selectedMicrositeId]);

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
            <p className="mt-2 text-sm text-white/60">Wedding microsites currently in rotation across your portal.</p>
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
            <p className="text-xs uppercase tracking-[0.16em] text-white/45">Delivery Status</p>
            <p className="mt-3 text-2xl font-serif">
              {selectedProjectStatus ?? "Waiting"}
            </p>
            <p className="mt-2 text-sm text-white/60">
              {selectedMicrosite
                ? "Use this signal with gallery readiness and queue health before handing work off to the couple."
                : "Choose a project to see whether you are working on an active, archived, or live-event microsite."}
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
                const statusLabel = projectStatus(microsite);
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
                    <p className="text-xs uppercase tracking-[0.14em] text-white/55 mt-1">{statusLabel}</p>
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
        </section>
        </>}
      </div>
    </main>
  );
}

