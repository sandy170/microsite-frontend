'use client';

import { useRef, useState } from "react";

import { Button } from "@/components/ui/Button";
import { SectionWrapper } from "@/components/ui/SectionWrapper";

export function MusicPlayerSection({
  songTitle = "Perfect - Ed Sheeran",
  source = "/audio/couple-theme.mp3",
}: Readonly<{
  songTitle?: string;
  source?: string;
}>) {
  const audioRef = useRef<HTMLAudioElement>(null);
  const [playing, setPlaying] = useState(false);

  async function toggle() {
    if (!audioRef.current) return;
    if (playing) {
      audioRef.current.pause();
      setPlaying(false);
      return;
    }
    try {
      await audioRef.current.play();
      setPlaying(true);
    } catch {
      setPlaying(false);
    }
  }

  return (
    <SectionWrapper id="music" className="bg-[var(--surface)] min-h-0 py-14">
      <div className="max-w-3xl mx-auto text-center space-y-4">
        <p className="text-xs uppercase tracking-[0.2em] text-white/50">Music (Optional)</p>
        <p className="text-xl text-white/90">{songTitle}</p>
        <div className="flex justify-center">
          <Button variant="outline" onClick={toggle}>
            {playing ? "Pause Music" : "Play Music"}
          </Button>
        </div>
        <audio ref={audioRef} src={source} loop preload="none" />
      </div>
    </SectionWrapper>
  );
}
