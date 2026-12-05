-- Full platform migration. Run after schema.sql. Review policies and test in staging before launch.
create extension if not exists pgcrypto;

alter table public.profiles add column if not exists age_verified boolean not null default false;
alter table public.profiles add column if not exists hobbies text[] not null default '{}';
alter table public.profiles add column if not exists pronouns text;
alter table public.profiles add column if not exists gender text;
alter table public.profiles add column if not exists match_preferences jsonb not null default '{}'::jsonb;
alter table public.profiles add column if not exists instagram_visible boolean not null default false;
alter table public.profiles add column if not exists onboarding_seen boolean not null default false;
alter table public.profiles add column if not exists active boolean not null default true;
alter table public.profiles add column if not exists role text not null default 'user' check(role in ('user','moderator','admin'));
alter table public.profiles add column if not exists last_active_at timestamptz not null default now();
alter table public.profiles add column if not exists date_of_birth date;

create table if not exists public.notifications (
 id uuid primary key default gen_random_uuid(), user_id uuid not null references public.profiles(id) on delete cascade,
 kind text not null check(kind in ('match_found','match_connected','match_unavailable','new_message','system')),
 title text not null, body text not null default '', payload jsonb not null default '{}'::jsonb,
 read_at timestamptz, created_at timestamptz not null default now()
);
create table if not exists public.match_events (
 id uuid primary key default gen_random_uuid(), match_id uuid references public.matches(id) on delete set null,
 actor_id uuid references public.profiles(id) on delete set null, target_id uuid references public.profiles(id) on delete set null,
 event text not null check(event in ('created','connect','pass','expired','unmatched','blocked')),
 created_at timestamptz not null default now()
);
create table if not exists public.user_preferences (
 user_id uuid primary key references public.profiles(id) on delete cascade,
 email_notifications boolean not null default true, in_app_notifications boolean not null default true,
 show_age boolean not null default true, show_department boolean not null default true,
 show_year boolean not null default true, show_instagram boolean not null default false,
 discoverable boolean not null default true, updated_at timestamptz not null default now()
);
create table if not exists public.account_deletion_requests (
 user_id uuid primary key references public.profiles(id) on delete cascade,
 requested_at timestamptz not null default now(), scheduled_for timestamptz not null default now()+interval '7 days', status text not null default 'pending'
);
create table if not exists public.admin_audit_log (
 id uuid primary key default gen_random_uuid(), admin_id uuid references public.profiles(id), action text not null,
 subject_id uuid, details jsonb not null default '{}'::jsonb, created_at timestamptz not null default now()
);

alter table public.notifications enable row level security;
alter table public.match_events enable row level security;
alter table public.user_preferences enable row level security;
alter table public.account_deletion_requests enable row level security;
alter table public.admin_audit_log enable row level security;
create policy "notifications own read" on public.notifications for select to authenticated using(user_id=auth.uid());
create policy "notifications own update" on public.notifications for update to authenticated using(user_id=auth.uid()) with check(user_id=auth.uid());
create policy "preferences own all" on public.user_preferences for all to authenticated using(user_id=auth.uid()) with check(user_id=auth.uid());
create policy "deletion own read" on public.account_deletion_requests for select to authenticated using(user_id=auth.uid());
create policy "deletion own insert" on public.account_deletion_requests for insert to authenticated with check(user_id=auth.uid());
create policy "events participant read" on public.match_events for select to authenticated using(actor_id=auth.uid() or target_id=auth.uid());

-- Compatibility is weighted and deterministic: personality 25%, interests 20%, relationship 20%, lifestyle 15%, humour 10%, campus 10%.
-- Answers are stored as JSON arrays; scoring compares shared selections and exact single-choice answers.
create table if not exists public.quiz_questions_meta(question_id int primary key check(question_id between 1 and 50), category text not null);
-- Categories must correspond to lib/questions.ts question IDs. The seed is intentionally replaceable by app updates.
insert into public.quiz_questions_meta(question_id,category) values
(1,'Personality'),(2,'Personality'),(3,'Campus life'),(4,'Interests'),(5,'Interests'),(6,'Lifestyle'),(7,'Lifestyle'),(8,'Humour'),(9,'Relationships'),(10,'Campus life'),
(11,'Personality'),(12,'Campus life'),(13,'Interests'),(14,'Lifestyle'),(15,'Relationships'),(16,'Humour'),(17,'Relationships'),(18,'Campus life'),(19,'Interests'),(20,'Campus life'),
(21,'Personality'),(22,'Lifestyle'),(23,'Interests'),(24,'Personality'),(25,'Relationships'),(26,'Relationships'),(27,'Humour'),(28,'Campus life'),(29,'Interests'),(30,'Lifestyle'),
(31,'Personality'),(32,'Lifestyle'),(33,'Relationships'),(34,'Humour'),(35,'Interests'),(36,'Campus life'),(37,'Personality'),(38,'Relationships'),(39,'Lifestyle'),(40,'Interests'),
(41,'Campus life'),(42,'Humour'),(43,'Personality'),(44,'Relationships'),(45,'Lifestyle'),(46,'Interests'),(47,'Campus life'),(48,'Personality'),(49,'Relationships'),(50,'Lifestyle')
on conflict(question_id) do update set category=excluded.category;

create or replace function public.calculate_compatibility(p_user uuid,p_candidate uuid) returns numeric
language plpgsql security definer set search_path=public as $$
declare q record; a jsonb; b jsonb; matched numeric; denom numeric; weighted numeric:=0; weights numeric:=0; w numeric;
begin
 for q in select question_id,category from public.quiz_questions_meta order by question_id loop
   select answer into a from public.quiz_answers where user_id=p_user and question_id=q.question_id;
   select answer into b from public.quiz_answers where user_id=p_candidate and question_id=q.question_id;
   if a is null or b is null or jsonb_array_length(a)=0 or jsonb_array_length(b)=0 then continue; end if;
   w:=case q.category when 'Personality' then 25.0 when 'Interests' then 20.0 when 'Relationships' then 20.0 when 'Lifestyle' then 15.0 when 'Humour' then 10.0 when 'Campus life' then 10.0 else 0 end;
   select count(*) into matched from jsonb_array_elements_text(a) av where b ? av;
   denom:=greatest(jsonb_array_length(a),jsonb_array_length(b));
   weighted:=weighted+(matched/denom)*w; weights:=weights+w;
 end loop;
 if weights=0 then return 0; end if;
 return round(100*weighted/weights,0);
end; $$;


-- Matchmaking is intentionally invoked by an authenticated server route, not exposed as public table reads.
create or replace function public.find_next_match() returns jsonb
language plpgsql security definer set search_path=public as $$
declare me uuid:=auth.uid(); candidate uuid; pct numeric; new_id uuid; candidate_profile jsonb;
begin
 if me is null then raise exception 'Authentication required'; end if;
 if not exists(select 1 from public.profiles where id=me and active and not matching_paused and quiz_completed and age_verified and coalesce(date_of_birth,birthday) <= current_date - interval '18 years') then raise exception 'Complete your profile, verify age eligibility and finish the quiz first'; end if;
 update public.matches set status='expired' where status='pending' and expires_at<now() and (user_a=me or user_b=me);
 select p.id into candidate from public.profiles p
 where p.id<>me and p.active and not p.matching_paused and p.quiz_completed and p.age_verified
 and coalesce(p.date_of_birth,p.birthday) <= current_date - interval '18 years'
 and not exists(select 1 from public.blocks b where (b.blocker_id=me and b.blocked_id=p.id) or (b.blocker_id=p.id and b.blocked_id=me))
 and not exists(select 1 from public.matches m where (m.user_a=least(me,p.id) and m.user_b=greatest(me,p.id)) and m.status in ('pending','connected','declined','ended'))
 and not exists(select 1 from public.account_deletion_requests d where d.user_id=p.id and d.status='pending')
 order by p.last_active_at desc limit 1;
 if candidate is null then return jsonb_build_object('found',false); end if;
 pct:=public.calculate_compatibility(me,candidate);
 insert into public.matches(user_a,user_b,compatibility) values(least(me,candidate),greatest(me,candidate),pct) returning id into new_id;
 insert into public.match_events(match_id,actor_id,target_id,event) values(new_id,me,candidate,'created');
 insert into public.notifications(user_id,kind,title,body,payload) values(candidate,'match_found','You have a new campus match','Someone new is waiting to meet you.',jsonb_build_object('match_id',new_id));
 select jsonb_build_object('id',p.id,'full_name',p.full_name,'nickname',p.nickname,'age',extract(year from age(current_date,coalesce(p.date_of_birth,p.birthday)))::int,'department',p.department,'university_year',p.university_year,'avatar_url',p.avatar_url,'compatibility',pct,'match_id',new_id) into candidate_profile from public.profiles p where p.id=candidate;
 return jsonb_build_object('found',true,'match',candidate_profile);
end; $$;
revoke all on function public.find_next_match() from public; grant execute on function public.find_next_match() to authenticated;

create or replace function public.decide_match(p_match uuid,p_decision text) returns jsonb
language plpgsql security definer set search_path=public as $$
declare m public.matches; other uuid; my_is_a boolean; status_now text;
begin
 if auth.uid() is null or p_decision not in ('connect','pass') then raise exception 'Invalid request'; end if;
 select * into m from public.matches where id=p_match for update;
 if not found or auth.uid() not in (m.user_a,m.user_b) or m.status<>'pending' or m.expires_at<now() then raise exception 'Match unavailable'; end if;
 my_is_a:=auth.uid()=m.user_a; other:=case when my_is_a then m.user_b else m.user_a end;
 if my_is_a then update public.matches set decision_a=p_decision where id=p_match returning * into m;
 else update public.matches set decision_b=p_decision where id=p_match returning * into m; end if;
 if p_decision='pass' then status_now:='declined'; update public.matches set status=status_now where id=p_match;
   insert into public.match_events(match_id,actor_id,target_id,event) values(p_match,auth.uid(),other,'pass');
   insert into public.notifications(user_id,kind,title,body,payload) values(other,'match_unavailable','This match is no longer available','Your match is no longer available. Keep discovering.',jsonb_build_object('match_id',p_match));
 elsif m.decision_a='connect' and m.decision_b='connect' then status_now:='connected'; update public.matches set status=status_now where id=p_match;
   insert into public.match_events(match_id,actor_id,target_id,event) values(p_match,auth.uid(),other,'connect');
   insert into public.notifications(user_id,kind,title,body,payload) values(other,'match_connected','It is a mutual match!','You can now chat with each other.',jsonb_build_object('match_id',p_match));
 else status_now:='pending'; end if;
 return jsonb_build_object('status',status_now);
end; $$;
revoke all on function public.decide_match(uuid,text) from public; grant execute on function public.decide_match(uuid,text) to authenticated;

-- Block/report helpers. Reports are visible only to moderators/admins via trusted server-side tooling.
create or replace function public.block_user(p_user uuid) returns void language plpgsql security definer set search_path=public as $$
begin if auth.uid() is null or p_user=auth.uid() then raise exception 'Invalid user'; end if; insert into public.blocks(blocker_id,blocked_id) values(auth.uid(),p_user) on conflict do nothing; update public.matches set status='ended' where status in ('pending','connected') and ((user_a=auth.uid() and user_b=p_user) or (user_b=auth.uid() and user_a=p_user)); end; $$;
revoke all on function public.block_user(uuid) from public; grant execute on function public.block_user(uuid) to authenticated;

-- Message deletion is participant-only; chat read/send remains restricted to mutually connected matches.
drop policy if exists "messages participant delete" on public.messages;
create policy "messages participant delete" on public.messages for delete to authenticated using(sender_id=auth.uid() and exists(select 1 from public.matches m where m.id=match_id and m.status='connected' and auth.uid() in(m.user_a,m.user_b)));

-- Restrict profile fields: the only direct profile access is own profile. Do not grant broad public select.
-- Admin role assignment must be done out-of-band by a trusted project owner, never by a client update.
create or replace function public.protect_profile_fields() returns trigger language plpgsql as $$
begin
 if auth.uid() is not null and auth.uid()=old.id then
   new.full_name:=old.full_name; new.birthday:=old.birthday; new.date_of_birth:=old.date_of_birth; new.role:=old.role;
 end if;
 return new;
end; $$;
drop trigger if exists protect_profile_fields_trigger on public.profiles;
create trigger protect_profile_fields_trigger before update on public.profiles for each row execute function public.protect_profile_fields();

-- Ensure age verification is not self-asserted as a trusted fact. age_verified must be set by a verified-age workflow/admin.
comment on column public.profiles.age_verified is 'Set only by trusted age-verification workflow; never by client self-attestation.';
comment on function public.find_next_match() is 'Server-side candidate selection; 18+ and age_verified required.';
