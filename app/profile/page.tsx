"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";

const FIELDS = [
  { key: "nickname", label: "NICKNAME", ph: "What friends call you" },
  { key: "department", label: "DEPARTMENT", ph: "B.Tech Mechanical Engineering" },
  { key: "university_year", label: "UNIVERSITY YEAR", opts: ["Year 1", "Year 2", "Year 3", "Year 4", "Graduated"] },
  { key: "instagram", label: "INSTAGRAM (OPTIONAL)", ph: "@yourhandle" },
  { key: "bio", label: "SHORT BIO", area: true, ph: "A few lines about you…" },
];

export default function Profile() {
  const router = useRouter();
  const [uid, setUid] = useState("");
  const [email, setEmail] = useState("");
  const [saved, setSaved] = useState(false);
  const [edit, setEdit] = useState<string | null>(null);
  const [draft, setDraft] = useState("");
  const [saving, setSaving] = useState<string | null>(null);
  const [up, setUp] = useState(false);
  const [form, setForm] = useState<any>({ full_name: "", nickname: "", birthday: "", department: "", university_year: "Year 1", instagram: "", bio: "", avatar_url: "" });
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const [setup, setSetup] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setSetup(new URLSearchParams(window.location.search).get("setup") === "1");
    (async () => {
      const s = createClient();
      const { data: { user } } = await s.auth.getUser();
      if (!user) { router.replace("/auth"); return; }
      setUid(user.id);
      setEmail(user.email || "");
      const { data } = await s.from("profiles").select("*").eq("id", user.id).maybeSingle();
      if (data) {
        setForm((f: any) => ({ ...f, ...data }));
        if (data.full_name) setSaved(true);
      }
      setLoading(false);
    })();
  }, [router]);

  const set = (k: string, v: string) => setForm((f: any) => ({ ...f, [k]: v }));

  async function uploadPhoto(e: any) {
    const file = e.target.files?.[0];
    if (!file || !uid) return;
    setUp(true);
    setMsg("");
    const s = createClient();
    const path = `${uid}-${Date.now()}.${file.name.split(".").pop() || "jpg"}`;
    const { error } = await s.storage.from("avatars").upload(path, file, { upsert: true });
    if (error) { setUp(false); setMsg("Upload failed: " + error.message); return; }
    const { data: pub } = s.storage.from("avatars").getPublicUrl(path);
    set("avatar_url", pub.publicUrl);
    if (saved) {
      await s.from("profiles").update({ avatar_url: pub.publicUrl }).eq("id", uid);
      setMsg("Photo updated.");
    }
    setUp(false);
  }

  async function saveAll(e: any) {
    e.preventDefault();
    setBusy(true);
    setMsg("");
    const s = createClient();
    const { error } = await s.from("profiles").upsert({
      id: uid, full_name: form.full_name, nickname: form.nickname, birthday: form.birthday || null,
      department: form.department, university_year: form.university_year, instagram: form.instagram, bio: form.bio, avatar_url: form.avatar_url || null,
    });
    setBusy(false);
    if (error) { setMsg(error.message); return; }
    setSaved(true);
    router.push(setup ? "/onboarding" : "/dashboard");
  }

  async function saveOne(key: string) {
    setSaving(key);
    setMsg("");
    const s = createClient();
    const { error } = await s.from("profiles").update({ [key]: draft }).eq("id", uid);
    setSaving(null);
    if (error) { setMsg(error.message); return; }
    set(key, draft);
    setEdit(null);
    setMsg("Saved.");
  }

  if (loading) return <main className="min-h-screen grid place-items-center muted">loading profile…</main>;

  if (!saved) {
    return (
      <main className="min-h-screen max-w-2xl mx-auto px-5 py-10">
        <h1 className="hand text-5xl mt-4">a little about you.</h1>
        <p className="muted text-sm mt-3 mb-8">Fill this once—afterwards you can edit each field separately anytime.</p>
        <form onSubmit={saveAll} className="card p-6 sm:p-8 space-y-4">
          <div className="flex items-center gap-4 pb-2">
            {form.avatar_url ? <img src={form.avatar_url} alt="Profile" className="w-16 h-16 rounded-full object-cover border" /> : <div className="w-16 h-16 rounded-full bg-[#55a9d1]/15 text-[#55a9d1] grid place-items-center text-xl font-semibold">{(form.full_name || "U")[0].toUpperCase()}</div>}
            <label className="text-xs cursor-pointer underline">{up ? "uploading…" : "upload profile picture ↗"}<input type="file" accept="image/*" className="hidden" onChange={uploadPhoto} /></label>
          </div>
          <label className="block text-xs">FULL NAME<input required className="field mt-2" value={form.full_name || ""} onChange={(e) => set("full_name", e.target.value)} /></label>
          <label className="block text-xs">NICKNAME<input className="field mt-2" value={form.nickname || ""} onChange={(e) => set("nickname", e.target.value)} /></label>
          <label className="block text-xs">BIRTHDAY<input type="date" className="field mt-2" value={form.birthday || ""} onChange={(e) => set("birthday", e.target.value)} /></label>
          <label className="block text-xs">DEPARTMENT<input className="field mt-2" placeholder="B.Tech Mechanical Engineering" value={form.department || ""} onChange={(e) => set("department", e.target.value)} /></label>
          <label className="block text-xs">UNIVERSITY YEAR<select className="field mt-2" value={form.university_year || "Year 1"} onChange={(e) => set("university_year", e.target.value)}>{["Year 1", "Year 2", "Year 3", "Year 4", "Graduated"].map((x) => <option key={x}>{x}</option>)}</select></label>
          <label className="block text-xs">INSTAGRAM <span className="muted">(optional)</span><input className="field mt-2" placeholder="@yourhandle" value={form.instagram || ""} onChange={(e) => set("instagram", e.target.value)} /></label>
          <label className="block text-xs">SHORT BIO<textarea className="field mt-2" rows={3} value={form.bio || ""} onChange={(e) => set("bio", e.target.value)} /></label>
          <button disabled={busy || up} className="ink-button w-full">{busy ? "saving…" : "continue to quiz ↗"}</button>
          {msg && <p className="text-sm text-red-600">{msg}</p>}
        </form>
      </main>
    );
  }

  return (
    <main className="min-h-screen max-w-2xl mx-auto px-5 py-10">
      <Link href="/dashboard" className="text-xs muted">← dashboard</Link>
      <h1 className="hand text-5xl mt-8">your profile.</h1>
      <p className="muted text-sm mt-2 mb-8">Tap edit on any field to update just that section.</p>
      {msg && <p className="text-sm text-[#568e70] mb-4 font-medium">{msg}</p>}
      <div className="space-y-3">
        <div className="card p-5 flex items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            {form.avatar_url ? <img src={form.avatar_url} alt="Profile" className="w-16 h-16 rounded-full object-cover border" /> : <div className="w-16 h-16 rounded-full bg-[#55a9d1]/15 text-[#55a9d1] grid place-items-center text-xl font-semibold">{(form.full_name || "U")[0].toUpperCase()}</div>}
            <div><div className="text-xs muted">PROFILE PICTURE</div><div className="text-sm mt-0.5">{form.avatar_url ? "Photo uploaded" : "No photo yet"}</div></div>
          </div>
          <label className="text-xs underline cursor-pointer">{up ? "uploading…" : "change photo ↗"}<input type="file" accept="image/*" className="hidden" onChange={uploadPhoto} /></label>
        </div>
        <div className="card p-5"><div className="flex justify-between"><span className="text-xs muted">UNIVERSITY EMAIL</span><span className="text-[11px] muted">permanent · locked</span></div><p className="text-sm font-medium mt-1">{email}</p></div>
        <div className="card p-5"><div className="flex justify-between"><span className="text-xs muted">FULL NAME</span><span className="text-[11px] muted">locked</span></div><p className="text-sm font-medium mt-1">{form.full_name}</p></div>
        {form.birthday && <div className="card p-5"><div className="flex justify-between"><span className="text-xs muted">BIRTHDAY</span><span className="text-[11px] muted">locked</span></div><p className="text-sm font-medium mt-1">{form.birthday}</p></div>}
        {FIELDS.map((f) => (
          <div key={f.key} className="card p-5">
            <div className="flex justify-between"><span className="text-xs muted">{f.label}</span>{edit !== f.key && <button type="button" onClick={() => { setEdit(f.key); setDraft(form[f.key] || ""); setMsg(""); }} className="text-xs underline">edit</button>}</div>
            {edit !== f.key ? <p className="text-sm mt-1.5">{form[f.key] || <span className="muted italic">Not set</span>}</p> : (
              <div className="mt-3 space-y-3">
                {f.opts ? <select className="field" value={draft || "Year 1"} onChange={(e) => setDraft(e.target.value)}>{f.opts.map((o) => <option key={o}>{o}</option>)}</select> : f.area ? <textarea className="field" rows={3} placeholder={f.ph} value={draft} onChange={(e) => setDraft(e.target.value)} /> : <input className="field" placeholder={f.ph} value={draft} onChange={(e) => setDraft(e.target.value)} />}
                <div className="flex gap-3">
                  <button type="button" disabled={saving === f.key} onClick={() => saveOne(f.key)} className="ink-button text-xs py-2 px-4">{saving === f.key ? "saving…" : "save"}</button>
                  <button type="button" onClick={() => setEdit(null)} className="text-xs muted underline">cancel</button>
                </div>
              </div>
            )}
          </div>
        ))}
      </div>
    </main>
  );
}
