import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { createClient as createServerClient } from "@/lib/supabase/server";

export async function POST() {
  try {
    const supabase = await createServerClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const admin = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.SUPABASE_SERVICE_ROLE_KEY!
    );

    const { data: me } = await admin
      .from("profiles")
      .select("is_admin")
      .eq("id", user.id)
      .maybeSingle();

    if (!me?.is_admin) {
      return NextResponse.json({ error: "Admin only" }, { status: 403 });
    }

    const { data: answers } = await admin
      .from("quiz_answers")
      .select("user_id, question_id, answer");

    const byUser: Record<string, Record<number, string[]>> = {};
    (answers || []).forEach((row) => {
      if (!byUser[row.user_id]) byUser[row.user_id] = {};
      byUser[row.user_id][row.question_id] = row.answer || [];
    });

    const userIds = Object.keys(byUser);
    if (userIds.length < 2) {
      return NextResponse.json(
        { error: "Need at least 2 quiz takers to generate matches." },
        { status: 400 }
      );
    }

    const newMatches: any[] = [];
    for (let i = 0; i < userIds.length; i++) {
      let bestPartner = "";
      let bestScore = -1;

      for (let j = 0; j < userIds.length; j++) {
        if (i === j) continue;
        const a = byUser[userIds[i]];
        const b = byUser[userIds[j]];
        let shared = 0;
        let total = 0;
        for (const qId of Object.keys(a)) {
          const ansA = a[Number(qId)] || [];
          const ansB = b[Number(qId)] || [];
          if (ansA.length > 0 && ansB.length > 0) {
            total++;
            if (ansA.some((x) => ansB.includes(x))) shared++;
          }
        }
        const score = total > 0 ? Math.round((shared / total) * 100) : 50;
        if (score > bestScore) {
          bestScore = score;
          bestPartner = userIds[j];
        }
      }

      if (bestPartner) {
        const [u1, u2] = [userIds[i], bestPartner].sort();
        if (!newMatches.some((m) => m.user_a === u1 && m.user_b === u2)) {
          newMatches.push({ user_a: u1, user_b: u2, score: bestScore });
        }
      }
    }

    await admin.from("matches").delete().neq("score", -1);
    if (newMatches.length > 0) {
      await admin.from("matches").insert(newMatches);
    }

    return NextResponse.json({ created: newMatches.length });
  } catch (err: any) {
    return NextResponse.json(
      { error: err?.message || "Match generation failed" },
      { status: 500 }
    );
  }
}
