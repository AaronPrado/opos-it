-- opos-it: shared content between the people who study together.
-- Only question reviews and imported questions are stored here; personal progress
-- stays in each browser.

-- People allowed to read and write. Add your e-mails after running this migration:
--   insert into public.allowed_users (email) values ('persona1@example.com'), ('persona2@example.com');
create table if not exists public.allowed_users (
  email text primary key
);
alter table public.allowed_users enable row level security;
-- No policies: the table is only readable through is_allowed() (security definer).

create or replace function public.is_allowed()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.allowed_users
    where lower(email) = lower(coalesce(auth.jwt() ->> 'email', ''))
  );
$$;

-- Review events (append only). The app applies the latest one per question.
create table if not exists public.question_reviews (
  id bigint generated always as identity primary key,
  question_id text not null,
  status text not null check (status in ('unverified', 'verified', 'discarded')),
  reviewer text not null check (length(reviewer) between 1 and 60),
  note text,
  reviewed_at timestamptz not null,
  user_id uuid not null default auth.uid(),
  created_at timestamptz not null default now(),
  unique (question_id, reviewed_at, reviewer)
);
create index if not exists question_reviews_question_idx on public.question_reviews (question_id);
alter table public.question_reviews enable row level security;

create policy "allowed users read reviews" on public.question_reviews
  for select to authenticated using (public.is_allowed());
create policy "allowed users add reviews" on public.question_reviews
  for insert to authenticated with check (public.is_allowed() and user_id = auth.uid());

-- Questions imported from the app (JSON or CSV). Validated again by each client.
create table if not exists public.imported_questions (
  id text primary key,
  module_id text not null,
  data jsonb not null,
  user_id uuid not null default auth.uid(),
  created_at timestamptz not null default now()
);
alter table public.imported_questions enable row level security;

create policy "allowed users read questions" on public.imported_questions
  for select to authenticated using (public.is_allowed());
create policy "allowed users add questions" on public.imported_questions
  for insert to authenticated with check (public.is_allowed() and user_id = auth.uid());

-- Explicit privileges, so the migration works even when the project does not grant Data API
-- access to new tables automatically. Only signed-in users get access, and RLS above still
-- limits them to the allowlist. Anonymous visitors get nothing.
revoke all on public.allowed_users from anon, authenticated;
revoke all on public.question_reviews from anon;
revoke all on public.imported_questions from anon;
grant usage on schema public to authenticated;
grant select, insert on public.question_reviews to authenticated;
grant select, insert on public.imported_questions to authenticated;
revoke execute on function public.is_allowed() from public, anon;
grant execute on function public.is_allowed() to authenticated;
