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
      const {
        data: { user },
      } = await s.auth.getUser();
      if (!user) {
        router.replace("/auth");
        return;
      }
      setEmail(user.email || "");
      const { data: p } = await s
        .from("profiles")
        .select("*")
        .eq("id", user.id)
        .maybeSingle();
      if (!p) {
        router.replace("/profile");
        return;
      }
      setProfile(p);
      const { data: a } = await s
        .from("quiz_answers")
        .select("*")
        .eq("user_id", user.id)
        .order("question_id");
      setAnswers(a || []);
      setLoading(false);
    })();
  }, [router]);

  async function logout() {
    const s = createClient();
    await s.auth.signOut();
    router.replace("/");
  }

  if (loading)
    return (
      <main className="min-h-screen grid place-items-center muted">
        getting your corner ready…
      </main>
    );

  return (
    <main className="min-h-screen max-w-5xl mx-auto px-5 py-8">
      <header className="flex flex-wrap justify-between items-center gap-3">
        <Link href="/" className="font-bold tracking-widest text-xs">
          FYCM ✳
        </Link>
        <div className="flex flex-wrap gap-4 text-xs">
          <Link href="/matches">matches</Link>
          <Link href="/chat">chat</Link>
          <Link href="/profile">edit profile</Link>
          <Link href="/settings">settings</Link>
          {profile.is_admin && <Link href="/admin">admin</Link>}
          <button onClick={logout}>log out</button>
        </div>
      </header>

      <section className="py-12">
        <div className="text-xs tracking-[.2em] uppercase text-[#55a9d1]">
          your campus corner
        </div>
        <h1 className="hand text-6xl sm:text-7xl mt-3">
          hey, {profile.nickname || profile.full_name || "there"}
          <span className="text-[#d995cf]">.</span>
        </h1>
        <p className="muted mt-4">
          Your people might be closer than you think.
        </p>
      </section>

      <div className="grid md:grid-cols-3 gap-5">
        <section className="card p-6">
          <div className="text-xs tracking-widest muted">YOUR PROFILE</div>
          <div className="flex items-center gap-3 mt-4">
            {profile.avatar_url ? (
              <img
                src={profile.avatar_url}
                alt={profile.full_name || "Profile"}
                className="w-14 h-14 rounded-full object-cover border"
              />
            ) : (
              <div className="w-14 h-14 rounded-full bg-[#55a9d1]/15 text-[#55a9d1] grid place-items-center font-semibold text-lg">
                {(profile.full_name || "U")[0].toUpperCase()}
              </div>
            )}
            <div>
              <h2 className="serif text-xl">{profile.full_name}</h2>
              <p className="text-xs muted">
                {profile.department || "Add department"} ·{" "}
                {profile.university_year || "Year"}
              </p>
            </div>
          </div>
          <p className="text-xs muted mt-4">{email}</p>
          <Link className="inline-block mt-5 text-sm underline" href="/profile">
            edit details & photo ↗
          </Link>
        </section>

        <section className="card p-6">
          <div className="text-xs tracking-widest muted">YOUR QUIZ</div>
          <h2 className="serif text-2xl mt-3">50 little things about you.</h2>
          <p className="text-sm muted mt-2">
            Your answers are saved ({answers.length}/50). Revisit or update
            them anytime.
          </p>
          <Link
            className="inline-block mt-6 text-sm underline"
            href="/quiz?retake=1"
          >
            retake the quiz ↗
          </Link>
        </section>

        <section className="card p-6">
          <div className="text-xs tracking-widest muted">MATCHES & CHAT</div>
          <h2 className="serif text-2xl mt-3">Your campus matches.</h2>
          <p className="text-sm muted mt-2">
            View your compatibility matches, accept a match, and start chatting.
          </p>
          <div className="flex gap-4 mt-6 text-sm underline">
            <Link href="/matches">view matches ↗</Link>
            <Link href="/chat">open chat ↗</Link>
          </div>
        </section>
      </div>

      <section className="mt-10">
        <div className="flex justify-between items-end mb-4">
          <h2 className="serif text-2xl">your answers</h2>
          <span className="text-xs muted">{answers.length}/50 saved</span>
        </div>
        <div className="grid sm:grid-cols-2 gap-3">
          {answers.map((a) => (
            <div key={a.question_id} className="card p-4">
              <span className="text-xs text-[#55a9d1]">
                QUESTION {a.question_id}
              </span>
              <p className="text-sm mt-2">{(a.answer || []).join(", ")}</p>
            </div>
          ))}
        </div>
      </section>
    </main>
  );
}
