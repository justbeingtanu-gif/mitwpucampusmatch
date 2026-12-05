"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";

export default function Profile() {
  const router = useRouter();
  const [userId, setUserId] = useState("");
  const [lockedName, setLockedName] = useState(false);
  const [lockedBirthday, setLockedBirthday] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [form, setForm] = useState<any>({
    full_name: "",
    nickname: "",
    birthday: "",
    department: "",
    university_year: "Year 1",
    instagram: "",
    bio: "",
    avatar_url: "",
  });
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [setup, setSetup] = useState(false);

  useEffect(() => {
    setSetup(new URLSearchParams(window.location.search).get("setup") === "1");
    (async () => {
      const s = createClient();
      const {
        data: { user },
      } = await s.auth.getUser();
      if (!user) {
        router.replace("/auth");
        return;
      }
      setUserId(user.id);
      const { data } = await s
        .from("profiles")
        .select("*")
        .eq("id", user.id)
        .maybeSingle();
      if (data) {
        setForm((f: any) => ({ ...f, ...data }));
        if (data.full_name) setLockedName(true);
        if (data.birthday) setLockedBirthday(true);
      }
    })();
  }, [router]);

  function set(k: string, v: string) {
    setForm((f: any) => ({ ...f, [k]: v }));
  }

  async function handlePhotoUpload(e: any) {
    const file = e.target.files?.[0];
    if (!file || !userId) return;
    setUploading(true);
    setMessage("");
    const s = createClient();
    const ext = file.name.split(".").pop() || "jpg";
    const path = `${userId}-${Date.now()}.${ext}`;
    const { error } = await s.storage.from("avatars").upload(path, file, {
      upsert: true,
    });
    if (error) {
      setUploading(false);
      setMessage("Photo upload failed: " + error.message);
      return;
    }
    const { data: pub } = s.storage.from("avatars").getPublicUrl(path);
    set("avatar_url", pub.publicUrl);
    setUploading(false);
  }

  async function save(e: any) {
    e.preventDefault();
    setBusy(true);
    setMessage("");
    const s = createClient();
    const { error } = await s.from("profiles").upsert({
      id: userId,
      full_name: form.full_name,
      nickname: form.nickname,
      birthday: form.birthday || null,
      department: form.department,
      university_year: form.university_year,
      instagram: form.instagram,
      bio: form.bio,
      avatar_url: form.avatar_url || null,
    });
    setBusy(false);
    if (error) {
      setMessage(error.message);
      return;
    }
    router.push(setup ? "/onboarding" : "/dashboard");
  }

  return (
    <main className="min-h-screen max-w-2xl mx-auto px-5 py-10">
      <Link href="/dashboard" className="text-xs muted">
        ← dashboard
      </Link>
      <h1 className="hand text-5xl mt-8">a little about you.</h1>
      <p className="muted text-sm mt-3 mb-8">
        Just enough to help your campus people find you.
      </p>
      <form onSubmit={save} className="card p-6 sm:p-8 space-y-4">
        <div className="flex items-center gap-4 pb-2">
          {form.avatar_url ? (
            <img
              src={form.avatar_url}
              alt="Profile preview"
              className="w-16 h-16 rounded-full object-cover border"
            />
          ) : (
            <div className="w-16 h-16 rounded-full bg-[#55a9d1]/15 text-[#55a9d1] grid place-items-center text-xl font-semibold">
              {(form.full_name || "U")[0].toUpperCase()}
            </div>
          )}
          <label className="text-xs cursor-pointer underline">
            {uploading ? "uploading photo…" : "upload profile picture ↗"}
            <input
              type="file"
              accept="image/*"
              className="hidden"
              onChange={handlePhotoUpload}
            />
          </label>
        </div>

        <label className="block text-xs">
          FULL NAME
          <input
            required
            readOnly={lockedName}
            className="field mt-2"
            value={form.full_name || ""}
            onChange={(e) => set("full_name", e.target.value)}
          />
        </label>
        <label className="block text-xs">
          NICKNAME
          <input
            className="field mt-2"
            value={form.nickname || ""}
            onChange={(e) => set("nickname", e.target.value)}
          />
        </label>
        <label className="block text-xs">
          BIRTHDAY
          <input
            type="date"
            readOnly={lockedBirthday}
            className="field mt-2"
            value={form.birthday || ""}
            onChange={(e) => set("birthday", e.target.value)}
          />
        </label>
        <label className="block text-xs">
          DEPARTMENT
          <input
            className="field mt-2"
            placeholder="B.Tech Mechanical Engineering"
            value={form.department || ""}
            onChange={(e) => set("department", e.target.value)}
          />
        </label>
        <label className="block text-xs">
          UNIVERSITY YEAR
          <select
            className="field mt-2"
            value={form.university_year || "Year 1"}
            onChange={(e) => set("university_year", e.target.value)}
          >
            {["Year 1", "Year 2", "Year 3", "Year 4", "Graduated"].map((x) => (
              <option key={x}>{x}</option>
            ))}
          </select>
        </label>
        <label className="block text-xs">
          INSTAGRAM HANDLE <span className="muted">(optional)</span>
          <input
            className="field mt-2"
            placeholder="@yourhandle"
            value={form.instagram || ""}
            onChange={(e) => set("instagram", e.target.value)}
          />
        </label>
        <label className="block text-xs">
          A SHORT BIO
          <textarea
            className="field mt-2"
            rows={3}
            value={form.bio || ""}
            onChange={(e) => set("bio", e.target.value)}
          />
        </label>
        <button disabled={busy || uploading} className="ink-button w-full">
          {busy ? "saving…" : "save profile ↗"}
        </button>
        {message && <p className="text-sm text-red-600">{message}</p>}
      </form>
    </main>
  );
}
