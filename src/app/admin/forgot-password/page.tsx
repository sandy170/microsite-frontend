'use client';

import { FormEvent, useState } from "react";
import Link from "next/link";

import { Button } from "@/components/ui/Button";
import { requestForgotPassword } from "@/lib/passwordClient";

export default function AdminForgotPasswordPage() {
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
    <main className="min-h-screen bg-black text-white flex items-center justify-center px-6">
      <form onSubmit={handleSubmit} className="w-full max-w-md space-y-4 border border-white/10 rounded-xl p-6 bg-zinc-900/40">
        <h1 className="text-3xl font-serif">Admin Forgot Password</h1>
        <p className="text-sm text-white/70">Enter your email to receive a reset link.</p>
        <input
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          className="w-full rounded-md bg-zinc-950 border border-white/20 px-3 py-2 text-white"
          placeholder="Email"
          required
        />
        <Button type="submit" disabled={loading} className="w-full justify-center">
          {loading ? "Sending..." : "Send Reset Link"}
        </Button>
        <Link href="/admin/login" className="text-sm text-white/80 underline">Back to login</Link>
        {status ? <p className="text-sm text-white/70">{status}</p> : null}
      </form>
    </main>
  );
}
