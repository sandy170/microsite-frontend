import { SectionWrapper } from "@/components/ui/SectionWrapper";
import { resolveAssetUrl } from "@/lib/assetUrl";

function resolveImageUrl(value: string | null | undefined): string {
  if (!value) return "/images/hero.jpg";
  if (value.startsWith("/images/")) return value;
  return resolveAssetUrl(value);
}

export function CoupleIntroductionSection({
  brideName,
  groomName,
  brideImageUrl,
  groomImageUrl,
  brideImageFocusX = 50,
  brideImageFocusY = 50,
  brideImageZoom = 100,
  groomImageFocusX = 50,
  groomImageFocusY = 50,
  groomImageZoom = 100,
  onImagePreview,
}: Readonly<{
  brideName: string;
  groomName: string;
  brideImageUrl?: string | null;
  groomImageUrl?: string | null;
  brideImageFocusX?: number;
  brideImageFocusY?: number;
  brideImageZoom?: number;
  groomImageFocusX?: number;
  groomImageFocusY?: number;
  groomImageZoom?: number;
  onImagePreview?: (src: string, alt: string) => void;
}>) {
  const brideSrc = resolveImageUrl(brideImageUrl);
  const groomSrc = resolveImageUrl(groomImageUrl);

  return (
    <SectionWrapper id="introduction" className="bg-[var(--surface)]">
      <div className="max-w-5xl mx-auto space-y-8">
        <h2 className="text-3xl md:text-5xl text-center font-serif text-white/90 uppercase tracking-[0.22em] font-light">
          Meet The Couple
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <article className="group border border-[var(--border)] rounded-xl p-4 bg-[var(--card)] text-center space-y-3 transition hover:border-[rgba(212,175,55,0.42)] hover:shadow-[0_0_24px_rgba(212,175,55,0.12)]">
            <div className="w-full h-72 overflow-hidden rounded-lg border border-white/10 transition-transform duration-500 group-hover:scale-[1.02]">
              <img
                src={groomSrc}
                alt={`${groomName} portrait`}
                onClick={() => onImagePreview?.(groomSrc, `${groomName} portrait`)}
                className="h-full w-full object-cover"
                style={{
                  objectPosition: `${groomImageFocusX}% ${groomImageFocusY}%`,
                  transform: `scale(${groomImageZoom / 100})`,
                }}
              />
            </div>
            <p className="text-sm uppercase tracking-[0.14em] text-white/55">The Groom</p>
            <h3 className="text-2xl font-serif text-white/90 transition-opacity duration-300 group-hover:opacity-100 opacity-90">{groomName}</h3>
          </article>
          <article className="group border border-[var(--border)] rounded-xl p-4 bg-[var(--card)] text-center space-y-3 transition hover:border-[rgba(212,175,55,0.42)] hover:shadow-[0_0_24px_rgba(212,175,55,0.12)]">
            <div className="w-full h-72 overflow-hidden rounded-lg border border-white/10 transition-transform duration-500 group-hover:scale-[1.02]">
              <img
                src={brideSrc}
                alt={`${brideName} portrait`}
                onClick={() => onImagePreview?.(brideSrc, `${brideName} portrait`)}
                className="h-full w-full object-cover"
                style={{
                  objectPosition: `${brideImageFocusX}% ${brideImageFocusY}%`,
                  transform: `scale(${brideImageZoom / 100})`,
                }}
              />
            </div>
            <p className="text-sm uppercase tracking-[0.14em] text-white/55">The Bride</p>
            <h3 className="text-2xl font-serif text-white/90 transition-opacity duration-300 group-hover:opacity-100 opacity-90">{brideName}</h3>
          </article>
        </div>
      </div>
    </SectionWrapper>
  );
}
