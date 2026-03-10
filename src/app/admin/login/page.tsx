'use client';

import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";

import { Button } from "@/components/ui/Button";
import { adminLogin } from "@/lib/adminClient";

export default function AdminLoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [status, setStatus] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLoading(true);
    setStatus(null);
    try {
      await adminLogin(email, password);
      const nextPath =
        typeof window !== "undefined"
          ? new URLSearchParams(window.location.search).get("next")
          : null;
      router.push(nextPath || "/admin/sudharshan-weds-renusree/dashboard");
    } catch (err) {
      setStatus(err instanceof Error ? err.message : "Login failed");
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="min-h-screen bg-black text-white flex items-center justify-center px-6">
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-md space-y-4 border border-white/10 rounded-xl p-6 bg-zinc-900/40"
      >
        <h1 className="text-3xl font-serif">Admin Login</h1>
        <input
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          className="w-full rounded-md bg-zinc-950 border border-white/20 px-3 py-2 text-white"
          placeholder="Email"
          required
        />
        <input
          type="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          className="w-full rounded-md bg-zinc-950 border border-white/20 px-3 py-2 text-white"
          placeholder="Password"
          required
        />
        <Button type="submit" disabled={loading} className="w-full justify-center">
          {loading ? "Signing in..." : "Sign in"}
        </Button>
        <div className="flex items-center justify-between text-xs text-white/70">
          <Link href="/admin/forgot-password" className="underline">Forgot password?</Link>
        </div>
        {status ? <p className="text-sm text-white/70">{status}</p> : null}
      </form>
    </main>
  );
}
