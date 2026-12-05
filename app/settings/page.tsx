"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

export default function Settings() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [confirmText, setConfirmText] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    (async () => {
      const s = createClient();
      const {
        data: { user },
      } = await s.auth.getUser();
      if (!user) {
        router.replace("/auth");
        return;
      }
      setEmail(user.email || "");
    })();
  }, [router]);

  async function handleDelete() {
    if (confirmText.trim().toUpperCase() !== "DELETE") {
      setError('Please type "DELETE" to confirm.');
      return;
    }

    setBusy(true);
    setError("");

    const res = await fetch("/api/account", { method: "DELETE" });
    const data = await res.json();

    if (!res.ok) {
      setBusy(false);
      setError(data.error || "Could not delete account.");
      return;
    }

    const s = createClient();
    await s.auth.signOut();
    router.replace("/");
  }

  return (
    <main className="min-h-screen max-w-xl mx-auto px-5 py-10">
      <Link href="/dashboard" className="text-xs muted">
        ← dashboard
      </Link>

      <h1 className="hand text-5xl mt-8">settings.</h1>
      <p className="muted text-sm mt-2">Signed in as {email}</p>

      <section className="card p-6 sm:p-8 mt-8 border border-red-200">
        <div className="text-xs font-semibold tracking-widest text-red-600">
          DANGER ZONE
        </div>
        <h2 className="serif text-2xl mt-2">Delete your account</h2>
        <p className="text-sm muted mt-2 leading-6">
          This permanently deletes your profile, quiz answers, matches, and
          account from MIT-WPU Campus Match. This action cannot be undone.
        </p>

        <label className="block text-xs font-semibold mt-6 mb-2">
          TYPE &quot;DELETE&quot; TO CONFIRM
        </label>
        <input
          className="field"
          placeholder="DELETE"
          value={confirmText}
          onChange={(e) => setConfirmText(e.target.value)}
        />

        <button
          disabled={busy || confirmText.trim().toUpperCase() !== "DELETE"}
          onClick={handleDelete}
          className="w-full mt-5 py-3 px-5 rounded-xl bg-red-600 text-white text-sm font-medium disabled:opacity-40"
        >
          {busy ? "deleting account…" : "permanently delete my account"}
        </button>

        {error && <p className="text-sm text-red-600 mt-4">{error}</p>}
      </section>
    </main>
  );
}
