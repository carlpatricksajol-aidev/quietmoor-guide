-- Quiz -> personal guide: tables for the Supabase store (lib/store/supabase.ts).
-- Run once in the SQL editor of a new project (safe to run again). The app reads and
-- writes from the server only, with the project's secret key (the older name is the
-- service role key). Row level security is on with no public policies and the browser
-- roles get no grants, so nothing here is reachable with the publishable key.

create table if not exists profiles (
  id uuid primary key,
  first_name text not null,
  answers jsonb not null,      -- step 1: the quiz answers exactly as given
  profile jsonb not null,      -- step 2: the normalised profile
  created_at timestamptz not null default now()
);

create table if not exists guides (
  id uuid primary key,
  profile_id uuid not null references profiles (id) on delete cascade,
  title text not null,
  intro text not null,
  focus jsonb not null default '{}',           -- day number -> focus line
  safety_lines jsonb not null default '[]',    -- step 3: fixed lines added by the safety gate
  removed_tip_ids jsonb not null default '[]', -- step 3: library steps the gate took out
  writer text not null check (writer in ('model', 'stand-in')),
  model text,
  usage jsonb,                                 -- tokens and cost as reported by the provider
  ms integer not null,                         -- time to make the guide
  checks jsonb not null,                       -- step 6: what was rejected, rewritten, dropped
  created_at timestamptz not null default now()
);

create table if not exists guide_items (
  id uuid primary key,
  guide_id uuid not null references guides (id) on delete cascade,
  day smallint not null check (day between 1 and 7),
  position integer not null,
  tip_id text not null,        -- the approved library step this line comes from
  what text not null,
  at_time text not null,       -- "HH:MM" in the customer's own day
  how text not null,
  because text not null,
  answer_key text not null     -- the quiz answer the line points back to
);
create index if not exists guide_items_guide on guide_items (guide_id, position);

create table if not exists events (
  id uuid primary key,
  guide_id uuid not null references guides (id) on delete cascade,
  item_id uuid references guide_items (id) on delete cascade,
  type text not null check (type in ('guide_opened', 'item_done', 'item_undone')),
  created_at timestamptz not null default now()
);
create index if not exists events_guide on events (guide_id, created_at);

alter table profiles enable row level security;
alter table guides enable row level security;
alter table guide_items enable row level security;
alter table events enable row level security;

-- New Supabase projects no longer give the API roles access to new tables by default,
-- so the server role is granted it here. The browser roles (anon, authenticated) get none.
grant select, insert, update, delete on profiles, guides, guide_items, events to service_role;
revoke all on profiles, guides, guide_items, events from anon, authenticated;
