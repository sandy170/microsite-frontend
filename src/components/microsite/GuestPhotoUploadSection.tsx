'use client';

import { FormEvent, useEffect, useMemo, useRef, useState } from "react";

import { Button } from "@/components/ui/Button";
import { SectionWrapper } from "@/components/ui/SectionWrapper";
import { submitGuestPhoto } from "@/lib/api";

function uploadCodeStorageKey(micrositeId: number): string {
  return `fotryx_guest_upload_code_${micrositeId}`;
}

export function GuestPhotoUploadSection({
  micrositeId,
  accessCode,
  requiresUploadCode = false,
}: Readonly<{
  micrositeId: number;
  accessCode?: string;
  requiresUploadCode?: boolean;
}>) {
  const [guestName, setGuestName] = useState("");
  const [files, setFiles] = useState<File[]>([]);
  const [uploadCode, setUploadCode] = useState("");
  const [status, setStatus] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [dragging, setDragging] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const previews = useMemo(
    () => files.map((file) => ({ file, url: URL.createObjectURL(file) })),
    [files]
  );

  useEffect(() => {
    return () => {
      previews.forEach((entry) => URL.revokeObjectURL(entry.url));
    };
  }, [previews]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const saved = window.sessionStorage.getItem(uploadCodeStorageKey(micrositeId));
    if (saved) {
      setUploadCode(saved);
    }
  }, [micrositeId]);

  function addFiles(nextFiles: FileList | File[] | null) {
    if (!nextFiles) return;
    const accepted = Array.from(nextFiles).filter((file) =>
      /\.(jpg|jpeg|png|webp)$/i.test(file.name)
    );
    if (accepted.length === 0) return;
    setFiles((current) => {
      const merged = [...current, ...accepted];
      const seen = new Set<string>();
      return merged.filter((file) => {
        const key = `${file.name}-${file.size}-${file.lastModified}`;
        if (seen.has(key)) return false;
        seen.add(key);
        return true;
      });
    });
  }

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (files.length === 0) {
      setStatus("Please choose at least one photo to upload.");
      return;
    }
    if (requiresUploadCode && !uploadCode.trim()) {
      setStatus("Enter the guest upload code to continue.");
      return;
    }
    setLoading(true);
    setStatus(null);
    try {
      for (const file of files) {
        await submitGuestPhoto({
          microsite_id: micrositeId,
          guest_name: guestName || undefined,
          file,
          access_code: accessCode,
          upload_code: uploadCode.trim() || undefined,
        });
      }
      if (requiresUploadCode && typeof window !== "undefined") {
        window.sessionStorage.setItem(uploadCodeStorageKey(micrositeId), uploadCode.trim());
      }
      setGuestName("");
      setFiles([]);
      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
      setStatus("Photos uploaded successfully. Thanks for sharing your celebration moments.");
    } catch (err) {
      if (
        requiresUploadCode &&
        err instanceof Error &&
        err.message.includes("Valid guest upload code required")
      ) {
        if (typeof window !== "undefined") {
          window.sessionStorage.removeItem(uploadCodeStorageKey(micrositeId));
        }
        setUploadCode("");
      }
      setStatus(err instanceof Error ? err.message : "Upload failed");
    } finally {
      setLoading(false);
    }
  }

  return (
    <SectionWrapper id="guest-uploads" className="bg-[var(--surface)]">
      <div className="max-w-3xl mx-auto space-y-6 text-center">
        <h2 className="text-3xl md:text-5xl font-serif text-white/90 uppercase tracking-widest">
          Guest Photo Upload
        </h2>
        <p className="text-white/65">Upload your celebration moments from your phone.</p>
        <form
          onSubmit={onSubmit}
          className="space-y-4 border border-[var(--border)] rounded-xl p-6 bg-[var(--card)] text-left"
        >
          <input
            value={guestName}
            onChange={(e) => setGuestName(e.target.value)}
            className="w-full rounded-md bg-[var(--surface)] border border-white/20 px-3 py-2 text-white"
            placeholder="Your name (optional)"
          />
          {requiresUploadCode ? (
            <input
              value={uploadCode}
              onChange={(e) => setUploadCode(e.target.value)}
              className="w-full rounded-md bg-[var(--surface)] border border-white/20 px-3 py-2 text-white"
              placeholder="Guest upload code"
              required
            />
          ) : null}
          <div
            className={`rounded-xl border border-dashed p-5 transition-colors ${
              dragging ? "border-[var(--gold)] bg-[rgba(212,175,55,0.08)]" : "border-white/25 bg-[var(--surface)]"
            }`}
            onDragOver={(event) => {
              event.preventDefault();
              setDragging(true);
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={(event) => {
              event.preventDefault();
              setDragging(false);
              addFiles(event.dataTransfer.files);
            }}
          >
            <p className="text-sm text-white/80 mb-3">Drag and drop photos here, or choose files</p>
            <input
              ref={fileInputRef}
              type="file"
              accept=".jpg,.jpeg,.png,.webp"
              multiple
              capture="environment"
              onChange={(e) => addFiles(e.target.files)}
              className="w-full rounded-md bg-[var(--surface)] border border-white/20 px-3 py-2 text-white"
              required={files.length === 0}
            />
          </div>
          {previews.length > 0 ? (
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
              {previews.map((entry) => (
                <div key={`${entry.file.name}-${entry.file.lastModified}`} className="space-y-2">
                  <img
                    src={entry.url}
                    alt={entry.file.name}
                    className="w-full h-24 object-cover rounded-md border border-white/15"
                  />
                  <button
                    type="button"
                    className="text-[11px] uppercase tracking-[0.14em] text-[var(--gold)]"
                    onClick={() =>
                      setFiles((current) =>
                        current.filter((item) =>
                          !(item.name === entry.file.name && item.lastModified === entry.file.lastModified)
                        )
                      )
                    }
                  >
                    Remove
                  </button>
                </div>
              ))}
            </div>
          ) : null}
          <Button type="submit" disabled={loading}>
            {loading ? "Uploading..." : `Upload ${files.length || ""} Photo${files.length === 1 ? "" : "s"}`.trim()}
          </Button>
          {status ? <p className="text-sm text-white/70">{status}</p> : null}
        </form>
      </div>
    </SectionWrapper>
  );
}
