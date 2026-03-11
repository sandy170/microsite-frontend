'use client';

import { FormEvent, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";

import { Button } from "@/components/ui/Button";
import { PortalSettingsMenu } from "@/components/ui/PortalSettingsMenu";
import {
  photographerChangePassword,
  photographerCreateGallery,
  photographerGetMicrositeContent,
  photographerGetMe,
  photographerListGalleries,
  photographerListMyMicrosites,
  photographerLogout,
  photographerRefresh,
  photographerUploadImage,
  photographerUpdateMicrositeContent,
} from "@/lib/photographerClient";
import type { ApiGallery, ApiMicrosite, ApiUser } from "@/lib/api";

function projectStatus(microsite: ApiMicrosite): "Active" | "Archived" | "Live Event" {
  if (!microsite.wedding_date) return "Active";
  const weddingDate = new Date(microsite.wedding_date).getTime();
  const now = Date.now();
  const oneDay = 24 * 60 * 60 * 1000;
  if (Math.abs(weddingDate - now) <= oneDay) return "Live Event";
  if (weddingDate < now) return "Archived";
  return "Active";
}

export default function PhotographerDashboardPage() {
  const router = useRouter();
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

  const selectedMicrosite = useMemo(
    () => microsites.find((microsite) => microsite.id === selectedMicrositeId) || null,
    [microsites, selectedMicrositeId]
  );

  useEffect(() => {
    async function load() {
      try {
        const [me, mine] = await Promise.all([photographerGetMe(), photographerListMyMicrosites()]);
        setUser(me);
        setMicrosites(mine);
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
      </div>
    </main>
  );
}
