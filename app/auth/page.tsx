"use client";
import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

export default function Auth() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [isLogin, setIsLogin] = useState(false);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const router = useRouter();
  const supabase = createClient();

  async function handleSubmit() {
    setMsg("");
    const cleanEmail = email.toLowerCase().trim();

    if (!cleanEmail.endsWith("@mitwpu.edu.in")) {
      setMsg("Please use your @mitwpu.edu.in email address.");
      return;
    }

    if (password.length < 6) {
      setMsg("Password must be at least 6 characters.");
      return;
    }

    setBusy(true);

    if (isLogin) {
      const { error } = await supabase.auth.signInWithPassword({
        email: cleanEmail,
        password,
      });
      setBusy(false);
      if (error) {
        setMsg(error.message);
        return;
      }
      router.push("/dashboard");
    } else {
      const { error } = await supabase.auth.signUp({
        email: cleanEmail,
        password,
      });
      setBusy(false);
      if (error) {
        setMsg(error.message);
        return;
      }
      router.push("/onboarding");
    }
  }

  return (
    <main className="min-h-screen flex items-center justify-center px-5 py-12">
      <div className="w-full max-w-md">
        <Link href="/" className="text-xs muted">
          ← back home
        </Link>
        <div className="card p-7 sm:p-9 mt-5">
          <div className="hand text-4xl text-[#55a9d1]">hey, you.</div>
          <h1 className="text-2xl font-semibold mt-3">
            {isLogin ? "Welcome back." : "Let's get you in."}
          </h1>
          <p className="muted text-sm mt-2 leading-6">
            This little corner is just for the MIT-WPU campus community.
          </p>

          <label className="block text-xs font-semibold mt-8 mb-2">
            UNIVERSITY EMAIL
          </label>
          <input
            className="field"
            type="email"
            placeholder="you@mitwpu.edu.in"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
          {!isLogin && (
            <p className="text-[11px] text-amber-700 mt-1.5 leading-4">
              Heads up: Your university email cannot be changed once your
              account is created—please double-check for typos before continuing.
            </p>
          )}

          <label className="block text-xs font-semibold mt-5 mb-2">
            PASSWORD
          </label>
          <input
            className="field"
            type="password"
            placeholder="min. 6 characters"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />

          <button
            disabled={busy}
            onClick={handleSubmit}
            className="ink-button w-full mt-6 disabled:opacity-50"
          >
            {busy ? "one sec…" : isLogin ? "log in ↗" : "create account ↗"}
          </button>

          <button
            type="button"
            onClick={() => {
              setIsLogin(!isLogin);
              setMsg("");
            }}
            className="w-full text-xs muted mt-4 underline"
          >
            {isLogin
              ? "New here? Create an account"
              : "Already signed up? Log in instead"}
          </button>

          {msg && (
            <p className="text-sm mt-4 text-center text-[#568e70]">{msg}</p>
          )}

          <p className="text-[11px] muted mt-6 leading-5">
            By continuing, you agree to use this platform respectfully. Your
            university email is used for campus access and is not shown to other
            users.
          </p>
        </div>
      </div>
    </main>
  );
}
