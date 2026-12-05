-- Run this entire file in Supabase SQL Editor.
create extension if not exists pgcrypto;
create table if not exists public.profiles (
 id uuid primary key references auth.users(id) on delete cascade,
 full_name text not null default '', nickname text default '', birthday date, department text default '',
 university_year text default 'Year 1' check (university_year in ('Year 1','Year 2','Year 3','Year 4','Graduated')),
 instagram text default '', bio text default '', avatar_url text, quiz_completed boolean not null default false,
 quiz_completed_at timestamptz, matching_paused boolean not null default false, created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table if not exists public.quiz_answers (
 id uuid primary key default gen_random_uuid(), user_id uuid not null references public.profiles(id) on delete cascade,
 question_id int not null check(question_id between 1 and 50), answer jsonb not null default '[]'::jsonb, updated_at timestamptz not null default now(), unique(user_id,question_id)
);
create table if not exists public.matches (
 id uuid primary key default gen_random_uuid(), user_a uuid not null references public.profiles(id) on delete cascade,
 user_b uuid not null references public.profiles(id) on delete cascade, compatibility numeric(5,2) not null check(compatibility between 0 and 100),
 status text not null default 'pending' check(status in ('pending','connected','declined','expired','ended')),
 decision_a text check(decision_a in ('connect','pass')), decision_b text check(decision_b in ('connect','pass')),
 expires_at timestamptz not null default now()+interval '48 hours', created_at timestamptz not null default now(),
 check(user_a <> user_b), check(user_a < user_b), unique(user_a,user_b)
);
create table if not exists public.messages (
 id uuid primary key default gen_random_uuid(), match_id uuid not null references public.matches(id) on delete cascade,
 sender_id uuid not null references public.profiles(id) on delete cascade, body text not null check(length(body) between 1 and 3000), created_at timestamptz not null default now()
);
create table if not exists public.blocks ( blocker_id uuid references public.profiles(id) on delete cascade, blocked_id uuid references public.profiles(id) on delete cascade, created_at timestamptz default now(), primary key(blocker_id,blocked_id), check(blocker_id<>blocked_id));
create table if not exists public.reports ( id uuid primary key default gen_random_uuid(), reporter_id uuid references public.profiles(id) on delete cascade, reported_id uuid references public.profiles(id) on delete cascade, reason text not null, details text default '', created_at timestamptz default now());

alter table public.profiles enable row level security; alter table public.quiz_answers enable row level security; alter table public.matches enable row level security; alter table public.messages enable row level security; alter table public.blocks enable row level security; alter table public.reports enable row level security;
-- Profiles: owner can read/write own row. Match counterpart profile visibility should be mediated by a future server-side view/RPC.
drop policy if exists "profile read own" on public.profiles; create policy "profile read own" on public.profiles for select to authenticated using(id=auth.uid());
drop policy if exists "profile insert own" on public.profiles; create policy "profile insert own" on public.profiles for insert to authenticated with check(id=auth.uid() and lower(coalesce(auth.jwt()->>'email','')) like '%@mitwpu.edu.in');
drop policy if exists "profile update own" on public.profiles; create policy "profile update own" on public.profiles for update to authenticated using(id=auth.uid()) with check(id=auth.uid());
drop policy if exists "answers own" on public.quiz_answers; create policy "answers own" on public.quiz_answers for all to authenticated using(user_id=auth.uid()) with check(user_id=auth.uid());
drop policy if exists "matches participant read" on public.matches; create policy "matches participant read" on public.matches for select to authenticated using(auth.uid() in (user_a,user_b));
drop policy if exists "matches participant decision" on public.matches; create policy "matches participant decision" on public.matches for update to authenticated using(auth.uid() in (user_a,user_b)) with check(auth.uid() in (user_a,user_b));
drop policy if exists "messages connected participants read" on public.messages; create policy "messages connected participants read" on public.messages for select to authenticated using(exists(select 1 from public.matches m where m.id=match_id and m.status='connected' and auth.uid() in (m.user_a,m.user_b)));
drop policy if exists "messages connected participant send" on public.messages; create policy "messages connected participant send" on public.messages for insert to authenticated with check(sender_id=auth.uid() and exists(select 1 from public.matches m where m.id=match_id and m.status='connected' and auth.uid() in (m.user_a,m.user_b)));
drop policy if exists "blocks own" on public.blocks; create policy "blocks own" on public.blocks for all to authenticated using(blocker_id=auth.uid()) with check(blocker_id=auth.uid());
drop policy if exists "reports own insert" on public.reports; create policy "reports own insert" on public.reports for insert to authenticated with check(reporter_id=auth.uid());
create index if not exists quiz_answers_user_idx on public.quiz_answers(user_id); create index if not exists messages_match_created_idx on public.messages(match_id,created_at); create index if not exists matches_users_idx on public.matches(user_a,user_b,status);
-- Keep updated_at current.
create or replace function public.set_updated_at() returns trigger language plpgsql as $$ begin new.updated_at=now(); return new; end; $$;
drop trigger if exists profiles_updated_at on public.profiles; create trigger profiles_updated_at before update on public.profiles for each row execute function public.set_updated_at();
-- Create profile row automatically after OTP signup. User can complete details in /profile.
create or replace function public.handle_new_user() returns trigger language plpgsql security definer set search_path=public as $$ begin insert into public.profiles(id,full_name) values(new.id,coalesce(new.raw_user_meta_data->>'full_name','')) on conflict(id) do nothing; return new; end; $$;
drop trigger if exists on_auth_user_created on auth.users; create trigger on_auth_user_created after insert on auth.users for each row execute function public.handle_new_user();
