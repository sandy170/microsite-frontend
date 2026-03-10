'use client';

import { AnimatePresence } from "framer-motion";
import { FormEvent, useState } from "react";
import { motion } from "framer-motion";

import { Button } from "@/components/ui/Button";
import { SectionWrapper } from "@/components/ui/SectionWrapper";
import { submitWish, type ApiListPreview, type ApiWish } from "@/lib/api";

function relativeTimeLabel(iso?: string): string {
  if (!iso) return "Recently";
  const value = new Date(iso).getTime();
  if (Number.isNaN(value)) return "Recently";
  const diffMs = Math.max(Date.now() - value, 0);
  const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));
  if (diffDays >= 30) return `${Math.floor(diffDays / 30)} month${diffDays >= 60 ? "s" : ""} ago`;
  if (diffDays >= 1) return `${diffDays} day${diffDays > 1 ? "s" : ""} ago`;
  const diffHours = Math.floor(diffMs / (1000 * 60 * 60));
  if (diffHours >= 1) return `${diffHours} hour${diffHours > 1 ? "s" : ""} ago`;
  return "Just now";
}

export function WishesWallSection({
  micrositeId,
  wishes,
  wishesPreview,
  accessCode,
}: Readonly<{
  micrositeId: number;
  wishes: ApiWish[];
  wishesPreview: ApiListPreview<ApiWish>;
  accessCode?: string;
}>) {
  const [authorName, setAuthorName] = useState("");
  const [content, setContent] = useState("");
  const [status, setStatus] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLoading(true);
    setStatus(null);
    try {
      await submitWish({
        microsite_id: micrositeId,
        author_name: authorName.trim(),
        content: content.trim(),
        access_code: accessCode,
      });
      setAuthorName("");
      setContent("");
      setStatus("Your wish has been submitted for approval.");
    } catch (err) {
      setStatus(err instanceof Error ? err.message : "Failed to submit wish");
    } finally {
      setLoading(false);
    }
  }

  return (
    <SectionWrapper id="wishes" className="bg-[var(--surface)]">
      <div className="max-w-5xl mx-auto space-y-10">
        <h2 className="text-3xl md:text-5xl text-center font-serif text-white/90 uppercase tracking-widest">
          Wishes Wall
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-10">
          <div className="space-y-4">
            {wishes.length === 0 ? (
              <p className="text-white/60">No approved wishes yet. Be the first to leave one.</p>
            ) : (
              <AnimatePresence initial={false}>
                {wishes.map((wish, idx) => {
                  return (
                    <motion.article
                      key={`${wish.id}-approved`}
                      layout
                      className="border border-[rgba(212,175,55,0.25)] rounded-xl p-5 bg-[var(--card)] shadow-[0_0_20px_rgba(212,175,55,0.1)]"
                      initial={{ opacity: 0, y: 30, scale: 0.96 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      exit={{ opacity: 0, y: -20, scale: 0.96 }}
                      viewport={{ once: true }}
                      transition={{ duration: 0.55, delay: idx * 0.04 }}
                    >
                      <div className="flex items-start justify-between gap-3">
                        <h3 className="text-white font-medium">{wish.author_name}</h3>
                      </div>
                      <p className="text-gray-300 mt-3 leading-relaxed italic">&quot;{wish.content}&quot;</p>
                      <p className="text-xs uppercase tracking-[0.15em] text-[rgba(212,175,55,0.85)] mt-4">
                        {relativeTimeLabel(wish.created_at)}
                      </p>
                    </motion.article>
                  );
                })}
              </AnimatePresence>
            )}
          </div>
          <form onSubmit={handleSubmit} className="space-y-4 border border-[var(--border)] rounded-xl p-5 bg-[var(--card)]">
            <h3 className="text-lg font-medium text-white">Leave a Wish</h3>
            <input
              value={authorName}
              onChange={(e) => setAuthorName(e.target.value)}
              className="w-full rounded-md bg-[var(--surface)] border border-white/20 px-3 py-2 text-white"
              placeholder="Your name"
              required
            />
            <textarea
              value={content}
              onChange={(e) => setContent(e.target.value)}
              className="w-full rounded-md bg-[var(--surface)] border border-white/20 px-3 py-2 text-white min-h-28"
              placeholder="Write your wishes"
              required
            />
            <Button type="submit" disabled={loading}>
              {loading ? "Submitting..." : "Submit Wish"}
            </Button>
            {status ? <p className="text-sm text-white/70">{status}</p> : null}
            {wishesPreview.is_partial ? (
              <p className="text-xs uppercase tracking-[0.14em] text-white/45">
                Showing {wishesPreview.returned} of {wishesPreview.total} approved wishes.
              </p>
            ) : null}
          </form>
        </div>
      </div>
    </SectionWrapper>
  );
}
