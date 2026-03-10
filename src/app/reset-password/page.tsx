'use client';

import { Suspense } from "react";
import { FormEvent, useMemo, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";

import { Button } from "@/components/ui/Button";
import { submitResetPassword } from "@/lib/passwordClient";

function ResetPasswordForm() {
  const searchParams = useSearchParams();
  const token = useMemo(() => searchParams.get("token") || "", [searchParams]);
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [status, setStatus] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!token) {
      setStatus("Missing reset token.");
      return;
    }
    if (password !== confirmPassword) {
      setStatus("Passwords do not match.");
      return;
    }
    setLoading(true);
    setStatus(null);
    try {
      const detail = await submitResetPassword(token, password);
      setStatus(detail);
      setPassword("");
      setConfirmPassword("");
    } catch (err) {
      setStatus(err instanceof Error ? err.message : "Reset failed");
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="min-h-screen bg-[var(--background)] text-white flex items-center justify-center px-6">
      <form onSubmit={handleSubmit} className="w-full max-w-md space-y-4 border border-[var(--border)] rounded-xl p-6 bg-[var(--card)]">
        <h1 className="text-3xl font-serif">Reset Password</h1>
        <input
          type="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          className="w-full rounded-md bg-[var(--surface)] border border-white/20 px-3 py-2 text-white"
          placeholder="New password"
          minLength={8}
          required
        />
        <input
          type="password"
          value={confirmPassword}
          onChange={(e) => setConfirmPassword(e.target.value)}
          className="w-full rounded-md bg-[var(--surface)] border border-white/20 px-3 py-2 text-white"
          placeholder="Confirm new password"
          minLength={8}
          required
        />
        <Button type="submit" disabled={loading} className="w-full justify-center">
          {loading ? "Updating..." : "Set New Password"}
        </Button>
        <div className="text-xs text-white/60 space-y-1">
          <p><Link href="/admin/login" className="underline">Admin Login</Link> | <Link href="/photographer/login" className="underline">Photographer Login</Link> | <Link href="/couple/login" className="underline">Couple Login</Link></p>
        </div>
        {status ? <p className="text-sm text-white/70">{status}</p> : null}
      </form>
    </main>
  );
}

export default function ResetPasswordPage() {
  return (
    <Suspense
      fallback={
        <main className="min-h-screen bg-[var(--background)] text-white flex items-center justify-center px-6">
          <p className="text-sm text-white/70">Loading reset form...</p>
        </main>
      }
    >
      <ResetPasswordForm />
    </Suspense>
  );
}
