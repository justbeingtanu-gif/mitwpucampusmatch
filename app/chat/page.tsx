"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

export default function Chat() {
  const router = useRouter();
  const [userId, setUserId] = useState("");
  const [mutualMatches, setMutualMatches] = useState<any[]>([]);
  const [activeMatch, setActiveMatch] = useState<any>(null);
  const [messages, setMessages] = useState<any[]>([]);
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const [loading, setLoading] = useState(true);

  async function loadMessages(matchId: string) {
    const s = createClient();
    const { data } = await s
      .from("messages")
      .select("*")
      .eq("match_id", matchId)
      .order("created_at", { ascending: true });
    setMessages(data || []);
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

      const { data: rows } = await s
        .from("matches")
        .select("*")
        .or(`user_a.eq.${user.id},user_b.eq.${user.id}`)
        .eq("user_a_accepted", true)
        .eq("user_b_accepted", true);

      const list = rows || [];
      const otherIds = list.map((m) =>
        m.user_a === user.id ? m.user_b : m.user_a
      );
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

      const enriched = list.map((m) => {
        const otherId = m.user_a === user.id ? m.user_b : m.user_a;
        return {
          ...m,
          other: profileMap[otherId] || { full_name: "Campus Match" },
        };
      });

      setMutualMatches(enriched);

      const requestedId = new URLSearchParams(window.location.search).get(
        "match"
      );
      const initial =
        enriched.find((m) => m.id === requestedId) || enriched[0] || null;
      setActiveMatch(initial);
      if (initial) {
        await loadMessages(initial.id);
      }
      setLoading(false);
    })();
  }, [router]);

  // Auto-refresh messages every 4 seconds when a chat is open
  useEffect(() => {
    if (!activeMatch) return;
    const timer = setInterval(() => {
      loadMessages(activeMatch.id);
    }, 4000);
    return () => clearInterval(timer);
  }, [activeMatch]);

  async function sendMessage(e: any) {
    e.preventDefault();
    if (!text.trim() || !activeMatch) return;
    setSending(true);
    const s = createClient();
    await s.from("messages").insert({
      match_id: activeMatch.id,
      sender_id: userId,
      content: text.trim(),
    });
    setText("");
    setSending(false);
    await loadMessages(activeMatch.id);
  }

  if (loading)
    return (
      <main className="min-h-screen grid place-items-center muted">
        loading chats…
      </main>
    );

  return (
    <main className="min-h-screen max-w-3xl mx-auto px-5 py-8 flex flex-col">
      <div className="flex justify-between items-center">
        <Link href="/dashboard" className="text-xs muted">
          ← dashboard
        </Link>
        <Link href="/matches" className="text-xs underline">
          all matches
        </Link>
      </div>

      <h1 className="hand text-5xl mt-6">campus chat.</h1>

      {mutualMatches.length === 0 ? (
        <div className="card p-8 text-center mt-8">
          <p className="serif text-2xl">No unlocked chats yet.</p>
          <p className="text-sm muted mt-2">
            Chat unlocks once both you and your match accept each other on the
            Matches page.
          </p>
          <Link href="/matches" className="ink-button inline-block mt-6">
            go to matches ↗
          </Link>
        </div>
      ) : (
        <>
          {mutualMatches.length > 1 && (
            <div className="flex gap-2 overflow-x-auto mt-5 pb-2">
              {mutualMatches.map((m) => (
                <button
                  key={m.id}
                  onClick={() => {
                    setActiveMatch(m);
                    loadMessages(m.id);
                  }}
                  className={`px-4 py-2 rounded-full text-xs border ${
                    activeMatch?.id === m.id
                      ? "bg-[#55a9d1] text-white border-[#55a9d1]"
                      : ""
                  }`}
                >
                  {m.other.nickname || m.other.full_name}
                </button>
              ))}
            </div>
          )}

          {activeMatch && (
            <section className="card p-5 sm:p-6 mt-5 flex-1 flex flex-col min-h-[420px]">
              <div className="flex items-center gap-3 pb-4 border-b">
                {activeMatch.other.avatar_url ? (
                  <img
                    src={activeMatch.other.avatar_url}
                    alt={activeMatch.other.full_name}
                    className="w-10 h-10 rounded-full object-cover border"
                  />
                ) : (
                  <div className="w-10 h-10 rounded-full bg-[#55a9d1]/15 text-[#55a9d1] grid place-items-center font-semibold">
                    {(activeMatch.other.full_name || "M")[0].toUpperCase()}
                  </div>
                )}
                <div>
                  <h2 className="font-semibold text-sm">
                    {activeMatch.other.nickname || activeMatch.other.full_name}
                  </h2>
                  <p className="text-xs muted">
                    {activeMatch.score}% match · {activeMatch.other.department}
                  </p>
                </div>
              </div>

              <div className="flex-1 overflow-y-auto py-4 space-y-3 max-h-[340px]">
                {messages.length === 0 ? (
                  <p className="text-xs muted text-center my-10">
                    Say hey! Break the ice with your campus match.
                  </p>
                ) : (
                  messages.map((msg) => {
                    const mine = msg.sender_id === userId;
                    return (
                      <div
                        key={msg.id}
                        className={`flex ${
                          mine ? "justify-end" : "justify-start"
                        }`}
                      >
                        <div
                          className={`px-4 py-2.5 rounded-2xl text-sm max-w-[78%] ${
                            mine
                              ? "bg-[#55a9d1] text-white"
                              : "bg-black/5 text-current"
                          }`}
                        >
                          {msg.content}
                        </div>
                      </div>
                    );
                  })
                )}
              </div>

              <form onSubmit={sendMessage} className="flex gap-2 pt-3 border-t">
                <input
                  className="field flex-1"
                  placeholder="Write a message…"
                  value={text}
                  onChange={(e) => setText(e.target.value)}
                />
                <button disabled={sending} className="ink-button">
                  send ↗
                </button>
              </form>
            </section>
          )}
        </>
      )}
    </main>
  );
}
