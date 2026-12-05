"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";

const EDITABLE_FIELDS = [
  { key: "nickname", label: "NICKNAME", placeholder: "What friends call you" },
  {
    key: "department",
    label: "DEPARTMENT",
    placeholder: "B.Tech Mechanical Engineering",
  },
  {
    key: "university_year",
    label: "UNIVERSITY YEAR",
    options: ["Year 1", "Year 2", "Year 3", "Year 4", "Graduated"],
  },
  {
    key: "instagram",
    label: "INSTAGRAM HANDLE (OPTIONAL)",
    placeholder: "@yourhandle",
  },
  {
    key: "bio",
    label: "SHORT BIO",
    textarea: true,
    placeholder: "A few lines about you…",
  },
];

export default function Profile() {
  const router = useRouter();
  const [userId, setUserId] = useState("");
  const [email, setEmail] = useState("");
  const [hasSavedProfile, setHasSavedProfile] = useState(false);
  const [editingKey, setEditingKey] = useState<string | null>(null);
  const [draftValue, setDraftValue] = useState("");
  const [savingKey, setSavingKey] = useState<string | null>(null);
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
  const [loading, setLoading] = useState(true);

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
      setEmail(user.email || "");
      const { data } = await s
        .from("profiles")
        .select("*")
        .eq("id", user.id)
        .maybeSingle();
      if (data) {
        setForm((f: any) => ({ ...f, ...data }));
        if (data.full_name) setHasSavedProfile(true);
      }
      setLoading(false);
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
    const newUrl = pub.publicUrl;
    set("avatar_url", newUrl);

    if (hasSavedProfile) {
      await s.from("profiles").update({ avatar_url: newUrl }).eq("id", userId);
      setMessage("Profile photo updated.");
    }
    setUploading(false);
  }

  async function saveInitialSetup(e: any) {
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
    setHasSavedProfile(true);
    router.push(setup ? "/onboarding" : "/dashboard");
  }

  async function saveSingleField(key: string) {
    setSavingKey(key);
    setMessage("");
    const s = createClient();
    const { error } = await s
      .from("profiles")
      .update({ [key]: draftValue })
      .eq("id", userId);
    setSavingKey(null);
    if (error) {
      setMessage(error.message);
      return;
    }
    set(key, draftValue);
    setEditingKey(null);
    setMessage("Saved.");
  }

  if (loading)
    return (
      <main className="min-h-screen grid place-items-center muted">
        loading profile…
      </main>
    );

  if (!hasSavedProfile) {
    return (
      <main className="min-h-screen max-w-2xl mx-auto px-5 py-10">
        <h1 className="hand text-5xl mt-4">a little about you.</h1>
        <p className="muted text-sm mt-3 mb-8">
          Fill this in once—afterwards you can edit any detail individually
          anytime.
        </p>
        <form onSubmit={saveInitialSetup} className="card p-6 sm:p-8 space-y-4">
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
              {["Year 1", "Year 2", "Year 3", "Year 4", "Graduated"].map(
                (x) => (
                  <option key={x}>{x}</option>
                )
              )}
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
            {busy ? "saving…" : "continue to quiz ↗"}
          </button>
          {message && <p className="text-sm text-red-600">{message}</p>}
        </form>
      </main>
    );
  }

  return (
    <main className="min-h-screen max-w-2xl mx-auto px-5 py-10">
      <Link href="/dashboard" className="text-xs muted">
        ← dashboard
      </Link>
      <h1 className="hand text-5xl mt-8">your profile.</h1>
      <p className="muted text-sm mt-2 mb-8">
        Tap edit on any individual field to update just that section.
      </p>

      {message && (
        <p className="text-sm text-[#568e70] mb-4 font-medium">{message}</p>
      )}

      <div className="space-y-3">
        <div className="card p-5 flex items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            {form.avatar_url ? (
              <img
                src={form.avatar_url}
                alt="Profile"
                className="w-16 h-16 rounded-full object-cover border"
              />
            ) : (
              <div className="w-16 h-16 rounded-full bg-[#55a9d1]/15 text-[#55a9d1] grid place-items-center text-xl font-semibold">
                {(form.full_name || "U")[0].toUpperCase()}
              </div>
            )}
            <div>
              <div className="text-xs muted">PROFILE PICTURE</div>
              <div className="text-sm mt-0.5">
                {form.avatar_url ? "Photo uploaded" : "No photo yet"}
              </div>
            </div>
          </div>
          <label className="text-xs underline cursor-pointer">
            {uploading ? "uploading…" : "change photo ↗"}
            <input
              type="file"
              accept="image/*"
              className="hidden"
              onChange={handlePhotoUpload}
            />
          </label>
        </div>

        <div className="card p-5">
Use code with caution.
UNIVERSITY EMAIL
permanent · locked
{email}
FULL NAME
locked
{form.full_name}
{form.birthday && (


BIRTHDAY
locked
{form.birthday}
)}
{EDITABLE_FIELDS.map((field) => {
const isEditing = editingKey === field.key;
return (


{field.label}
{!isEditing && (
<button
type="button"
onClick={() => {
setEditingKey(field.key);
setDraftValue(form[field.key] || "");
setMessage("");
}}
className="text-xs underline"
>
edit

)}
{!isEditing ? (
{form[field.key] || (
)}
) : (

{field.options ? (
<select
className="field"
value={draftValue || "Year 1"}
onChange={(e) => setDraftValue(e.target.value)}
>
{field.options.map((opt) => (
{opt}
))}

) : field.textarea ? (
<textarea
className="field"
rows={3}
placeholder={field.placeholder}
value={draftValue}
onChange={(e) => setDraftValue(e.target.value)}
/>
) : (
<input
className="field"
placeholder={field.placeholder}
value={draftValue}
onChange={(e) => setDraftValue(e.target.value)}
/>
)}
<button
type="button"
disabled={savingKey === field.key}
onClick={() => saveSingleField(field.key)}
className="ink-button text-xs py-2 px-4"
>
{savingKey === field.key ? "saving…" : "save"}

<button
type="button"
onClick={() => setEditingKey(null)}
className="text-xs muted underline"
>
cancel



)}

);
})}


);
}