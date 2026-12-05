# find your campus match ✳

A Next.js + Supabase starter for the MIT-WPU campus matching project. The visual direction is editorial, warm-paper, doodle-inspired and intentionally not childish.

## What is included
- Landing page with the approved name: **find your campus match**
- University email OTP sign-in restricted in the UI to `@mitwpu.edu.in`
- Cookie-based Supabase session using `@supabase/ssr`
- Profile setup and editable basic details
- 50-question quiz, one question per screen, with saved answers and progress recovery
- Dashboard showing profile and saved quiz answers
- Supabase SQL schema with RLS for profiles, answers, matches, messages, blocks and reports

## 1. Create the Supabase project
1. Create a project at https://supabase.com/dashboard.
2. Open **SQL Editor**, paste `supabase/schema.sql`, and run it.
3. In **Project Settings → API**, copy the Project URL and publishable key. Use the publishable key (or legacy anon key), never a service-role key in browser code.
4. In **Authentication → URL Configuration**, set Site URL to your Vercel domain (and `http://localhost:3000` while developing). Add both URLs to Redirect URLs.
5. In **Authentication → Providers → Email**, enable email sign-in and email confirmations. In **Authentication → Email Templates**, edit the Magic Link / OTP template to contain `{{ .Token }}` rather than only `{{ .ConfirmationURL }}` so the email contains a code. Set the Confirm Signup template similarly if you use a separate signup flow.
6. For production delivery, configure a reliable custom SMTP provider and test deliverability.

## 2. Run locally
Requires Node.js 20.9+ (recommended).

```bash
npm install
cp .env.example .env.local
```

Fill `.env.local`:

```env
NEXT_PUBLIC_SUPABASE_URL=https://YOUR_PROJECT.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=YOUR_SUPABASE_PUBLISHABLE_KEY
NEXT_PUBLIC_SITE_URL=http://localhost:3000
```

Then:

```bash
npm run dev
```

Open http://localhost:3000.

## 3. Deploy to Vercel
1. Push this folder to a new GitHub repository.
2. In Vercel, choose **Add New → Project**, import the repository, and keep the Next.js framework preset.
3. Add the same three environment variables in Vercel Project Settings → Environment Variables. Set `NEXT_PUBLIC_SITE_URL` to your deployed URL.
4. Deploy. Add the deployed URL to Supabase Auth URL Configuration → Redirect URLs and set it as Site URL.

## Important implementation notes before inviting students
This is a working foundation, not a production-complete matchmaking service. The matching queue/weighted compatibility engine, mutual-match decision UI, private chat UI, admin moderation console, profile image upload, automatic academic-year rollover, age eligibility checks, rate limiting, and full privacy/data export/delete flows still need to be implemented and tested before public launch. The schema reserves the core tables, but it deliberately does not expose other students' profiles through permissive public RLS. Do not weaken those policies just to make a prototype appear to work.

### Email domain restriction
The UI checks the domain, and the profile insert policy checks it again. For a real launch, also enforce the allowed domain in Supabase Auth hooks or a server-side signup endpoint and restrict signups at the provider level where possible. Email-domain verification is not proof of current student status.

### Privacy and safety
- Never put the Supabase service-role key in a `NEXT_PUBLIC_` variable or browser code.
- Do not make `profiles` publicly readable. Build a server-side match RPC that returns only the fields a participant is allowed to see.
- Before enabling messaging, ensure only mutually connected match participants can read/write messages.
- Add report/block handling, moderation, age eligibility policy, terms, privacy notice, and a staffed response process before launch.
- Have the university review the use of its name/email domain; this project is not affiliated with or endorsed by MIT-WPU.

## Customising the quiz
Edit `lib/questions.ts`. Question IDs must remain unique from 1 to 50 because the database enforces that range.

## Full-platform migration and launch checklist

The additional `supabase/full_platform.sql` migration adds notification/preferences tables, match event records, account-deletion request tracking, a weighted compatibility calculation, candidate selection, mutual decision handling, and a block helper. Run it after `schema.sql` in a staging project first. It is a backend foundation; it does not make every client screen or operational process production-ready by itself.

### Important: do not launch this publicly yet
A safe real-world launch still requires implementation and verification of: a trusted age-verification provider/workflow (the `age_verified` flag must never be set by a browser client), private match-profile retrieval with field-level disclosure, server-only admin/moderator tools, secure avatar upload policies, match queue concurrency tests, expiration scheduler, message typing/read-receipt channels, notification delivery, account export and deletion worker, rate limits/abuse detection, moderation staffing, legal/privacy/terms review, accessibility and end-to-end tests. Do not mark a user age-verified manually from an untrusted client.

### Match scoring
The intended weights are Personality 25%, Interests 20%, Relationship preferences 20%, Lifestyle 15%, Humour 10%, Campus preferences 10%. The SQL migration seeds a question-category map that must be kept in sync with `lib/questions.ts`. The score is a compatibility estimate, not a scientific measure. Add reciprocal preference and dealbreaker filtering before production matching.

### Persistent login
Supabase SSR stores refreshable auth sessions in cookies. This keeps a user signed in across ordinary visits while refresh tokens remain valid. It must not be implemented as a never-expiring session; logout, account revocation, password/security events and policy may require reauthentication.

### Year rollover
Academic year is based on the institution's official academic calendar. Confirm the actual rollover date and graduation rules with MIT-WPU before enabling automatic annual updates; do not assume a date based only on a calendar year.
