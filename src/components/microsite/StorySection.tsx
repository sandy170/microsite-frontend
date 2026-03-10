import { SectionWrapper } from "@/components/ui/SectionWrapper";

export function StorySection({ story, coupleNames }: Readonly<{ story: string; coupleNames: string }>) {
  return (
    <SectionWrapper id="story" className="bg-[var(--background)]">
      <div className="max-w-4xl mx-auto text-center space-y-8">
        <h2 className="text-3xl md:text-5xl font-serif text-white/90 uppercase tracking-widest">
          Our Story
        </h2>
        <div className="space-y-3">
          <p className="text-lg uppercase tracking-[0.16em] text-[var(--gold)]">{coupleNames}</p>
          <p className="mx-auto max-w-2xl text-2xl md:text-3xl text-white/88 leading-relaxed" style={{ fontFamily: '"Times New Roman", serif', fontStyle: "italic" }}>
            &ldquo;Two souls with but a single thought,<br />two hearts that beat as one.&rdquo;
          </p>
        </div>
        <div className="mx-auto max-w-2xl space-y-5 text-gray-300 font-sans leading-relaxed text-lg font-light">
          {story.split(/\n{2,}/).map((paragraph, index) => (
            <p key={`${index}-${paragraph.slice(0, 12)}`}>{paragraph}</p>
          ))}
        </div>
      </div>
    </SectionWrapper>
  );
}
