-- Loyalty Program: points, tiers, referrals

-- Loyalty tiers reference table
create table public.loyalty_tiers (
  id text primary key, -- 'bronze', 'silver', 'gold', 'platinum'
  name text not null,
  min_points integer not null unique,
  points_per_100_npr numeric(4,2) not null default 1.00,
  benefits jsonb not null default '[]'::jsonb,
  sort_order integer not null default 0,
  created_at timestamptz not null default now()
);

insert into public.loyalty_tiers (id, name, min_points, points_per_100_npr, benefits, sort_order) values
  ('bronze', 'Bronze', 0, 1.00, '["Earn 1 point per Rs. 100 spent", "Standard support"]'::jsonb, 1),
  ('silver', 'Silver', 5000, 1.25, '["Earn 1.25 points per Rs. 100 spent", "Priority support", "Free delivery on orders > Rs. 2000"]'::jsonb, 2),
  ('gold', 'Gold', 15000, 1.50, '["Earn 1.5 points per Rs. 100 spent", "Priority support", "Free delivery on all orders", "Early access to sales"]'::jsonb, 3),
  ('platinum', 'Platinum', 50000, 2.00, '["Earn 2 points per Rs. 100 spent", "24/7 dedicated support", "Free delivery + express options", "Exclusive deals", "Birthday bonus points"]'::jsonb, 4);

-- Loyalty profile per user (aggregated state)
create table public.loyalty_profiles (
  user_id uuid primary key references public.profiles(id) on delete cascade deferrable initially deferred,
  points integer not null default 0 check (points >= 0),
  total_spent numeric(12,2) not null default 0 check (total_spent >= 0),
  orders_count integer not null default 0 check (orders_count >= 0),
  referral_code text unique not null default upper(substring(gen_random_uuid()::text from 1 for 8)),
  referred_by uuid references public.profiles(id) on delete set null deferrable initially deferred,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Point transaction ledger (immutable history)
create table public.loyalty_points (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.profiles(id) on delete cascade deferrable initially deferred,
  order_id uuid references public.orders(id) on delete set null,
  type text not null check (type in ('earned', 'redeemed', 'expired', 'adjusted', 'referral_bonus', 'signup_bonus')),
  points integer not null,
  balance_after integer not null check (balance_after >= 0),
  description text,
  metadata jsonb default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index loyalty_points_user_created_idx on public.loyalty_points(user_id, created_at desc);
create index loyalty_points_order_idx on public.loyalty_points(order_id);

-- Referrals
create table public.referrals (
  id bigint generated always as identity primary key,
  referrer_id uuid not null references public.profiles(id) on delete cascade,
  referred_id uuid not null references public.profiles(id) on delete cascade,
  referrer_bonus_points integer not null default 0,
  referred_bonus_points integer not null default 0,
  status text not null default 'pending' check (status in ('pending', 'completed', 'expired')),
  completed_at timestamptz,
  created_at timestamptz not null default now(),
  unique (referred_id) -- a user can only be referred once
);

create index referrals_referrer_idx on public.referrals(referrer_id);

-- Enable RLS
alter table public.loyalty_tiers enable row level security;
alter table public.loyalty_profiles enable row level security;
alter table public.loyalty_points enable row level security;
alter table public.referrals enable row level security;

-- Policies
create policy loyalty_tiers_read on public.loyalty_tiers for select to anon, authenticated using (true);
create policy loyalty_tiers_admin on public.loyalty_tiers for all to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));

create policy loyalty_profiles_self_read on public.loyalty_profiles for select to authenticated using (user_id = (select auth.uid()));
create policy loyalty_profiles_admin_read on public.loyalty_profiles for select to authenticated using ((select public.is_admin()));
create policy loyalty_profiles_self_update on public.loyalty_profiles for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy loyalty_profiles_admin_manage on public.loyalty_profiles for all to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));

create policy loyalty_points_self_read on public.loyalty_points for select to authenticated using (user_id = (select auth.uid()));
create policy loyalty_points_admin_read on public.loyalty_points for select to authenticated using ((select public.is_admin()));

create policy referrals_self_read on public.referrals for select to authenticated using (referrer_id = (select auth.uid()) or referred_id = (select auth.uid()));
create policy referrals_admin_read on public.referrals for select to authenticated using ((select public.is_admin()));

-- Triggers for updated_at
create trigger loyalty_profiles_set_updated_at before update on public.loyalty_profiles
for each row execute function public.set_updated_at();

-- Function to get user's current tier
create or replace function public.get_user_tier(p_user_id uuid)
returns table (tier_id text, tier_name text, min_points integer, points_per_100 numeric, benefits jsonb)
language sql stable security definer set search_path = '' as $$
  select lt.id, lt.name, lt.min_points, lt.points_per_100_npr, lt.benefits
  from public.loyalty_tiers lt
  join public.loyalty_profiles lp on lp.user_id = p_user_id
  where lt.min_points <= lp.points
  order by lt.min_points desc
  limit 1;
$$;

revoke all on function public.get_user_tier(uuid) from public, anon;
grant execute on function public.get_user_tier(uuid) to authenticated;

-- Function to get next tier info
create or replace function public.get_next_tier(p_user_id uuid)
returns table (next_tier_id text, next_tier_name text, next_tier_threshold integer)
language sql stable security definer set search_path = '' as $$
  select lt.id, lt.name, lt.min_points
  from public.loyalty_tiers lt
  join public.loyalty_profiles lp on lp.user_id = p_user_id
  where lt.min_points > lp.points
  order by lt.min_points asc
  limit 1;
$$;

revoke all on function public.get_next_tier(uuid) from public, anon;
grant execute on function public.get_next_tier(uuid) to authenticated;

-- Function to get full loyalty profile (for mobile app)
create or replace function public.get_loyalty_profile(p_user_id uuid)
returns table (
  user_id uuid,
  points integer,
  tier_id text,
  tier_name text,
  total_spent numeric,
  orders_count integer,
  next_tier_threshold integer,
  next_tier_name text,
  tier_benefits jsonb
)
language sql stable security definer set search_path = '' as $$
  select 
    lp.user_id,
    lp.points,
    lt.id as tier_id,
    lt.name as tier_name,
    lp.total_spent,
    lp.orders_count,
    nt.min_points as next_tier_threshold,
    nt.name as next_tier_name,
    lt.benefits as tier_benefits
  from public.loyalty_profiles lp
  join public.loyalty_tiers lt on lt.min_points = (
    select max(min_points) from public.loyalty_tiers where min_points <= lp.points
  )
  left join lateral (
    select min_points, name from public.loyalty_tiers
    where min_points > lp.points
    order by min_points asc limit 1
  ) nt on true
  where lp.user_id = p_user_id;
$$;

revoke all on function public.get_loyalty_profile(uuid) from public, anon;
grant execute on function public.get_loyalty_profile(uuid) to authenticated;

-- Function to earn points on order delivery
create or replace function public.earn_loyalty_points(
  p_order_id uuid,
  p_user_id uuid
)
returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_order record;
  v_tier record;
  v_points_earned integer;
  v_new_balance integer;
  v_new_total_spent numeric;
  v_new_orders_count integer;
begin
  -- Verify order exists, is delivered, and belongs to user
  select o.id, o.customer_id, o.total, o.vendor_id
  into v_order
  from public.orders o
  where o.id = p_order_id
    and o.customer_id = p_user_id
    and o.status = 'delivered'
  for update of o;
  
  if not found then
    raise exception 'Order not found, not delivered, or not yours' using errcode = 'P0001';
  end if;

  -- Check if points already earned for this order
  if exists (select 1 from public.loyalty_points where order_id = p_order_id and type = 'earned') then
    raise exception 'Points already earned for this order' using errcode = '22023';
  end if;

  -- Get user's current tier for points multiplier
  select * into v_tier from public.get_user_tier(p_user_id);
  if not found then
    v_tier := ('bronze', 'Bronze', 0, 1.00, '[]'::jsonb);
  end if;

  -- Calculate points: (order_total / 100) * points_per_100_npr
  v_points_earned := floor((v_order.total / 100) * v_tier.points_per_100);

  -- Get current loyalty profile
  select points, total_spent, orders_count
  into v_new_balance, v_new_total_spent, v_new_orders_count
  from public.loyalty_profiles
  where user_id = p_user_id
  for update;

  if not found then
    -- Create profile if doesn't exist
    insert into public.loyalty_profiles (user_id, points, total_spent, orders_count)
    values (p_user_id, v_points_earned, v_order.total, 1)
    on conflict (user_id) do nothing;
    
    v_new_balance := v_points_earned;
    v_new_total_spent := v_order.total;
    v_new_orders_count := 1;
  else
    -- Update profile
    v_new_balance := v_new_balance + v_points_earned;
    v_new_total_spent := v_new_total_spent + v_order.total;
    v_new_orders_count := v_new_orders_count + 1;

    update public.loyalty_profiles
    set points = v_new_balance,
        total_spent = v_new_total_spent,
        orders_count = v_new_orders_count
    where user_id = p_user_id;
  end if;

  -- Record the point transaction
  insert into public.loyalty_points (user_id, order_id, type, points, balance_after, description)
  values (p_user_id, p_order_id, 'earned', v_points_earned, v_new_balance, 
    format('Earned %s points from order %s', v_points_earned, p_order_id));

  -- Check for tier upgrade notification (could trigger push notification)
  -- This is handled by the app layer reading the new tier
end;
$$;

revoke all on function public.earn_loyalty_points(uuid, uuid) from public, anon;
grant execute on function public.earn_loyalty_points(uuid, uuid) to authenticated;

-- Function to apply referral code during signup
create or replace function public.apply_referral_code(
  p_referral_code text,
  p_referred_id uuid
)
returns table (success boolean, referrer_name text, bonus_points integer, message text)
language plpgsql security definer set search_path = '' as $$
declare
  v_referrer record;
  v_referrer_bonus integer := 500;
  v_referred_bonus integer := 200;
  v_existing_referral boolean;
begin
  if p_referral_code is null or trim(p_referral_code) = '' then
    return query select false, null, 0, 'Invalid referral code';
  end if;

  if p_referred_id is null then
    return query select false, null, 0, 'Authentication required';
  end if;

  -- Find referrer by code
  select id, full_name into v_referrer
  from public.profiles p
  join public.loyalty_profiles lp on lp.user_id = p.id
  where lp.referral_code = upper(trim(p_referral_code));

  if not found then
    return query select false, null, 0, 'Referral code not found';
  end if;

  if v_referrer.id = p_referred_id then
    return query select false, null, 0, 'Cannot use your own referral code';
  end if;

  -- Check if already referred
  select exists(select 1 from public.referrals where referred_id = p_referred_id)
  into v_existing_referral;
  
  if v_existing_referral then
    return query select false, null, 0, 'You have already used a referral code';
  end if;

  -- Create referral record
  insert into public.referrals (referrer_id, referred_id, referrer_bonus_points, referred_bonus_points, status)
  values (v_referrer.id, p_referred_id, v_referrer_bonus, v_referred_bonus, 'completed')
  on conflict (referred_id) do nothing;

  -- Award bonus points to referrer
  update public.loyalty_profiles
  set points = points + v_referrer_bonus
  where user_id = v_referrer.id;

  insert into public.loyalty_points (user_id, type, points, balance_after, description, metadata)
  select user_id, 'referral_bonus', v_referrer_bonus, points, 
    format('Referral bonus for %s', p_referred_id),
    jsonb_build_object('referred_user_id', p_referred_id)
  from public.loyalty_profiles where user_id = v_referrer.id;

  -- Award bonus points to referred user
  update public.loyalty_profiles
  set points = points + v_referred_bonus,
      referred_by = v_referrer.id
  where user_id = p_referred_id;

  insert into public.loyalty_points (user_id, type, points, balance_after, description, metadata)
  select user_id, 'referral_bonus', v_referred_bonus, points,
    format('Welcome bonus from referral by %s', v_referrer.id),
    jsonb_build_object('referrer_user_id', v_referrer.id)
  from public.loyalty_profiles where user_id = p_referred_id;

  return query select true, v_referrer.full_name, v_referred_bonus, 'Referral applied successfully!';
end;
$$;

revoke all on function public.apply_referral_code(text, uuid) from public, anon;
grant execute on function public.apply_referral_code(text, uuid) to authenticated;

-- Function to redeem points (for future use - e.g., discounts)
create or replace function public.redeem_loyalty_points(
  p_user_id uuid,
  p_points integer,
  p_description text default 'Points redemption'
)
returns table (success boolean, new_balance integer, message text)
language plpgsql security definer set search_path = '' as $$
declare
  v_current_points integer;
  v_new_balance integer;
begin
  if p_points <= 0 then
    return query select false, 0, 'Invalid points amount';
  end if;

  select points into v_current_points
  from public.loyalty_profiles
  where user_id = p_user_id
  for update;

  if not found or v_current_points < p_points then
    return query select false, v_current_points, 'Insufficient points';
  end if;

  v_new_balance := v_current_points - p_points;

  update public.loyalty_profiles
  set points = v_new_balance
  where user_id = p_user_id;

  insert into public.loyalty_points (user_id, type, points, balance_after, description)
  values (p_user_id, 'redeemed', -p_points, v_new_balance, p_description);

  return query select true, v_new_balance, 'Points redeemed successfully';
end;
$$;

revoke all on function public.redeem_loyalty_points(uuid, integer, text) from public, anon;
grant execute on function public.redeem_loyalty_points(uuid, integer, text) to authenticated;

-- Trigger to create loyalty profile on new user
create or replace function public.create_loyalty_profile()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.loyalty_profiles (user_id)
  values (new.id)
  on conflict (user_id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created_loyalty on auth.users;
create trigger on_auth_user_created_loyalty
after insert on auth.users
for each row execute function public.create_loyalty_profile();

-- Trigger to award points when order is delivered
create or replace function public.award_points_on_delivery()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.status = 'delivered' and old.status is distinct from 'delivered' then
    perform public.earn_loyalty_points(new.id, new.customer_id);
  end if;
  return new;
end;
$$;

drop trigger if exists orders_award_loyalty_points on public.orders;
create trigger orders_award_loyalty_points
after update of status on public.orders
for each row execute function public.award_points_on_delivery();

-- Grant select on loyalty tables to anon for tier reading
grant select on public.loyalty_tiers to anon, authenticated;

-- Comments
comment on table public.loyalty_tiers is 'Loyalty tier definitions with benefits and point multipliers';
comment on table public.loyalty_profiles is 'Aggregated loyalty state per user';
comment on table public.loyalty_points is 'Immutable ledger of all point transactions';
comment on table public.referrals is 'Referral relationships between users';
comment on function public.get_loyalty_profile is 'Get complete loyalty profile for mobile app';
comment on function public.earn_loyalty_points is 'Award points when order is delivered';
comment on function public.apply_referral_code is 'Apply referral code during signup';
comment on function public.redeem_loyalty_points is 'Redeem points for rewards (future use)';
