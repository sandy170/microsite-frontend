'use client';

import { FormEvent, useEffect, useMemo, useState } from "react";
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
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [brideName, setBrideName] = useState("");
  const [groomName, setGroomName] = useState("");
  const [brideImageUrl, setBrideImageUrl] = useState("");
  const [groomImageUrl, setGroomImageUrl] = useState("");
  const [status, setStatus] = useState<string | null>(null);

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
        setStatus(message);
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
        setStatus(err instanceof Error ? err.message : "Failed to load galleries");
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
      setStatus("Couple introduction updated.");
    } catch (err) {
      setStatus(err instanceof Error ? err.message : "Failed to update introduction");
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
      setStatus("Gallery created.");
    } catch (err) {
      setStatus(err instanceof Error ? err.message : "Failed to create gallery");
    }
  }

  async function handleUpload(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selectedGalleryId || !selectedFile) return;
    try {
      await photographerUploadImage({ gallery_id: selectedGalleryId, file: selectedFile });
      setSelectedFile(null);
      setStatus("Upload complete.");
    } catch (err) {
      setStatus(err instanceof Error ? err.message : "Upload failed");
    }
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
      setStatus("Website settings saved.");
    } catch (err) {
      setStatus(err instanceof Error ? err.message : "Failed to save website");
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
      setStatus("Portfolio image added.");
    } catch (err) {
      setStatus(err instanceof Error ? err.message : "Upload failed");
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
      setStatus("Portfolio image removed.");
    } catch (err) {
      setStatus(err instanceof Error ? err.message : "Delete failed");
    }
  }

  async function handleLogout() {
    await photographerLogout();
    router.push("/photographer/login");
  }

  async function handleChangePassword(currentPassword: string, newPassword: string) {
    return photographerChangePassword(currentPassword, newPassword);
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

        {status ? <div className="border border-[var(--border)] rounded-lg px-4 py-3 text-sm bg-[var(--surface)]">{status}</div> : null}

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
            <form onSubmit={handleSaveWebsite} className="border border-[var(--border)] rounded-xl p-5 bg-[var(--card)] space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-xl font-serif">Website Settings</h2>
                {website?.is_published && (
                  <span className="text-xs text-[var(--color-gold)]/70 uppercase tracking-[0.12em]">● Published</span>
                )}
              </div>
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
              <Button type="submit" disabled={wsSaving}>{wsSaving ? "Saving…" : "Save Website Settings"}</Button>
            </form>

            <div className="border border-[var(--border)] rounded-xl p-5 bg-[var(--card)] space-y-4">
              <h2 className="text-xl font-serif">Portfolio Images</h2>
              {website && website.portfolio_images.length > 0 ? (
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
                  {website.portfolio_images.map((img) => (
                    <div key={img.id} className="relative group rounded-md overflow-hidden aspect-square bg-[var(--surface)]">
                      <img
                        src={img.cdn_url}
                        alt={img.caption ?? ""}
                        className="w-full h-full object-cover"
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
                <p className="text-sm text-white/50">No portfolio images yet.</p>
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
                  {wsSaving ? "Uploading…" : "Add"}
                </Button>
              </form>
            </div>
          </div>
        )}

        {activeTab === "projects" && <>
        <section className="border border-[var(--border)] rounded-xl p-5 bg-[var(--card)]">
          <h2 className="text-xl font-serif mb-4">Wedding Projects</h2>
          {microsites.length === 0 ? (
            <p className="text-sm text-white/60">No projects found.</p>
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
            <h2 className="text-xl font-serif">Bulk Upload (Single File MVP)</h2>
            <select
              value={selectedGalleryId ?? ""}
              onChange={(event) => setSelectedGalleryId(Number(event.target.value))}
              className="w-full rounded-md bg-[var(--surface)] border border-white/20 px-3 py-2"
              required
            >
              <option value="" disabled>Select gallery</option>
              {galleries.map((gallery) => (
                <option key={gallery.id} value={gallery.id}>{gallery.title}</option>
              ))}
            </select>
            <input
              type="file"
              accept=".jpg,.jpeg,.png,.webp"
              onChange={(event) => setSelectedFile(event.target.files?.[0] || null)}
              className="w-full rounded-md bg-[var(--surface)] border border-white/20 px-3 py-2"
              required
            />
            <Button type="submit" disabled={!selectedGalleryId || !selectedFile}>Upload</Button>
          </form>
        </section>
        </>}
      </div>
    </main>
  );
}
