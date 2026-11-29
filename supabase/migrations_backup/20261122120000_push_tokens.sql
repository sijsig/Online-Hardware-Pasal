-- Push notification tokens for Expo push service
create table if not exists public.push_tokens (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  token text not null,
  device_type text not null check (device_type in ('ios', 'android', 'web')),
  app_version text not null,
  device_id text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, token)
);

create index if not exists idx_push_tokens_user on public.push_tokens (user_id);

alter table public.push_tokens enable row level security;

create policy "Users can manage their own push tokens"
on public.push_tokens for all
using (auth.uid() = user_id)
with check (auth.uid() = user_id);

-- Function to send push notification via Supabase Edge Function or external service
-- This is a placeholder - actual sending happens via Edge Function or external service
create or replace function public.get_user_push_tokens(p_user_id uuid)
returns table (token text, device_type text)
language sql
security definer
set search_path = ''
as $$
  select token, device_type
  from public.push_tokens
  where user_id = p_user_id;
$$;

revoke all on function public.get_user_push_tokens(uuid) from public, anon;
grant execute on function public.get_user_push_tokens(uuid) to authenticated, service_role;

comment on table public.push_tokens is 'Expo push notification tokens for each user device';
