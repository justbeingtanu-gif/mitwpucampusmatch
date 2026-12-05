"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

export default function Dashboard() {
  const router = useRouter();
  const [profile, setProfile] = useState<any>(null);
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(true);
  const [answers, setAnswers] = useState<any[]>([]);

  useEffect(() => {
    (async () => {
      const s = createClient();
      const { data: { user } } = await s.auth.getUser();
      if (!user) { router.replace("/auth"); return; }
      setEmail(user.email || "");
      const { data: p } = await s.from("profiles").select("*").eq("id", user.id).maybeSingle();
      if (!p || !p.full_name) { router.replace("/profile?setup=1"); return; }
      setProfile(p);
      const { data: a } = await s.from("quiz_answers").select("*").eq("user_id", user.id).order("question_id");
      setAnswers(a || []);
      setLoading(false);
    })();
  }, [router]);

  async function logout() {
    const s = createClient();
    await s.auth.signOut();
    router.replace("/");
  }

  if (loading) return <main className="min-h-screen grid place-items-center muted">getting your corner ready…</main>;

  return (
    <main className="min-h-screen max-w-5xl mx-auto px-5 py-8">
      <header className="flex flex-wrap justify-between items-center gap-3">
        <Link href="/" className="font-bold tracking-widest text-xs">FYCM ✳</Link>
        <div className="flex flex-wrap gap-4 text-xs">
          <Link href="/matches">matches</Link>
          <Link href="/chat">chat</Link>
          <Link href="/profile">edit profile</Link>
          <Link href="/settings">settings</Link>
          {profile.is_admin && <Link href="/admin">admin</Link>}
          <button onClick={logout}>log out</button>
        </div>
      </header>

      {/* Main Aesthetic Profile Hero Card */}
      <section className="card p-7 sm:p-10 mt-8">
        <div className="flex flex-col sm:flex-row items-center sm:items-start gap-6 sm:gap-8 text-center sm:text-left">
          {profile.avatar_url ? (
            <img
              src={profile.avatar_url}
              alt={profile.full_name}
              className="w-28 h-28 sm:w-32 sm:h-32 rounded-full object-cover border-2 border-[#55a9d1]/40 shrink-0 shadow-sm"
            />
          ) : (
            <div className="w-28 h-28 sm:w-32 sm:h-32 rounded-full bg-[#55a9d1]/15 text-[#55a9d1] grid place-items-center font-semibold text-4xl shrink-0 border-2 border-[#55a9d1]/30">
              {(profile.full_name || "U")[0].toUpperCase()}
            </div>
          )}

          <div className="flex-1 min-w-0">
            <div className="text-xs tracking-[.2em] uppercase text-[#55a9d1]">your campus corner</div>
            <h1 className="hand text-5xl sm:text-6xl mt-1">
              hey, {profile.nickname || profile.full_name}<span className="text-[#d995cf]">.</span>
            </h1>
            <p className="serif text-xl mt-1">{profile.full_name}</p>

            {profile.bio && (
              <p className="text-sm muted mt-3 max-w-xl leading-6">{profile.bio}</p>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 mt-6 text-left">
              <div className="rounded-xl border px-3.5 py-2.5">
                <div className="text-[10px] tracking-widest muted">DEPARTMENT</div>
                <div className="text-xs font-medium mt-0.5 truncate">{profile.department || "Not set"}</div>
              </div>
              <div className="rounded-xl border px-3.5 py-2.5">
                <div className="text-[10px] tracking-widest muted">YEAR</div>
                <div className="text-xs font-medium mt-0.5">{profile.university_year || "Not set"}</div>
              </div>
              <div className="rounded-xl border px-3.5 py-2.5">
                <div className="text-[10px] tracking-widest muted">BIRTHDAY</div>
                <div className="text-xs font-medium mt-0.5">{profile.birthday || "Not set"}</div>
              </div>
              <div className="rounded-xl border px-3.5 py-2.5">
                <div className="text-[10px] tracking-widest muted">CAMPUS EMAIL</div>
                <div className="text-xs font-medium mt-0.5 truncate">{email}</div>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-center sm:justify-start gap-5 mt-6 text-xs">
              <Link href="/profile" className="underline font-medium">edit profile & photo ↗</Link>
              {profile.instagram && <span className="muted">IG: {profile.instagram}</span>}
            </div>
          </div>
        </div>
      </section>

      {/* Quiz & Matches Cards */}
      <div className="grid md:grid-cols-2 gap-5 mt-6">
        <section className="card p-6 sm:p-7">
          <div className="text-xs tracking-widest muted">YOUR QUIZ</div>
          <h2 className="serif text-2xl mt-2">50 little things about you.</h2>
          <p className="text-sm muted mt-2 leading-6">
            Your answers are saved ({answers.length}/50). Revisit and update them whenever you like.
          </p>
          <Link className="inline-block mt-5 text-sm underline" href="/quiz?retake=1">retake the quiz ↗</Link>
        </section>

        <section className="card p-6 sm:p-7">
          <div className="text-xs tracking-widest muted">MATCHES & CHAT</div>
          <h2 className="serif text-2xl mt-2">Your campus matches.</h2>
          <p className="text-sm muted mt-2 leading-6">
            Check your compatibility matches, accept a match, and unlock live chat.
          </p>
          <div className="flex gap-5 mt-5 text-sm underline">
            <Link href="/matches">view matches ↗</Link>
            <Link href="/chat">open chat ↗</Link>
          </div>
        </section>
      </div>

      {/* Saved Quiz Answers */}
      <section className="mt-10">
        <div className="flex justify-between items-end mb-4">
          <h2 className="serif text-2xl">your answers</h2>
          <span className="text-xs muted">{answers.length}/50 saved</span>
        </div>
        <div className="grid sm:grid-cols-2 gap-3">
          {answers.map((a) => (
            <div key={a.question_id} className="card p-4">
              <span className="text-xs text-[#55a9d1]">QUESTION {a.question_id}</span>
              <p className="text-sm mt-2">{(a.answer || []).join(", ")}</p>
            </div>
          ))}
        </div>
      </section>
    </main>
  );
}
