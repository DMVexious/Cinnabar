-- Run once in the Supabase SQL editor (Dashboard -> SQL Editor).
-- Shared recipe lock: the first accepted AI answer for a pair is kept forever.
create table if not exists public.recipes (
  pair text primary key,                       -- "a|b", the two characters sorted
  result text not null,
  type text not null check (type in ('FORM','WORD','MEANING','SOUND')),
  why text not null default '',
  created_at timestamptz not null default now()
);
-- Only the website's server (service role key) touches this table; the browser never does.
alter table public.recipes enable row level security;
