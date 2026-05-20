'use client';

import { FormEvent, useEffect, useMemo, useRef, useState } from "react";
import { Camera, Images, RotateCcw, UploadCloud } from "lucide-react";

import { Button } from "@/components/ui/Button";
import { SectionWrapper } from "@/components/ui/SectionWrapper";
import { submitGuestPhoto } from "@/lib/api";

type UploadProgressItem = {
  id: string;
  file: File;
  fileName: string;
  status: "queued" | "uploading" | "uploaded" | "failed";
  message: string;
};

export function GuestPhotoUploadSection({
  micrositeId,
  accessCode,
}: Readonly<{
  micrositeId: number;
  accessCode?: string;
}>) {
  const [guestName, setGuestName] = useState("");
  const [files, setFiles] = useState<File[]>([]);
  const [status, setStatus] = useState<string | null>(null);
  const [statusTone, setStatusTone] = useState<"error" | "success" | "info">("info");
  const [loading, setLoading] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [progressItems, setProgressItems] = useState<UploadProgressItem[]>([]);
  const libraryInputRef = useRef<HTMLInputElement | null>(null);
  const cameraInputRef = useRef<HTMLInputElement | null>(null);

  const previews = useMemo(
    () => files.map((file) => ({ file, url: URL.createObjectURL(file) })),
    [files]
  );
  const uploadSummary = useMemo(() => {
    const total = progressItems.length;
    const queued = progressItems.filter((item) => item.status === "queued").length;
    const uploading = progressItems.filter((item) => item.status === "uploading").length;
    const uploaded = progressItems.filter((item) => item.status === "uploaded").length;
    const failed = progressItems.filter((item) => item.status === "failed").length;
    return { total, queued, uploading, uploaded, failed };
  }, [progressItems]);
  const uploadProgressPercent = uploadSummary.total > 0
    ? Math.round(((uploadSummary.uploaded + uploadSummary.failed) / uploadSummary.total) * 100)
    : 0;

  useEffect(() => {
    return () => {
      previews.forEach((entry) => URL.revokeObjectURL(entry.url));
    };
  }, [previews]);

  function addFiles(nextFiles: FileList | File[] | null) {
    if (!nextFiles) return;

    const incoming = Array.from(nextFiles);
    const accepted = incoming.filter((file) => /\.(jpg|jpeg|png|webp)$/i.test(file.name));
    const rejectedCount = incoming.length - accepted.length;

    if (accepted.length === 0) {
      setStatusTone("error");
      setStatus("Please choose `.jpg`, `.jpeg`, `.png`, or `.webp` photos.");
      return;
    }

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

    setStatusTone(rejectedCount > 0 ? "info" : "info");
    setStatus(
      rejectedCount > 0
        ? `Added ${accepted.length} photo${accepted.length === 1 ? "" : "s"}. ${rejectedCount} file${rejectedCount === 1 ? " was" : "s were"} skipped because only image uploads are supported.`
        : `Added ${accepted.length} photo${accepted.length === 1 ? "" : "s"} to your upload queue.`
    );
  }

  function removeFile(targetFile: File) {
    if (loading) return;
    setFiles((current) =>
      current.filter(
        (file) =>
          !(
            file.name === targetFile.name &&
            file.size === targetFile.size &&
            file.lastModified === targetFile.lastModified
          )
      )
    );
  }

  function retryFailedUploads() {
    if (loading || uploadSummary.failed === 0) return;

    setProgressItems((current) =>
      current.map((item) =>
        item.status === "failed"
          ? { ...item, status: "queued", message: "Queued for retry." }
          : item
      )
    );
    setStatusTone("info");
    setStatus("Failed uploads moved back into the queue. Press upload again when you are ready.");
  }

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (files.length === 0) {
      setStatusTone("error");
      setStatus("Please choose at least one photo to upload.");
      return;
    }

    setLoading(true);
    setStatusTone("info");
    setStatus(`Starting upload for ${files.length} photo${files.length === 1 ? "" : "s"}.`);

    const progressSeed = files.map((file, index) => ({
      id: `${file.name}-${file.size}-${file.lastModified}-${index}`,
      file,
      fileName: file.name,
      status: "queued" as const,
      message: "Waiting to upload.",
    }));
    setProgressItems(progressSeed);

    let uploadedCount = 0;
    let failedCount = 0;

    try {
      for (const item of progressSeed) {
        setProgressItems((current) =>
          current.map((entry) =>
            entry.id === item.id
              ? { ...entry, status: "uploading", message: `Uploading ${uploadedCount + failedCount + 1} of ${progressSeed.length}.` }
              : entry
          )
        );

        try {
          await submitGuestPhoto({
            microsite_id: micrositeId,
            guest_name: guestName || undefined,
            file: item.file,
            access_code: accessCode,
          });

          uploadedCount += 1;
          setProgressItems((current) =>
            current.map((entry) =>
              entry.id === item.id
                ? { ...entry, status: "uploaded", message: "Upload complete." }
                : entry
            )
          );
          setStatusTone("info");
          setStatus(`Uploaded ${uploadedCount} of ${progressSeed.length} photo${progressSeed.length === 1 ? "" : "s"}.`);
        } catch (err) {
          failedCount += 1;
          const message = err instanceof Error ? err.message : "Upload failed";
          setProgressItems((current) =>
            current.map((entry) =>
              entry.id === item.id
                ? { ...entry, status: "failed", message }
                : entry
            )
          );
          setStatusTone("error");
          setStatus(`We hit an issue while uploading ${item.fileName}. You can review the queue below and retry failed uploads.`);
        }
      }

      if (failedCount === 0) {
        setGuestName("");
        setFiles([]);
        if (libraryInputRef.current) {
          libraryInputRef.current.value = "";
        }
        if (cameraInputRef.current) {
          cameraInputRef.current.value = "";
        }
        setStatusTone("success");
        setStatus("Photos uploaded successfully. Thanks for sharing your celebration moments.");
        return;
      }

      setStatusTone("error");
      setStatus(
        `Upload finished with issues. ${uploadedCount} photo${uploadedCount === 1 ? "" : "s"} uploaded, ${failedCount} failed. Review the queue below and retry failed uploads.`
      );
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
          <p className="text-sm text-white/55">
            Choose photos from your library or take a new picture. We support `.jpg`, `.jpeg`, `.png`, and `.webp` uploads, with queued, uploading, complete, and failed states for each file.
          </p>
          <p className="text-xs leading-5 text-white/50">
            Add a few images at a time if you are on mobile data or a weaker network. Your queue will show exactly what finished and what needs another try.
          </p>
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
            <p className="text-sm text-white/80 mb-4">Add photos from your phone</p>
            <div className="grid gap-3 sm:grid-cols-2">
              <Button
                type="button"
                variant="outline"
                className="flex min-h-14 items-center justify-center gap-2 px-4 py-3 text-xs"
                onClick={() => libraryInputRef.current?.click()}
              >
                <Images size={17} />
                Photo Library
              </Button>
              <Button
                type="button"
                variant="outline"
                className="flex min-h-14 items-center justify-center gap-2 px-4 py-3 text-xs"
                onClick={() => cameraInputRef.current?.click()}
              >
                <Camera size={17} />
                Camera
              </Button>
            </div>
            <input
              ref={libraryInputRef}
              type="file"
              accept=".jpg,.jpeg,.png,.webp"
              multiple
              data-testid="guest-upload-library-input"
              onChange={(e) => addFiles(e.target.files)}
              className="sr-only"
            />
            <input
              ref={cameraInputRef}
              type="file"
              accept="image/*"
              capture="environment"
              data-testid="guest-upload-camera-input"
              onChange={(e) => addFiles(e.target.files)}
              className="sr-only"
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
                    className="text-[11px] uppercase tracking-[0.14em] text-[var(--gold)] disabled:text-white/30"
                    onClick={() => removeFile(entry.file)}
                    disabled={loading}
                  >
                    Remove
                  </button>
                </div>
              ))}
            </div>
          ) : null}
          {progressItems.length > 0 ? (
            <div className="space-y-3 rounded-xl border border-white/10 bg-[rgba(255,255,255,0.03)] p-4">
              <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                <p className="text-xs uppercase tracking-[0.16em] text-white/55">Upload progress</p>
                <p className="text-xs text-white/60">
                  {uploadSummary.queued} queued, {uploadSummary.uploading} uploading, {uploadSummary.uploaded} complete, {uploadSummary.failed} failed
                </p>
              </div>
              <div className="h-2 overflow-hidden rounded-full bg-white/10">
                <div
                  className={`h-full rounded-full transition-all ${
                    uploadSummary.failed > 0 ? "bg-amber-300" : "bg-[var(--gold)]"
                  }`}
                  style={{ width: `${uploadProgressPercent}%` }}
                />
              </div>
              {progressItems.map((item) => (
                <div key={item.id} className="flex flex-col gap-1 rounded-lg border border-white/8 bg-black/15 px-3 py-3 text-sm sm:flex-row sm:items-center sm:justify-between">
                  <span className="text-white/80">{item.fileName}</span>
                  <span className="text-white/60">
                    {item.status === "queued" ? "Queued" : item.status === "uploading" ? "Uploading" : item.status === "uploaded" ? "Completed" : "Failed"}
                    {" - "}
                    {item.message}
                  </span>
                </div>
              ))}
            </div>
          ) : null}
          <div className="flex flex-col gap-3 sm:flex-row">
            <Button type="submit" disabled={loading} className="flex items-center justify-center gap-2">
              <UploadCloud size={17} />
              {loading ? "Uploading..." : `Upload ${files.length || ""} Photo${files.length === 1 ? "" : "s"}`.trim()}
            </Button>
            <Button
              type="button"
              variant="outline"
              onClick={retryFailedUploads}
              disabled={loading || uploadSummary.failed === 0}
              className="flex items-center justify-center gap-2"
            >
              <RotateCcw size={17} />
              Retry Failed Uploads
            </Button>
          </div>
          {status ? (
            <div
              className={`rounded-xl border px-4 py-3 text-sm leading-6 ${
                statusTone === "success"
                  ? "border-emerald-400/25 bg-emerald-500/10 text-emerald-100"
                  : statusTone === "error"
                    ? "border-rose-400/25 bg-rose-500/10 text-rose-100"
                    : "border-white/10 bg-white/5 text-white/75"
              }`}
            >
              <p className="font-medium">
                {statusTone === "success" ? "Upload complete" : statusTone === "error" ? "Upload needs review" : "Upload status"}
              </p>
              <p className="mt-1">{status}</p>
              {statusTone === "success" ? (
                <p className="mt-2 text-xs opacity-80">
                  Your photos are saved for the couple to review. If moderation is enabled, they may appear after approval.
                </p>
              ) : null}
            </div>
          ) : null}
        </form>
      </div>
    </SectionWrapper>
  );
}
