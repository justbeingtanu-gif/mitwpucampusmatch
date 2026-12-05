"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";

export default function Onboarding() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      const s = createClient();
      const { data: { user } } = await s.auth.getUser();
      if (!user) { router.replace("/auth"); return; }
      const { data } = await s.from("profiles").select("id, quiz_completed, full_name").eq("id", user.id).maybeSingle();
      if (data?.quiz_completed) { router.replace("/dashboard"); return; }
      if (!data || !data.full_name) { router.replace("/profile?setup=1"); return; }
      setLoading(false);
    })();
  }, [router]);

  if (loading) return <main className="min-h-screen grid place-items-center muted">one moment…</main>;

  return (
    <main className="min-h-screen flex items-center justify-center px-5">
      <section className="max-w-xl text-center">
        <div className="hand text-5xl text-[#55a9d1] mb-5">before we begin ✳</div>
        <p className="text-2xl sm:text-3xl leading-relaxed serif">
          the quiz includes <span className="text-[#55a9d1]">50 questions.</span> So make sure you have enough time. If you do, sit back, relax and start!
        </p>
        <Link href="/quiz" className="ink-button inline-block mt-9">take the quiz ↗</Link>
        <p className="text-xs muted mt-5">Your progress saves as you go.</p>
      </section>
    </main>
  );
}
