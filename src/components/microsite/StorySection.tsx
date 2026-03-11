import { SectionWrapper } from "@/components/ui/SectionWrapper";

export function StorySection({
  story,
  heroHeading,
  coupleNames,
  storyQuote,
}: Readonly<{
  story: string;
  heroHeading?: string;
  coupleNames: string;
  storyQuote?: string;
}>) {
  const paragraphs = story
    .split(/\n{2,}/)
    .map((paragraph) => paragraph.trim())
    .filter(Boolean);

  return (
    <SectionWrapper id="story" className="bg-[var(--background)]">
      <div className="max-w-4xl mx-auto text-center space-y-8">
        <h2 className="text-[42px] font-serif text-white/90 uppercase tracking-[0.25em]">
          Our Story
        </h2>
        <div className="space-y-4">
          <div className="mx-auto h-px w-[60px] bg-[var(--gold)]" />
          {heroHeading ? (
            <p className="text-[28px] font-serif uppercase tracking-[0.08em] text-white/92">
              {heroHeading}
            </p>
          ) : null}
          <p className="text-lg uppercase tracking-[0.16em] text-[var(--gold)]">{coupleNames}</p>
          <p className="mx-auto max-w-2xl text-[22px] text-white/88 leading-[1.8]" style={{ fontFamily: '"Times New Roman", serif', fontStyle: "italic" }}>
            &ldquo;{storyQuote || "Two souls with but a single thought,\ntwo hearts that beat as one."}&rdquo;
          </p>
        </div>
        <div className="mx-auto max-w-2xl space-y-5 text-gray-300 font-sans leading-relaxed text-base font-light opacity-80">
          {paragraphs.map((paragraph, index) => (
            <p key={`${index}-${paragraph.slice(0, 12)}`} className="whitespace-pre-line">{paragraph}</p>
          ))}
        </div>
      </div>
    </SectionWrapper>
  );
}
