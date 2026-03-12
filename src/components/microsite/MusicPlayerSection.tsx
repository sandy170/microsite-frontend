'use client';

import { useEffect, useRef, useState } from "react";
import { Pause, Play, Volume2 } from "lucide-react";

import { Button } from "@/components/ui/Button";
import { resolveAssetUrl } from "@/lib/assetUrl";

export function MusicPlayerSection({
  songTitle,
  source,
}: Readonly<{
  songTitle?: string | null;
  source: string;
}>) {
  const audioRef = useRef<HTMLAudioElement>(null);
  const [playing, setPlaying] = useState(false);
  const [autoplayBlocked, setAutoplayBlocked] = useState(false);

  useEffect(() => {
    let active = true;

    async function attemptAutoplay() {
      if (!audioRef.current) return;
      try {
        audioRef.current.volume = 0.45;
        await audioRef.current.play();
        if (!active) return;
        setPlaying(true);
        setAutoplayBlocked(false);
      } catch {
        if (!active) return;
        setPlaying(false);
        setAutoplayBlocked(true);
      }
    }

    void attemptAutoplay();
    return () => {
      active = false;
    };
  }, [source]);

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
    <>
      <audio
        ref={audioRef}
        src={resolveAssetUrl(source)}
        loop
        preload="metadata"
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
      />
      <div className="fixed bottom-5 left-4 right-4 z-50 rounded-2xl border border-[rgba(212,175,55,0.28)] bg-[rgba(10,10,10,0.86)] px-4 py-3 text-white shadow-[0_18px_60px_rgba(0,0,0,0.45)] backdrop-blur-md sm:left-auto sm:right-5 sm:max-w-[calc(100vw-2.5rem)]">
        <div className="flex items-center gap-3">
          <Button type="button" variant="outline" className="px-4 py-2" onClick={toggle}>
            {playing ? <Pause size={16} /> : <Play size={16} />}
          </Button>
          <div className="min-w-0">
            <div className="flex items-center gap-2 text-[11px] uppercase tracking-[0.18em] text-white/50">
              <Volume2 size={14} />
              <span>{playing ? "Now Playing" : autoplayBlocked ? "Tap To Play" : "Music"}</span>
            </div>
            <p className="truncate text-sm text-white/88">{songTitle?.trim() || "Background Song"}</p>
          </div>
        </div>
      </div>
    </>
  );
}
