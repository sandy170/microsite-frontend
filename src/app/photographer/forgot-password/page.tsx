'use client';

import { FormEvent, useState } from "react";
import Link from "next/link";

import { Button } from "@/components/ui/Button";
import { requestForgotPassword } from "@/lib/passwordClient";

export default function PhotographerForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [status, setStatus] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLoading(true);
    setStatus(null);
    try {
      const detail = await requestForgotPassword(email);
      setStatus(detail);
    } catch (err) {
      setStatus(err instanceof Error ? err.message : "Failed to request reset");
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="min-h-screen bg-[var(--background)] text-white flex items-center justify-center px-6">
      <form onSubmit={handleSubmit} className="w-full max-w-md space-y-4 border border-[var(--border)] rounded-xl p-6 bg-[var(--card)]">
        <h1 className="text-3xl font-serif">Photographer Forgot Password</h1>
        <p className="text-sm text-white/70">Enter your email to receive a reset link.</p>
        <input
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          className="w-full rounded-md bg-[var(--surface)] border border-white/20 px-3 py-2 text-white"
          placeholder="Email"
          required
        />
        <Button type="submit" disabled={loading} className="w-full justify-center">
          {loading ? "Sending..." : "Send Reset Link"}
        </Button>
        <Link href="/photographer/login" className="text-sm text-white/80 underline">Back to login</Link>
        {status ? <p className="text-sm text-white/70">{status}</p> : null}
      </form>
    </main>
  );
}
