-- Run this in Supabase Dashboard > SQL Editor.
-- Public visitors can submit messages. Only approved messages are visible publicly.
create table if not exists public.christmas_wishes (
  id bigint generated always as identity primary key,
  message text not null check (char_length(message) between 1 and 350),
  display_name text check (display_name is null or char_length(display_name) <= 40),
  is_anonymous boolean not null default false,
  status text not null default 'pending' check (status in ('pending','approved','rejected')),
  created_at timestamptz not null default now()
);
create table if not exists public.christmas_letters (
  id bigint generated always as identity primary key,
  recipient text not null default 'Christmas' check (char_length(recipient) <= 60),
  message text not null check (char_length(message) between 1 and 1200),
  display_name text check (display_name is null or char_length(display_name) <= 40),
  is_anonymous boolean not null default false,
  status text not null default 'pending' check (status in ('pending','approved','rejected')),
  created_at timestamptz not null default now()
);
alter table public.christmas_wishes enable row level security;
alter table public.christmas_letters enable row level security;
drop policy if exists "Anyone can submit wishes" on public.christmas_wishes;
create policy "Anyone can submit wishes" on public.christmas_wishes for insert to anon, authenticated with check (status = 'pending');
drop policy if exists "Anyone can read approved wishes" on public.christmas_wishes;
create policy "Anyone can read approved wishes" on public.christmas_wishes for select to anon, authenticated using (status = 'approved');
drop policy if exists "Anyone can submit letters" on public.christmas_letters;
create policy "Anyone can submit letters" on public.christmas_letters for insert to anon, authenticated with check (status = 'pending');
drop policy if exists "Anyone can read approved letters" on public.christmas_letters;
create policy "Anyone can read approved letters" on public.christmas_letters for select to anon, authenticated using (status = 'approved');
-- Server-side tidy-up (v2). Runs on every insert, whatever the client sends:
--  * the message and names are trimmed
--  * an anonymous submission never stores a name
--  * status is always forced to 'pending' (even if a tampered client asks for 'approved')
create or replace function public.kafka_clean_submission() returns trigger
language plpgsql as $$
begin
  new.message := btrim(new.message);
  new.display_name := nullif(btrim(coalesce(new.display_name, '')), '');
  if new.is_anonymous then new.display_name := null; end if;
  new.status := 'pending';
  new.created_at := now();
  return new;
end $$;
drop trigger if exists kafka_clean_wishes on public.christmas_wishes;
create trigger kafka_clean_wishes before insert on public.christmas_wishes for each row execute function public.kafka_clean_submission();
drop trigger if exists kafka_clean_letters on public.christmas_letters;
create trigger kafka_clean_letters before insert on public.christmas_letters for each row execute function public.kafka_clean_submission();

-- Helpful indexes for the public walls (approved, newest first).
create index if not exists christmas_wishes_public_idx on public.christmas_wishes (created_at desc) where status = 'approved';
create index if not exists christmas_letters_public_idx on public.christmas_letters (created_at desc) where status = 'approved';

-- Enable Realtime for live updates (optional; safe to run once).
do $$ begin
  alter publication supabase_realtime add table public.christmas_wishes;
exception when duplicate_object then null; when undefined_object then null; end $$;
do $$ begin
  alter publication supabase_realtime add table public.christmas_letters;
exception when duplicate_object then null; when undefined_object then null; end $$;

-- MANUAL MODERATION:
-- Review pending rows in Table Editor. Approve a wish:
-- update public.christmas_wishes set status='approved' where id=1;
-- Approve a letter:
-- update public.christmas_letters set status='approved' where id=1;
-- Reject by setting status='rejected'. Do not share private details in public posts.

-- Quick moderation queue (paste into SQL Editor):
-- select 'wish' as kind, id, message, display_name, created_at from public.christmas_wishes where status='pending'
-- union all
-- select 'letter', id, message, display_name, created_at from public.christmas_letters where status='pending'
-- order by created_at;
--
-- Approve everything currently pending (only after you have read it!):
-- update public.christmas_wishes set status='approved' where status='pending';
-- update public.christmas_letters set status='approved' where status='pending';
