'use client';

import { type FormEvent, useEffect, useRef, useState } from "react";
import { LogOut, UserCircle2, X } from "lucide-react";

import { Button } from "@/components/ui/Button";

type PortalSettingsMenuProps = {
  onChangePassword: (currentPassword: string, newPassword: string) => Promise<string | void>;
  onLogout: () => Promise<void> | void;
};

export function PortalSettingsMenu({ onChangePassword, onLogout }: PortalSettingsMenuProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [status, setStatus] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    function handlePointerDown(event: MouseEvent) {
      if (!containerRef.current?.contains(event.target as Node)) {
        setIsOpen(false);
      }
    }

    document.addEventListener("mousedown", handlePointerDown);
    return () => document.removeEventListener("mousedown", handlePointerDown);
  }, []);

  function resetForm() {
    setCurrentPassword("");
    setNewPassword("");
    setConfirmPassword("");
    setStatus(null);
    setIsSaving(false);
  }

  function openModal() {
    setIsOpen(false);
    setIsModalOpen(true);
    resetForm();
  }

  async function handleLogoutClick() {
    setIsOpen(false);
    await onLogout();
  }

  function closeModal() {
    setIsModalOpen(false);
    resetForm();
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (newPassword !== confirmPassword) {
      setStatus("New passwords do not match.");
      return;
    }

    setIsSaving(true);
    setStatus(null);
    try {
      const detail = await onChangePassword(currentPassword, newPassword);
      setStatus(detail || "Password updated successfully.");
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
    } catch (err) {
      setStatus(err instanceof Error ? err.message : "Failed to change password");
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <>
      <div ref={containerRef} className="relative">
        <button
          type="button"
          onClick={() => setIsOpen((current) => !current)}
          aria-label="Account menu"
          className="inline-flex h-11 w-11 items-center justify-center rounded-full border border-[rgba(212,175,55,0.45)] bg-black/30 text-white transition hover:bg-[rgba(212,175,55,0.12)]"
        >
          <UserCircle2 size={20} />
        </button>
        {isOpen ? (
          <div className="absolute right-0 top-14 z-30 min-w-48 rounded-xl border border-white/10 bg-[var(--card)] p-2 shadow-[0_18px_40px_rgba(0,0,0,0.38)]">
            <button
              type="button"
              onClick={openModal}
              className="w-full rounded-lg px-3 py-2 text-left text-sm text-white/85 transition hover:bg-white/8"
            >
              Change password
            </button>
            <button
              type="button"
              onClick={() => void handleLogoutClick()}
              className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm text-white/85 transition hover:bg-white/8"
            >
              <LogOut size={15} />
              <span>Logout</span>
            </button>
          </div>
        ) : null}
      </div>

      {isModalOpen ? (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/70 px-4">
          <div className="w-full max-w-md rounded-2xl border border-white/10 bg-[var(--card)] p-6 shadow-[0_24px_60px_rgba(0,0,0,0.5)]">
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-xs uppercase tracking-[0.16em] text-white/45">Settings</p>
                <h2 className="mt-1 text-2xl font-serif text-white">Change Password</h2>
              </div>
              <button
                type="button"
                onClick={closeModal}
                aria-label="Close"
                className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-white/10 text-white/75 transition hover:bg-white/8"
              >
                <X size={16} />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="mt-6 space-y-4">
              <input
                type="password"
                value={currentPassword}
                onChange={(event) => setCurrentPassword(event.target.value)}
                placeholder="Current password"
                minLength={8}
                required
                className="w-full rounded-md bg-[var(--surface)] border border-white/20 px-3 py-2 text-white"
              />
              <input
                type="password"
                value={newPassword}
                onChange={(event) => setNewPassword(event.target.value)}
                placeholder="New password"
                minLength={8}
                required
                className="w-full rounded-md bg-[var(--surface)] border border-white/20 px-3 py-2 text-white"
              />
              <input
                type="password"
                value={confirmPassword}
                onChange={(event) => setConfirmPassword(event.target.value)}
                placeholder="Confirm new password"
                minLength={8}
                required
                className="w-full rounded-md bg-[var(--surface)] border border-white/20 px-3 py-2 text-white"
              />
              {status ? <p className="text-sm text-white/70">{status}</p> : null}
              <div className="flex justify-end gap-3">
                <Button type="button" variant="outline" onClick={closeModal}>
                  Cancel
                </Button>
                <Button type="submit" disabled={isSaving}>
                  {isSaving ? "Saving..." : "Update Password"}
                </Button>
              </div>
            </form>
          </div>
        </div>
      ) : null}
    </>
  );
}
