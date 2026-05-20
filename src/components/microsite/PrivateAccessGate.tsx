'use client';

import { FormEvent, useState } from "react";

import { Button } from "@/components/ui/Button";

export function PrivateAccessGate({
  error,
  onUnlock,
}: Readonly<{
  error?: string | null;
  onUnlock: (code: string) => void;
}>) {
  const [input, setInput] = useState("");

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    onUnlock(input.trim());
  }

  return (
    <main className="min-h-screen bg-black text-white flex items-center justify-center px-6">
      <form
        onSubmit={onSubmit}
        className="w-full max-w-md space-y-4 border border-white/10 rounded-xl p-6 bg-zinc-900/40"
      >
        <h1 className="text-3xl font-serif">Private Wedding Site</h1>
        <p className="text-white/70 text-sm">Enter the wedding access code to unlock this microsite.</p>
        <p className="text-white/50 text-sm">
          Use the code from your invitation. If it does not unlock, check spacing and capitalization, then ask the couple or photographer for the latest code.
        </p>
        <input
          value={input}
          onChange={(event) => setInput(event.target.value)}
          placeholder="Access code"
          autoComplete="one-time-code"
          inputMode="text"
          aria-describedby={error ? "private-access-error" : undefined}
          className="w-full rounded-md bg-zinc-950 border border-white/20 px-3 py-2 text-white"
          required
        />
        <Button type="submit" className="w-full justify-center">
          Unlock
        </Button>
        {error ? (
          <p id="private-access-error" role="alert" className="text-sm text-red-300">
            Unable to unlock the microsite. {error} Re-enter the code exactly as shared, or request a fresh invite if this one expired.
          </p>
        ) : null}
      </form>
    </main>
  );
}
