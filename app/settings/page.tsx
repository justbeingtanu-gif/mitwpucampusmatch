"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

export default function Settings() {
  const router = useRouter();
  const [uid, setUid] = useState("");
  const [email, setEmail] = useState("");
  const [usedCount, setUsedCount] = useState(0);
  const [newPass, setNewPass] = useState("");
  const [confirmPass, setConfirmPass] = useState("");
  const [passBusy, setPassBusy] = useState(false);
  const [passMsg, setPassMsg] = useState("");
  const [passErr, setPassErr] = useState("");
  const [confirmText, setConfirmText] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const currentMonth = new Date().toISOString().slice(0, 7);

  useEffect(() => {
    (async () => {
      const s = createClient();
      const { data: { user } } = await s.auth.getUser();
      if (!user) { router.replace("/auth"); return; }
      setUid(user.id);
      setEmail(user.email || "");

      const { data: prof } = await s.from("profiles").select("password_changes_count, password_changes_month").eq("id", user.id).maybeSingle();
      if (prof && prof.password_changes_month === currentMonth) {
        setUsedCount(prof.password_changes_count || 0);
      } else {
        setUsedCount(0);
      }
    })();
  }, [router, currentMonth]);

  async function handlePasswordChange(e: any) {
    e.preventDefault();
    setPassMsg("");
    setPassErr("");

    if (usedCount >= 2) {
      setPassErr("Monthly limit reached: You can only change your password twice a month.");
      return;
    }
    if (newPass.length < 6) {
      setPassErr("New password must be at least 6 characters.");
      return;
    }
    if (newPass !== confirmPass) {
      setPassErr("Passwords do not match.");
      return;
    }

    setPassBusy(true);
    const s = createClient();
    const { error: authErr } = await s.auth.updateUser({ password: newPass });
    if (authErr) {
      setPassBusy(false);
      setPassErr(authErr.message);
      return;
    }

    const nextCount = usedCount + 1;
    await s.from("profiles").update({ password_changes_count: nextCount, password_changes_month: currentMonth }).eq("id", uid);

    setUsedCount(nextCount);
    setNewPass("");
    setConfirmPass("");
    setPassBusy(false);
    setPassMsg(`Password updated! (${2 - nextCount} change${2 - nextCount === 1 ? "" : "s"} left this month)`);
  }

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

  const remaining = Math.max(0, 2 - usedCount);

  return (
    <main className="min-h-screen max-w-xl mx-auto px-5 py-10 space-y-6">
      <div>
        <Link href="/dashboard" className="text-xs muted">← dashboard</Link>
        <h1 className="hand text-5xl mt-8">settings.</h1>
        <p className="muted text-sm mt-2">Signed in as {email}</p>
      </div>

      <section className="card p-6 sm:p-8">
        <div className="flex justify-between items-center">
          <span className="text-xs font-semibold tracking-widest text-[#55a9d1]">SECURITY</span>
          <span className="text-xs muted">{remaining} of 2 changes left this month</span>
        </div>
        <h2 className="serif text-2xl mt-2">Change password</h2>
        <p className="text-sm muted mt-1 leading-6">
          You can update your password up to <strong>2 times per calendar month</strong>.
        </p>

        <form onSubmit={handlePasswordChange} className="mt-5 space-y-4">
          <label className="block text-xs font-semibold">
            NEW PASSWORD
            <input type="password" disabled={remaining === 0} className="field mt-2" placeholder="min. 6 characters" value={newPass} onChange={(e) => setNewPass(e.target.value)} />
          </label>
          <label className="block text-xs font-semibold">
            CONFIRM NEW PASSWORD
            <input type="password" disabled={remaining === 0} className="field mt-2" placeholder="re-enter new password" value={confirmPass} onChange={(e) => setConfirmPass(e.target.value)} />
          </label>
          <button disabled={passBusy || remaining === 0} className="ink-button w-full disabled:opacity-40">
            {remaining === 0 ? "monthly limit reached (0 left)" : passBusy ? "updating…" : "update password ↗"}
          </button>
          {passMsg && <p className="text-sm text-[#568e70]">{passMsg}</p>}
          {passErr && <p className="text-sm text-red-600">{passErr}</p>}
        </form>
      </section>

      <section className="card p-6 sm:p-8 border border-red-200">
        <div className="text-xs font-semibold tracking-widest text-red-600">DANGER ZONE</div>
        <h2 className="serif text-2xl mt-2">Delete your account</h2>
        <p className="text-sm muted mt-2 leading-6">
          This permanently deletes your profile, quiz answers, matches, and account from MIT-WPU Campus Match.
        </p>
        <label className="block text-xs font-semibold mt-6 mb-2">TYPE &quot;DELETE&quot; TO CONFIRM</label>
        <input className="field" placeholder="DELETE" value={confirmText} onChange={(e) => setConfirmText(e.target.value)} />
        <button disabled={busy || confirmText.trim().toUpperCase() !== "DELETE"} onClick={handleDelete} className="w-full mt-5 py-3 px-5 rounded-xl bg-red-600 text-white text-sm font-medium disabled:opacity-40">
          {busy ? "deleting account…" : "permanently delete my account"}
        </button>
        {error && <p className="text-sm text-red-600 mt-4">{error}</p>}
      </section>
    </main>
  );
}
