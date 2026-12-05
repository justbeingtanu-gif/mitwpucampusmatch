# Product requirements / implementation inventory

Brand: **find your campus match**. Visual style: mature editorial doodle aesthetic, warm off-white paper, charcoal type, restrained blue/green/pink/lime accents, subtle hand-drawn marks and smooth motion. Avoid childish cartoon characters and generic dating-app gradients.

## Required product behaviour
- MIT-WPU `@mitwpu.edu.in` email OTP; validate domain server-side as well as in UI.
- Persistent refreshable session; never promise a literally permanent session.
- Profile: email/full name/date of birth locked after creation; nickname, department, hobbies, Instagram, bio and avatar editable. Age derived from DOB, not manually entered.
- Onboarding intro appears once before first quiz attempt, with exact copy: “the quiz includes 50 questions. So make sure you have enough time. If you do, sit back, relax and start!” and “take the quiz”.
- 50-question one-at-a-time quiz; progress, back/next, autosave, resume, answer review/edit, retake. No repeated onboarding on ordinary visits.
- Weighted compatibility: personality 25%, interests 20%, relationship preferences 20%, lifestyle 15%, humour 10%, campus preferences 10%; reciprocal preferences/dealbreakers, active/paused state, blocked/rejected pairs and duplicate prevention.
- Match popup with limited pre-connection data; connect/pass; mutual connect unlocks private chat; pass gives neutral unavailability notice; unanswered matches expire after 48 hours.
- Chat: real-time messages, emoji, timestamps, typing indicator, optional read receipts, unmatch, block, report, delete conversation.
- Settings: editable fields, locked fields, matching preferences, pause matching, quiz retake, notification/privacy settings, blocks, reports, account export/deletion, logout.
- Admin: role-protected user/report management, suspend/deactivate, departments/years, match activity, notifications, analytics, moderation and audit log.
- Security: RLS, server-side authorization, private storage, rate limits, age eligibility, no email/DOB/Instagram disclosure before mutual connection, data minimisation.

## Tables
`schema.sql` creates profiles, quiz_answers, matches, messages, blocks and reports. `full_platform.sql` adds notifications, match_events, user_preferences, account_deletion_requests, admin_audit_log and server-side RPC foundations.

## Explicitly not to fake
Age verification, admin authorisation, private profile disclosure, background expiry, external email/push delivery, account deletion/export, and moderation require trusted server-side workflows and operational setup. Do not expose service-role credentials to the browser or mark these features complete until tested.
