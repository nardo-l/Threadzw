alter table public.shops
  add column if not exists onboarding_answers jsonb not null default '{}'::jsonb;
