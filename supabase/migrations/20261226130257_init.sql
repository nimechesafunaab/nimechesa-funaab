-- Admins
create table admins (
  user_id uuid primary key references auth.users on delete cascade
);

create function is_admin() returns boolean
language sql security definer set search_path = '' as
$$ select exists (select 1 from public.admins where user_id = auth.uid()) $$;

-- Content
create table announcements (
  id bigint generated always as identity primary key,
  title text not null,
  body text not null,
  file_url text,
  published_at timestamptz not null default now()
);

create table events (
  id bigint generated always as identity primary key,
  title text not null,
  description text,
  location text,
  starts_at timestamptz not null
);

create table students_of_week (
  id bigint generated always as identity primary key,
  week_start date not null unique,
  name text not null,
  level text not null,
  reason text not null,
  photo_url text
);

-- Chat
create table messages (
  id bigint generated always as identity primary key,
  author text not null check (char_length(author) between 2 and 40),
  body text not null check (char_length(body) between 1 and 500),
  created_at timestamptz not null default now()
);

-- Private: used only for rate limiting
create table message_senders (
  message_id bigint primary key references messages on delete cascade,
  sender_key text not null,
  created_at timestamptz not null default now()
);
create index on message_senders (sender_key, created_at);

-- Security
alter table admins enable row level security;
alter table message_senders enable row level security;

do $$
declare t text;
begin
  foreach t in array array['announcements','events','students_of_week','messages'] loop
    execute format('alter table %I enable row level security', t);
    execute format('create policy "public read" on %I for select using (true)', t);
    execute format('create policy "admin write" on %I for all to authenticated using (is_admin()) with check (is_admin())', t);
    execute format('grant select on %I to anon', t);
    execute format('grant select, insert, update, delete on %I to authenticated, service_role', t);
  end loop;
end $$;

grant select, insert, update, delete on message_senders to service_role;

-- Live messages
alter publication supabase_realtime add table messages;

-- Delete messages older than 7 days, daily at 03:00 UTC
create extension if not exists pg_cron;
select cron.schedule('delete-old-messages', '0 3 * * *',
  $$delete from public.messages where created_at < now() - interval '7 days'$$);