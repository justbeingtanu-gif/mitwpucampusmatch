"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { questions } from "@/lib/questions";
import { createClient } from "@/lib/supabase/client";

export default function Quiz() {
  const router = useRouter();
  const [index, setIndex] = useState(0);
  const [answers, setAnswers] = useState<Record<number, string[]>>({});
  const [savedList, setSavedList] = useState<any[]>([]);
  const [mode, setMode] = useState<"loading" | "view" | "play">("loading");
  const [busy, setBusy] = useState(false);
  const q = questions[index];

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const forcePlay = params.get("retake") === "1" || params.get("start") === "1";

    (async () => {
      const s = createClient();
      const { data: { user } } = await s.auth.getUser();
      if (!user) { router.replace("/auth"); return; }

      const { data } = await s.from("quiz_answers").select("*").eq("user_id", user.id).order("question_id");
      const rows = data || [];
      setSavedList(rows);

      const map: Record<number, string[]> = {};
      rows.forEach((x) => { map[x.question_id] = x.answer; });
      setAnswers(map);

      if (forcePlay || rows.length === 0) {
        setMode("play");
      } else {
        setMode("view");
      }
    })();
  }, [router]);

  function toggle(v: string) {
    setAnswers((old) => {
      const current = old[q.id] || [];
      return {
        ...old,
        [q.id]: q.type === "single"
          ? current[0] === v ? [] : [v]
          : current.includes(v) ? current.filter((x) => x !== v) : [...current, v],
      };
    });
  }

  async function saveAndMove(next: number) {
    const s = createClient();
    const { data: { user } } = await s.auth.getUser();
    if (!user) return;

    if (savedList.length === 0) {
      setBusy(true);
      const answer = answers[q.id] || [];
      const { error } = await s.from("quiz_answers").upsert(
        { user_id: user.id, question_id: q.id, answer, updated_at: new Date().toISOString() },
        { onConflict: "user_id,question_id" }
      );
      setBusy(false);
      if (error) { alert(error.message); return; }
    }

    if (next >= questions.length) {
      setBusy(true);
      const allRows = questions.map((item) => ({
        user_id: user.id,
        question_id: item.id,
        answer: answers[item.id] || [],
        updated_at: new Date().toISOString(),
      }));
      const { error: upErr } = await s.from("quiz_answers").upsert(allRows, { onConflict: "user_id,question_id" });
      if (upErr) { setBusy(false); alert(upErr.message); return; }

      const { error: e } = await s.from("profiles").update({
        quiz_completed: true,
        quiz_completed_at: new Date().toISOString(),
      }).eq("id", user.id);
      setBusy(false);
      if (e) { alert(e.message); return; }

      setSavedList(allRows);
      setIndex(0);
      setMode("view");
    } else {
      setIndex(next);
    }
  }

  if (mode === "loading") {
    return <main className="min-h-screen grid place-items-center muted">loading your quiz…</main>;
  }

  if (mode === "view") {
    const questionMap = Object.fromEntries(questions.map((item) => [item.id, item]));
    return (
      <main className="min-h-screen max-w-4xl mx-auto px-5 py-10">
        <div className="flex flex-wrap justify-between items-center gap-3">
          <Link href="/dashboard" className="text-xs muted">← dashboard</Link>
          <button
            type="button"
            onClick={() => { setIndex(0); setMode("play"); }}
            className="ink-button text-xs py-2 px-4"
          >
            retake quiz ↗
          </button>
        </div>

        <h1 className="hand text-5xl mt-8">your quiz.</h1>
        <p className="muted text-sm mt-2 mb-8">
          {savedList.length}/50 questions saved · stays saved until you retake the quiz.
        </p>

        <div className="grid sm:grid-cols-2 gap-3">
          {savedList.map((a) => {
            const item = questionMap[a.question_id];
            return (
              <div key={a.question_id} className="card p-5">
                <span className="text-xs text-[#55a9d1]">
                  {item?.category ? `${item.category} · ` : ""}QUESTION {a.question_id}
                </span>
                {item && <p className="serif text-lg mt-1.5 leading-snug">{item.prompt}</p>}
                <p className="text-sm font-medium text-[#568e70] mt-2.5">{(a.answer || []).join(", ")}</p>
              </div>
            );
          })}
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen px-5 py-8 max-w-3xl mx-auto">
      <header className="flex justify-between items-center mb-8">
        <Link href="/dashboard" className="text-xs tracking-widest font-bold">← DASHBOARD</Link>
        <span className="text-xs muted">{index + 1} / 50</span>
      </header>
      <div className="progress mb-12"><span style={{ width: `${((index + 1) / 50) * 100}%` }} /></div>
      <div className="fade-up" key={q.id}>
        <div className="text-xs uppercase tracking-[.2em] text-[#55a9d1] mb-5">{q.category} · QUESTION {q.id}</div>
        <h1 className="serif text-3xl sm:text-5xl leading-tight mb-4">{q.prompt}</h1>
        <p className="muted text-sm mb-8">{q.type === "multi" ? "Choose all that feel like you." : "Choose the one that feels most like you."}</p>
        <div className="grid sm:grid-cols-2 gap-3">
          {q.options.map((o, i) => (
            <button
              key={o}
              onClick={() => toggle(o)}
              aria-pressed={(answers[q.id] || []).includes(o)}
              className="card text-left p-4 hover:border-[#55a9d1] transition-colors"
              style={{
                borderColor: (answers[q.id] || []).includes(o) ? "var(--blue)" : undefined,
                background: (answers[q.id] || []).includes(o) ? "#edf6f8" : "#fffdf8",
              }}
            >
              <span className="text-xs muted mr-3">0{i + 1}</span>{o}
            </button>
          ))}
        </div>
      </div>
      <footer className="flex justify-between items-center mt-12">
        <button className="outline-button text-sm" disabled={index === 0 || busy} onClick={() => setIndex((i) => i - 1)}>← back</button>
        <button className="ink-button text-sm" disabled={busy || (answers[q.id] || []).length === 0} onClick={() => saveAndMove(index + 1)}>
          {busy ? "saving…" : index === 49 ? "finish quiz" : "next question →"}
        </button>
      </footer>
    </main>
  );
}
