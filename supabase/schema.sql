-- 中史大冒險：Supabase 免費雲端資料庫建表腳本
-- 使用方法：打開 Supabase Dashboard -> SQL Editor -> New Query -> 貼上全文並按 Run

create table if not exists public.study_profiles (
  code text primary key,
  display_name text not null,
  pin_hash text,
  state_json jsonb not null default '{}'::jsonb,
  xp integer not null default 0,
  stars integer not null default 0,
  wrong_count integer not null default 0,
  updated_at timestamptz not null default now()
);

create index if not exists idx_study_profiles_xp
  on public.study_profiles (xp desc, updated_at desc);

-- 開啟 Row Level Security 並設定政策（供 Vercel Serverless API 透過 anon key 或 service_role key 讀寫）
alter table public.study_profiles enable row level security;

drop policy if exists "Allow API read study_profiles" on public.study_profiles;
create policy "Allow API read study_profiles"
  on public.study_profiles
  for select
  using (true);

drop policy if exists "Allow API insert study_profiles" on public.study_profiles;
create policy "Allow API insert study_profiles"
  on public.study_profiles
  for insert
  with check (true);

drop policy if exists "Allow API update study_profiles" on public.study_profiles;
create policy "Allow API update study_profiles"
  on public.study_profiles
  for update
  using (true)
  with check (true);
