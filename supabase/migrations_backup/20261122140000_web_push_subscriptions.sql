-- Web Push API subscriptions (VAPID)
create table if not exists public.web_push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  endpoint text not null,
  p256dh_key text not null,
  auth_key text not null,
  user_agent text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, endpoint)
);

create index if not exists idx_web_push_subscriptions_user on public.web_push_subscriptions (user_id);

alter table public.web_push_subscriptions enable row level security;

create policy "Users can manage their own web push subscriptions"
on public.web_push_subscriptions for all
using (auth.uid() = user_id)
with check (auth.uid() = user_id);

-- Function to get user's web push subscriptions
create or replace function public.get_user_web_push_subscriptions(p_user_id uuid)
returns table (endpoint text, p256dh_key text, auth_key text)
language sql
security definer
set search_path = ''
as $$
  select endpoint, p256dh_key, auth_key
  from public.web_push_subscriptions
  where user_id = p_user_id;
$$;

revoke all on function public.get_user_web_push_subscriptions(uuid) from public, anon;
grant execute on function public.get_user_web_push_subscriptions(uuid) to authenticated, service_role;

comment on table public.web_push_subscriptions is 'Web Push API (VAPID) subscriptions for browser push notifications';
