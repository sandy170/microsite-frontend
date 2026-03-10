'use client';

import { useEffect } from "react";
import { X } from "lucide-react";

type LightboxImage = {
  src: string;
  alt: string;
};

export function MicrositeImageLightbox({
  image,
  onClose,
}: Readonly<{
  image: LightboxImage | null;
  onClose: () => void;
}>) {
  useEffect(() => {
    if (!image) return;
    function handleKeydown(event: KeyboardEvent) {
      if (event.key === "Escape") onClose();
    }
    window.addEventListener("keydown", handleKeydown);
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", handleKeydown);
      document.body.style.overflow = "";
    };
  }, [image, onClose]);

  if (!image) return null;

  return (
    <div
      className="fixed inset-0 z-[120] flex items-center justify-center bg-black/88 px-4 py-8"
      role="dialog"
      aria-modal="true"
      aria-label="Image preview"
      onClick={onClose}
    >
      <button
        type="button"
        onClick={onClose}
        className="absolute right-5 top-5 inline-flex h-11 w-11 items-center justify-center rounded-full border border-white/15 bg-black/45 text-white transition hover:border-[rgba(212,175,55,0.45)] hover:text-[var(--gold)]"
        aria-label="Close image preview"
      >
        <X size={20} />
      </button>
      <div className="max-h-full max-w-6xl" onClick={(event) => event.stopPropagation()}>
        <img
          src={image.src}
          alt={image.alt}
          className="max-h-[88vh] w-auto max-w-full rounded-2xl object-contain shadow-[0_30px_80px_rgba(0,0,0,0.45)]"
        />
      </div>
    </div>
  );
}
