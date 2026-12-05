"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

export default function Matches() {
  const router = useRouter();
  const [userId, setUserId] = useState("");
  const [matches, setMatches] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState("");

  async function loadMatches(uid: string) {
    const s = createClient();
    const { data: rows } = await s
      .from("matches")
      .select("*")
      .or(`user_a.eq.${uid},user_b.eq.${uid}`)
      .order("score", { ascending: false });

    const list = rows || [];
    const otherIds = list.map((m) => (m.user_a === uid ? m.user_b : m.user_a));

    let profileMap: Record<string, any> = {};
    if (otherIds.length > 0) {
      const { data: profs } = await s
        .from("profiles")
        .select("*")
        .in("id", otherIds);
      (profs || []).forEach((p) => {
        profileMap[p.id] = p;
      });
    }

    setMatches(
      list.map((m) => {
        const isA = m.user_a === uid;
        const otherId = isA ? m.user_b : m.user_a;
        return {
          ...m,
          isA,
          myAccepted: isA ? m.user_a_accepted : m.user_b_accepted,
          theirAccepted: isA ? m.user_b_accepted : m.user_a_accepted,
          other: profileMap[otherId] || { full_name: "Campus Student" },
        };
      })
    );
    setLoading(false);
  }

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
      setUserId(user.id);
      await loadMatches(user.id);
    })();
  }, [router]);

  async function acceptMatch(match: any) {
    setBusyId(match.id);
    const s = createClient();
    const field = match.isA ? "user_a_accepted" : "user_b_accepted";
    await s.from("matches").update({ [field]: true }).eq("id", match.id);
    await loadMatches(userId);
    setBusyId("");
  }

  if (loading)
    return (
      <main className="min-h-screen grid place-items-center muted">
        checking your matches…
      </main>
    );

  return (
    <main className="min-h-screen max-w-3xl mx-auto px-5 py-10">
      <Link href="/dashboard" className="text-xs muted">
        ← dashboard
      </Link>
      <h1 className="hand text-5xl mt-8">your matches.</h1>
      <p className="muted text-sm mt-2 mb-8">
        When both of you accept a match, live chat unlocks automatically.
      </p>

      {matches.length === 0 ? (
        <div className="card p-8 text-center">
          <p className="serif text-2xl">No matches revealed yet.</p>
          <p className="text-sm muted mt-2">
            Check back once the campus admin runs the match reveal!
          </p>
        </div>
      ) : (
        <div className="space-y-5">
          {matches.map((m) => {
            const mutual = m.myAccepted && m.theirAccepted;
            return (
              <div key={m.id} className="card p-6 sm:p-7">
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <div className="flex items-center gap-4">
                    {m.other.avatar_url ? (
                      <img
                        src={m.other.avatar_url}
                        alt={m.other.full_name}
                        className="w-16 h-16 rounded-full object-cover border"
                      />
                    ) : (
                      <div className="w-16 h-16 rounded-full bg-[#55a9d1]/15 text-[#55a9d1] grid place-items-center text-xl font-semibold">
                        {(m.other.full_name || "M")[0].toUpperCase()}
                      </div>
                    )}
                    <div>
                      <span className="text-xs font-semibold text-[#55a9d1]">
                        {m.score}% COMPATIBILITY
                      </span>
                      <h2 className="serif text-2xl mt-0.5">
                        {m.other.nickname || m.other.full_name}
                      </h2>
                      <p className="text-xs muted">
                        {m.other.department || "MIT-WPU"} ·{" "}
                        {m.other.university_year || "Student"}
                      </p>
                    </div>
                  </div>

                  <div>
                    {mutual ? (
                      <Link
                        href={`/chat?match=${m.id}`}
                        className="ink-button inline-block"
                      >
                        open chat ↗
                      </Link>
                    ) : m.myAccepted ? (
                      <span className="text-xs muted border px-4 py-2 rounded-full">
                        accepted · waiting for them…
                      </span>
                    ) : (
                      <button
                        disabled={busyId === m.id}
                        onClick={() => acceptMatch(m)}
                        className="ink-button disabled:opacity-50"
                      >
                        {busyId === m.id ? "accepting…" : "accept match ↗"}
                      </button>
                    )}
                  </div>
                </div>

                {m.other.bio && (
                  <p className="text-sm muted mt-4 leading-6">{m.other.bio}</p>
                )}
                {mutual && m.other.instagram && (
                  <p className="text-xs text-[#568e70] mt-3">
                    Instagram: {m.other.instagram}
                  </p>
                )}
              </div>
            );
          })}
        </div>
      )}
    </main>
  );
}
