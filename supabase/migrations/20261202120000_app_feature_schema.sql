alter table public.vendor_products
  add column if not exists cost_price numeric(12, 2) check (cost_price is null or cost_price >= 0);

alter table public.vendors
  add column if not exists opening_hours jsonb not null default '{}'::jsonb;

create table if not exists public.vendor_categories (
  vendor_id uuid not null references public.vendors(id) on delete cascade,
  category_id uuid not null references public.categories(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (vendor_id, category_id)
);

alter table public.vendor_categories enable row level security;
drop policy if exists vendor_categories_member_access on public.vendor_categories;
create policy vendor_categories_member_access on public.vendor_categories for all to authenticated
  using ((select public.is_vendor_member(vendor_id)) or (select public.is_admin()))
  with check ((select public.is_vendor_member(vendor_id)) or (select public.is_admin()));

create table if not exists public.carts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.cart_items (
  id uuid primary key default gen_random_uuid(),
  cart_id uuid not null references public.carts(id) on delete cascade,
  product_id uuid not null references public.products(id) on delete cascade,
  vendor_product_id uuid not null references public.vendor_products(id) on delete cascade,
  quantity integer not null check (quantity > 0),
  unit_price numeric(12, 2) not null check (unit_price >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (cart_id, vendor_product_id)
);

create index if not exists cart_items_cart_idx on public.cart_items(cart_id);

alter table public.carts enable row level security;
alter table public.cart_items enable row level security;

drop policy if exists carts_owner_access on public.carts;
create policy carts_owner_access on public.carts for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

drop policy if exists cart_items_owner_access on public.cart_items;
create policy cart_items_owner_access on public.cart_items for all to authenticated
  using (exists (
    select 1 from public.carts c
    where c.id = cart_id and c.user_id = (select auth.uid())
  ))
  with check (exists (
    select 1 from public.carts c
    where c.id = cart_id and c.user_id = (select auth.uid())
  ));

create or replace function public.set_cart_item_snapshot()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_product public.vendor_products%rowtype;
begin
  select vp.* into v_product
  from public.vendor_products vp
  join public.products p on p.id = vp.product_id and p.is_active
  join public.vendors v on v.id = vp.vendor_id and v.status = 'active'
  where vp.id = new.vendor_product_id
    and vp.is_active
    and vp.approval_status = 'approved'
    and vp.stock_quantity - vp.reserved_quantity >= new.quantity;

  if not found then
    raise exception 'Vendor product is unavailable or has insufficient stock' using errcode = 'P0002';
  end if;

  new.product_id := v_product.product_id;
  new.unit_price := v_product.price;
  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists cart_items_snapshot_before_write on public.cart_items;
create trigger cart_items_snapshot_before_write
before insert or update on public.cart_items
for each row execute function public.set_cart_item_snapshot();

create table if not exists public.favorites (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  product_id uuid not null references public.products(id) on delete cascade,
  created_at timestamptz not null default now(),
  unique (user_id, product_id)
);

alter table public.favorites enable row level security;
drop policy if exists favorites_owner_access on public.favorites;
create policy favorites_owner_access on public.favorites for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

create table if not exists public.reviews (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products(id) on delete cascade,
  customer_id uuid not null references public.profiles(id) on delete cascade,
  vendor_id uuid not null references public.vendors(id) on delete cascade,
  order_id uuid not null references public.orders(id) on delete cascade,
  rating integer not null check (rating between 1 and 5),
  comment text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (product_id, customer_id)
);

create index if not exists reviews_product_created_idx on public.reviews(product_id, created_at desc);
alter table public.reviews enable row level security;

drop policy if exists reviews_public_read on public.reviews;
drop policy if exists reviews_owner_read on public.reviews;
create policy reviews_owner_read on public.reviews for select to authenticated
  using (customer_id = (select auth.uid()) or (select public.is_admin()));

create or replace function public.get_product_reviews(
  p_product_id uuid,
  p_limit integer default 20,
  p_offset integer default 0
)
returns table (
  id uuid,
  rating integer,
  comment text,
  created_at timestamptz,
  buyer_name text,
  buyer_avatar text,
  is_verified boolean
)
language sql
stable
security definer
set search_path = ''
as $$
  select r.id, r.rating, r.comment, r.created_at, p.full_name, null::text, true
  from public.reviews r
  join public.profiles p on p.id = r.customer_id
  where r.product_id = p_product_id
  order by r.created_at desc
  limit greatest(1, least(coalesce(p_limit, 20), 50))
  offset greatest(0, coalesce(p_offset, 0));
$$;

create or replace function public.get_product_review_summary(p_product_id uuid)
returns table (
  avg_rating numeric,
  total_reviews integer,
  rating_1 integer,
  rating_2 integer,
  rating_3 integer,
  rating_4 integer,
  rating_5 integer
)
language sql
stable
security definer
set search_path = ''
as $$
  select
    coalesce(round(avg(r.rating)::numeric, 1), 0),
    count(*)::integer,
    count(*) filter (where r.rating = 1)::integer,
    count(*) filter (where r.rating = 2)::integer,
    count(*) filter (where r.rating = 3)::integer,
    count(*) filter (where r.rating = 4)::integer,
    count(*) filter (where r.rating = 5)::integer
  from public.reviews r
  where r.product_id = p_product_id;
$$;

create or replace function public.can_review_product(p_product_id uuid)
returns table (can_review boolean, reason text)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_customer_id uuid := (select auth.uid());
begin
  if v_customer_id is null then
    return query select false, 'Please sign in to review';
  elsif not exists (
    select 1
    from public.orders o
    join public.order_items oi on oi.order_id = o.id
    join public.vendor_products vp on vp.id = oi.vendor_product_id
    where o.customer_id = v_customer_id
      and o.status = 'delivered'
      and vp.product_id = p_product_id
  ) then
    return query select false, 'Must purchase and receive delivery before reviewing';
  elsif exists (
    select 1 from public.reviews r
    where r.customer_id = v_customer_id and r.product_id = p_product_id
  ) then
    return query select false, 'Already reviewed this product';
  else
    return query select true, 'Eligible to review';
  end if;
end;
$$;

create or replace function public.create_review(
  p_product_id uuid,
  p_rating integer,
  p_comment text default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_customer_id uuid := (select auth.uid());
  v_order_id uuid;
  v_vendor_id uuid;
  v_review_id uuid;
begin
  if v_customer_id is null then
    raise exception 'Authentication required' using errcode = '28000';
  end if;
  if p_rating < 1 or p_rating > 5 then
    raise exception 'Rating must be between 1 and 5' using errcode = '22023';
  end if;

  select o.id, o.vendor_id into v_order_id, v_vendor_id
  from public.orders o
  join public.order_items oi on oi.order_id = o.id
  join public.vendor_products vp on vp.id = oi.vendor_product_id
  where o.customer_id = v_customer_id
    and o.status = 'delivered'
    and vp.product_id = p_product_id
  order by o.created_at desc
  limit 1;

  if v_order_id is null then
    raise exception 'You can only review products you have purchased and received' using errcode = '42501';
  end if;

  insert into public.reviews (product_id, customer_id, vendor_id, order_id, rating, comment)
  values (p_product_id, v_customer_id, v_vendor_id, v_order_id, p_rating, nullif(btrim(p_comment), ''))
  returning id into v_review_id;

  return v_review_id;
end;
$$;

revoke all on function public.get_product_reviews(uuid, integer, integer) from public;
grant execute on function public.get_product_reviews(uuid, integer, integer) to anon, authenticated;
revoke all on function public.get_product_review_summary(uuid) from public;
grant execute on function public.get_product_review_summary(uuid) to anon, authenticated;
revoke all on function public.can_review_product(uuid) from public, anon;
grant execute on function public.can_review_product(uuid) to authenticated;
revoke all on function public.create_review(uuid, integer, text) from public, anon;
grant execute on function public.create_review(uuid, integer, text) to authenticated;

create table if not exists public.delivery_proofs (
  id uuid primary key default gen_random_uuid(),
  assignment_id uuid not null references public.delivery_assignments(id) on delete cascade,
  order_id uuid not null references public.orders(id) on delete cascade,
  proof_type text not null check (proof_type in ('delivery', 'pickup', 'issue')),
  photos jsonb not null default '[]'::jsonb,
  signature text,
  notes text,
  created_by uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now()
);

create index if not exists delivery_proofs_assignment_created_idx on public.delivery_proofs(assignment_id, created_at desc);
alter table public.delivery_proofs enable row level security;

drop policy if exists delivery_proofs_rider_read on public.delivery_proofs;
create policy delivery_proofs_rider_read on public.delivery_proofs for select to authenticated
  using (
    created_by = (select auth.uid())
    or exists (
      select 1 from public.delivery_assignments da
      where da.id = assignment_id and da.rider_id = (select auth.uid())
    )
    or (select public.is_admin())
  );

drop policy if exists delivery_proofs_rider_insert on public.delivery_proofs;
create policy delivery_proofs_rider_insert on public.delivery_proofs for insert to authenticated
  with check (
    created_by = (select auth.uid())
    and exists (
      select 1 from public.delivery_assignments da
      where da.id = assignment_id and da.order_id = delivery_proofs.order_id
        and da.rider_id = (select auth.uid())
    )
  );

create or replace function public.rider_update_delivery(
  p_assignment_id uuid,
  p_action text,
  p_cash_collected boolean default false
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_actor uuid := (select auth.uid());
  v_assignment public.delivery_assignments%rowtype;
  v_order public.orders%rowtype;
  v_payment_method public.payment_method;
  v_payment_status public.payment_status;
begin
  if v_actor is null then
    raise exception 'Authentication required' using errcode = '28000';
  end if;
  if p_action not in ('pickup', 'deliver') then
    raise exception 'Choose pickup or deliver' using errcode = '22023';
  end if;

  select * into v_assignment
  from public.delivery_assignments
  where id = p_assignment_id and rider_id = v_actor
  for update;
  if not found then
    raise exception 'Delivery assignment not found' using errcode = 'P0002';
  end if;

  select * into v_order from public.orders where id = v_assignment.order_id for update;
  if p_action = 'pickup' then
    if v_assignment.status <> 'accepted' or v_order.status <> 'ready_for_pickup' then
      raise exception 'The shop must mark this order ready before pickup' using errcode = '22023';
    end if;
    update public.orders set status = 'picked_up' where id = v_order.id;
    update public.delivery_assignments
    set status = 'picked_up', picked_up_at = clock_timestamp()
    where id = p_assignment_id;
    return;
  end if;

  if v_assignment.status <> 'picked_up' or v_order.status <> 'picked_up' then
    raise exception 'Confirm pickup before completing delivery' using errcode = '22023';
  end if;

  select method, status into v_payment_method, v_payment_status
  from public.payments
  where order_id = v_order.id
  order by created_at desc
  limit 1
  for update;
  if not found then
    raise exception 'The order payment record is unavailable' using errcode = 'P0001';
  end if;

  if v_payment_method = 'cash_on_delivery' then
    if not coalesce(p_cash_collected, false) then
      raise exception 'Confirm that you collected the cash payment before completing delivery' using errcode = '22023';
    end if;
    if v_payment_status in ('pending', 'authorized') then
      update public.payments
      set status = 'paid', cash_collected_by = v_actor, cash_collected_at = clock_timestamp(), updated_at = now()
      where order_id = v_order.id and method = 'cash_on_delivery' and status = v_payment_status;
    elsif v_payment_status <> 'paid' then
      raise exception 'The cash-on-delivery payment cannot be collected in its current state' using errcode = '22023';
    end if;
    update public.orders set payment_status = 'paid' where id = v_order.id;
  elsif v_payment_status <> 'paid' then
    raise exception 'Payment must be confirmed before completing delivery' using errcode = '22023';
  end if;

  update public.orders set status = 'out_for_delivery' where id = v_order.id;
  update public.orders set status = 'delivered' where id = v_order.id;
  update public.delivery_assignments
  set status = 'delivered', delivered_at = clock_timestamp()
  where id = p_assignment_id;
  update public.riders
  set status = case when status = 'suspended' then status else 'available' end
  where user_id = v_actor;
end;
$$;

create or replace function public.rider_complete_delivery(
  p_assignment_id uuid,
  p_cash_collected boolean,
  p_cod_amount numeric default null,
  p_photos jsonb default '[]'::jsonb,
  p_notes text default null,
  p_signature text default null
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_actor uuid := (select auth.uid());
  v_order_id uuid;
  v_order_total numeric;
  v_payment_method public.payment_method;
begin
  select da.order_id, o.total, p.method
  into v_order_id, v_order_total, v_payment_method
  from public.delivery_assignments da
  join public.orders o on o.id = da.order_id
  join public.payments p on p.order_id = o.id
  where da.id = p_assignment_id and da.rider_id = v_actor
  order by p.created_at desc
  limit 1;

  if v_actor is null or v_order_id is null then
    raise exception 'Delivery assignment not found' using errcode = 'P0002';
  end if;
  if v_payment_method = 'cash_on_delivery'
    and coalesce(p_cash_collected, false)
    and p_cod_amount is not null
    and abs(p_cod_amount - v_order_total) > 0.01 then
    raise exception 'Collected cash must match the order total' using errcode = '22023';
  end if;
  if jsonb_typeof(coalesce(p_photos, '[]'::jsonb)) <> 'array' then
    raise exception 'Delivery photos must be a JSON array' using errcode = '22023';
  end if;

  perform public.rider_update_delivery(p_assignment_id, 'deliver', p_cash_collected);

  if jsonb_array_length(coalesce(p_photos, '[]'::jsonb)) > 0
    or nullif(btrim(p_notes), '') is not null
    or nullif(btrim(p_signature), '') is not null then
    insert into public.delivery_proofs (
      assignment_id, order_id, proof_type, photos, signature, notes, created_by
    ) values (
      p_assignment_id, v_order_id, 'delivery', coalesce(p_photos, '[]'::jsonb),
      nullif(btrim(p_signature), ''), nullif(btrim(p_notes), ''), v_actor
    );
  end if;
end;
$$;

revoke all on function public.rider_update_delivery(uuid, text, boolean) from public, anon;
grant execute on function public.rider_update_delivery(uuid, text, boolean) to authenticated;
revoke all on function public.rider_complete_delivery(uuid, boolean, numeric, jsonb, text, text) from public, anon;
grant execute on function public.rider_complete_delivery(uuid, boolean, numeric, jsonb, text, text) to authenticated;

create table if not exists public.conversations (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null unique references public.orders(id) on delete cascade,
  delivery_assignment_id uuid references public.delivery_assignments(id) on delete set null,
  customer_id uuid not null references public.profiles(id) on delete cascade,
  vendor_id uuid not null references public.vendors(id) on delete cascade,
  rider_id uuid references public.riders(user_id) on delete set null,
  status text not null default 'active' check (status in ('active', 'closed', 'archived')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  last_message_at timestamptz
);

create table if not exists public.messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.conversations(id) on delete cascade,
  sender_id uuid not null references public.profiles(id) on delete cascade,
  sender_role text not null check (sender_role in ('customer', 'vendor', 'rider', 'system')),
  content text not null check (length(content) between 1 and 4000),
  message_type text not null default 'text' check (message_type in ('text', 'image', 'location', 'system')),
  metadata jsonb not null default '{}'::jsonb,
  is_read boolean not null default false,
  read_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists conversations_customer_idx on public.conversations(customer_id, last_message_at desc);
create index if not exists conversations_vendor_idx on public.conversations(vendor_id, last_message_at desc);
create index if not exists conversations_rider_idx on public.conversations(rider_id, last_message_at desc);
create index if not exists messages_conversation_created_idx on public.messages(conversation_id, created_at);
create index if not exists messages_unread_idx on public.messages(conversation_id, is_read) where is_read = false;

alter table public.conversations enable row level security;
alter table public.messages enable row level security;

drop policy if exists conversations_participant_read on public.conversations;
create policy conversations_participant_read on public.conversations for select to authenticated
  using (
    customer_id = (select auth.uid())
    or (select public.is_vendor_member(vendor_id))
    or rider_id = (select auth.uid())
  );

drop policy if exists conversations_participant_update on public.conversations;

drop policy if exists messages_participant_read on public.messages;
create policy messages_participant_read on public.messages for select to authenticated
  using (exists (
    select 1 from public.conversations c
    where c.id = conversation_id
      and (c.customer_id = (select auth.uid())
        or (select public.is_vendor_member(c.vendor_id))
        or c.rider_id = (select auth.uid()))
  ));

drop policy if exists messages_participant_insert on public.messages;

create or replace function public.get_or_create_conversation(
  p_order_id uuid,
  p_initiator_role text,
  p_initiator_id uuid
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := (select auth.uid());
  v_customer_id uuid;
  v_vendor_id uuid;
  v_rider_id uuid;
  v_assignment_id uuid;
  v_conversation_id uuid;
  v_sender_role text;
begin
  if v_user_id is null or p_initiator_id is distinct from v_user_id then
    raise exception 'Authentication required' using errcode = '42501';
  end if;

  select o.customer_id, o.vendor_id, da.rider_id, da.id
  into v_customer_id, v_vendor_id, v_rider_id, v_assignment_id
  from public.orders o
  left join lateral (
    select da.rider_id, da.id
    from public.delivery_assignments da
    where da.order_id = o.id and da.status in ('accepted', 'picked_up', 'delivered')
    order by da.updated_at desc
    limit 1
  ) da on true
  where o.id = p_order_id;

  if not found then
    raise exception 'Order not found' using errcode = 'P0002';
  end if;

  if v_customer_id <> v_user_id
    and not public.is_vendor_member(v_vendor_id)
    and v_rider_id is distinct from v_user_id then
    raise exception 'Not an order participant' using errcode = '42501';
  end if;

  if v_customer_id = v_user_id then
    v_sender_role := 'customer';
  elsif v_rider_id = v_user_id then
    v_sender_role := 'rider';
  else
    v_sender_role := 'vendor';
  end if;

  insert into public.conversations (order_id, delivery_assignment_id, customer_id, vendor_id, rider_id)
  values (p_order_id, v_assignment_id, v_customer_id, v_vendor_id, v_rider_id)
  on conflict (order_id) do update
    set rider_id = coalesce(public.conversations.rider_id, excluded.rider_id),
        delivery_assignment_id = coalesce(public.conversations.delivery_assignment_id, excluded.delivery_assignment_id)
  returning id into v_conversation_id;

  if not exists (select 1 from public.messages m where m.conversation_id = v_conversation_id) then
    insert into public.messages (conversation_id, sender_id, sender_role, content, message_type)
    values (v_conversation_id, v_user_id, v_sender_role, 'Conversation started', 'system');
  end if;

  return v_conversation_id;
end;
$$;

create or replace function public.send_message(
  p_conversation_id uuid,
  p_content text,
  p_message_type text default 'text',
  p_metadata jsonb default '{}'::jsonb
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := (select auth.uid());
  v_customer_id uuid;
  v_vendor_id uuid;
  v_rider_id uuid;
  v_sender_role text;
  v_message_id uuid;
begin
  if v_user_id is null then
    raise exception 'Authentication required' using errcode = '28000';
  end if;
  if length(btrim(p_content)) not between 1 and 4000 then
    raise exception 'Message length must be between 1 and 4000 characters' using errcode = '22023';
  end if;

  select c.customer_id, c.vendor_id, c.rider_id
  into v_customer_id, v_vendor_id, v_rider_id
  from public.conversations c
  where c.id = p_conversation_id;

  if not found then
    raise exception 'Conversation not found' using errcode = 'P0002';
  end if;
  if v_customer_id = v_user_id then
    v_sender_role := 'customer';
  elsif v_rider_id = v_user_id then
    v_sender_role := 'rider';
  elsif public.is_vendor_member(v_vendor_id) then
    v_sender_role := 'vendor';
  else
    raise exception 'Not a conversation participant' using errcode = '42501';
  end if;

  insert into public.messages (conversation_id, sender_id, sender_role, content, message_type, metadata)
  values (p_conversation_id, v_user_id, v_sender_role, btrim(p_content), p_message_type, coalesce(p_metadata, '{}'::jsonb))
  returning id into v_message_id;

  update public.conversations set last_message_at = now(), updated_at = now()
  where id = p_conversation_id;

  return v_message_id;
end;
$$;

create or replace function public.mark_messages_read(p_conversation_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not exists (
    select 1 from public.conversations c
    where c.id = p_conversation_id
      and (c.customer_id = (select auth.uid())
        or public.is_vendor_member(c.vendor_id)
        or c.rider_id = (select auth.uid()))
  ) then
    raise exception 'Not a conversation participant' using errcode = '42501';
  end if;

  update public.messages
  set is_read = true, read_at = now()
  where conversation_id = p_conversation_id
    and sender_id <> (select auth.uid())
    and not is_read;
end;
$$;

create or replace function public.get_unread_message_count()
returns integer
language sql
stable
security invoker
set search_path = ''
as $$
  select count(*)::integer
  from public.messages m
  join public.conversations c on c.id = m.conversation_id
  where m.sender_id <> (select auth.uid())
    and not m.is_read
    and (c.customer_id = (select auth.uid())
      or public.is_vendor_member(c.vendor_id)
      or c.rider_id = (select auth.uid()));
$$;

revoke all on function public.get_or_create_conversation(uuid, text, uuid) from public, anon;
grant execute on function public.get_or_create_conversation(uuid, text, uuid) to authenticated;
revoke all on function public.send_message(uuid, text, text, jsonb) from public, anon;
grant execute on function public.send_message(uuid, text, text, jsonb) to authenticated;
revoke all on function public.mark_messages_read(uuid) from public, anon;
grant execute on function public.mark_messages_read(uuid) to authenticated;
revoke all on function public.get_unread_message_count() from public, anon;
grant execute on function public.get_unread_message_count() to authenticated;

create table if not exists public.push_tokens (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  token text not null,
  device_type text not null check (device_type in ('ios', 'android', 'web')),
  app_version text not null default '',
  device_id text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, token)
);

create table if not exists public.web_push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  endpoint text not null,
  p256dh_key text not null,
  auth_key text not null,
  user_agent text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, endpoint)
);

alter table public.push_tokens enable row level security;
alter table public.web_push_subscriptions enable row level security;

drop policy if exists push_tokens_owner_access on public.push_tokens;
create policy push_tokens_owner_access on public.push_tokens for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
drop policy if exists web_push_subscriptions_owner_access on public.web_push_subscriptions;
create policy web_push_subscriptions_owner_access on public.web_push_subscriptions for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

create table if not exists public.vendor_payout_accounts (
  id uuid primary key default gen_random_uuid(),
  vendor_id uuid not null unique references public.vendors(id) on delete cascade,
  account_name text not null,
  account_number text not null,
  bank_name text not null,
  bank_branch text,
  pan_number text,
  vat_number text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.vendor_payout_accounts enable row level security;
drop policy if exists vendor_payout_accounts_owner_read on public.vendor_payout_accounts;
create policy vendor_payout_accounts_owner_read on public.vendor_payout_accounts for select to authenticated
  using (
    exists (select 1 from public.vendors v where v.id = vendor_id and v.owner_id = (select auth.uid()))
    or (select public.is_admin())
  );
drop policy if exists vendor_payout_accounts_owner_write on public.vendor_payout_accounts;
create policy vendor_payout_accounts_owner_write on public.vendor_payout_accounts for all to authenticated
  using (exists (select 1 from public.vendors v where v.id = vendor_id and v.owner_id = (select auth.uid())))
  with check (exists (select 1 from public.vendors v where v.id = vendor_id and v.owner_id = (select auth.uid())));

create table if not exists public.rider_incentives (
  id uuid primary key default gen_random_uuid(),
  rider_id uuid not null references public.riders(user_id) on delete cascade,
  delivery_assignment_id uuid not null unique references public.delivery_assignments(id) on delete cascade,
  order_id uuid not null references public.orders(id) on delete cascade,
  margin_amount numeric(12, 2) not null check (margin_amount >= 0),
  incentive_rate numeric(5, 4) not null default 0.02 check (incentive_rate between 0 and 1),
  incentive_amount numeric(12, 2) not null check (incentive_amount >= 0),
  status text not null default 'earned' check (status in ('earned', 'paid', 'void')),
  paid_out_at timestamptz,
  paid_out_by uuid references public.profiles(id) on delete set null,
  payout_reference text,
  created_at timestamptz not null default now()
);

alter table public.rider_incentives enable row level security;
drop policy if exists rider_incentives_rider_read on public.rider_incentives;
create policy rider_incentives_rider_read on public.rider_incentives for select to authenticated
  using (rider_id = (select auth.uid()) or (select public.is_admin()));

create table if not exists public.vendor_notifications (
  id uuid primary key default gen_random_uuid(),
  vendor_id uuid not null references public.vendors(id) on delete cascade,
  order_id uuid references public.orders(id) on delete set null,
  type text not null,
  title text not null,
  body text not null,
  data jsonb not null default '{}'::jsonb,
  sent_at timestamptz not null default now(),
  read_at timestamptz,
  push_token text,
  push_sent boolean not null default false,
  push_response jsonb
);

create index if not exists vendor_notifications_vendor_sent_idx on public.vendor_notifications(vendor_id, sent_at desc);
alter table public.vendor_notifications enable row level security;
drop policy if exists vendor_notifications_member_read on public.vendor_notifications;
create policy vendor_notifications_member_read on public.vendor_notifications for select to authenticated
  using ((select public.is_vendor_member(vendor_id)) or (select public.is_admin()));
drop policy if exists vendor_notifications_member_update on public.vendor_notifications;
create policy vendor_notifications_member_update on public.vendor_notifications for update to authenticated
  using ((select public.is_vendor_member(vendor_id)))
  with check ((select public.is_vendor_member(vendor_id)));

create table if not exists public.audit_logs (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid references public.profiles(id) on delete set null,
  actor_role text,
  action text not null,
  resource_type text not null,
  resource_id uuid,
  old_values jsonb,
  new_values jsonb,
  metadata jsonb not null default '{}'::jsonb,
  ip_address inet,
  user_agent text,
  created_at timestamptz not null default now()
);

create index if not exists audit_logs_actor_created_idx on public.audit_logs(actor_id, created_at desc);
create index if not exists audit_logs_resource_idx on public.audit_logs(resource_type, resource_id);
alter table public.audit_logs enable row level security;
drop policy if exists audit_logs_admin_read on public.audit_logs;
create policy audit_logs_admin_read on public.audit_logs for select to authenticated
  using ((select public.has_admin_permission('view_analytics', (select auth.uid()))));

create or replace function public.calculate_commission(p_order_id uuid)
returns table (commission_amount numeric, vendor_payout numeric, commission_rate numeric)
language sql
stable
security invoker
set search_path = ''
as $$
  select
    round(o.subtotal * o.commission_rate_snapshot, 2),
    round(o.subtotal * (1 - o.commission_rate_snapshot), 2),
    o.commission_rate_snapshot
  from public.orders o
  where o.id = p_order_id
    and public.can_access_financial_order(o.id);
$$;

create or replace function public.calculate_rider_incentive(
  p_order_id uuid,
  p_delivery_assignment_id uuid
)
returns table (margin_amount numeric, incentive_amount numeric, incentive_rate numeric)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_rider_id uuid;
  v_margin numeric(12, 2);
  v_rate numeric(5, 4) := 0.02;
  v_incentive numeric(12, 2);
begin
  select da.rider_id into v_rider_id
  from public.delivery_assignments da
  where da.id = p_delivery_assignment_id
    and da.order_id = p_order_id
    and da.status = 'delivered';

  if v_rider_id is null then
    raise exception 'Delivered assignment not found' using errcode = 'P0002';
  end if;
  if v_rider_id <> (select auth.uid()) and not public.is_admin() then
    raise exception 'Not authorized for this delivery' using errcode = '42501';
  end if;

  select coalesce(sum(oi.quantity * greatest(oi.unit_price_snapshot - vp.cost_price, 0)), 0)::numeric(12, 2)
  into v_margin
  from public.order_items oi
  join public.vendor_products vp on vp.id = oi.vendor_product_id
  where oi.order_id = p_order_id and vp.cost_price is not null;

  v_incentive := round(v_margin * v_rate, 2);
  insert into public.rider_incentives (rider_id, delivery_assignment_id, order_id, margin_amount, incentive_rate, incentive_amount)
  values (v_rider_id, p_delivery_assignment_id, p_order_id, v_margin, v_rate, v_incentive)
  on conflict (delivery_assignment_id) do update
    set margin_amount = excluded.margin_amount,
        incentive_rate = excluded.incentive_rate,
        incentive_amount = excluded.incentive_amount
  where public.rider_incentives.status = 'earned';

  return query select v_margin, v_incentive, v_rate;
end;
$$;

create or replace function public.admin_verify_payment(p_payment_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_order_id uuid;
begin
  if not public.is_admin() then
    raise exception 'Insufficient permissions' using errcode = '42501';
  end if;

  update public.payments
  set status = 'paid',
      cash_collected_by = case when method = 'cash_on_delivery' then (select auth.uid()) else cash_collected_by end,
      cash_collected_at = case when method = 'cash_on_delivery' then now() else cash_collected_at end,
      updated_at = now()
  where id = p_payment_id and status in ('pending', 'authorized')
  returning order_id into v_order_id;

  if v_order_id is null then
    if exists (select 1 from public.payments where id = p_payment_id and status = 'paid') then
      return;
    end if;
    raise exception 'Payment not found or not verifiable' using errcode = 'P0002';
  end if;

  update public.orders set payment_status = 'paid', updated_at = now()
  where id = v_order_id;
end;
$$;

create or replace function public.admin_process_rider_payout(
  p_incentive_id uuid,
  p_reference text
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.is_admin() then
    raise exception 'Insufficient permissions' using errcode = '42501';
  end if;

  update public.rider_incentives
  set status = 'paid', paid_out_at = now(), paid_out_by = (select auth.uid()), payout_reference = p_reference
  where id = p_incentive_id and status = 'earned';

  if not found then
    raise exception 'Incentive not found or already paid' using errcode = 'P0002';
  end if;
end;
$$;

create or replace function public.customer_get_order_rider_location(p_order_id uuid)
returns table (latitude double precision, longitude double precision, location_updated_at timestamptz)
language sql
stable
security invoker
set search_path = ''
as $$
  select
    extensions.st_y(rlh.location::extensions.geometry),
    extensions.st_x(rlh.location::extensions.geometry),
    rlh.recorded_at
  from public.orders o
  join public.delivery_assignments da on da.order_id = o.id
  join public.rider_location_history rlh on rlh.rider_id = da.rider_id
  where o.id = p_order_id
    and o.customer_id = (select auth.uid())
    and da.status in ('accepted', 'picked_up')
  order by rlh.recorded_at desc
  limit 1;
$$;

revoke all on function public.calculate_commission(uuid) from public, anon;
grant execute on function public.calculate_commission(uuid) to authenticated;
revoke all on function public.calculate_rider_incentive(uuid, uuid) from public, anon;
grant execute on function public.calculate_rider_incentive(uuid, uuid) to authenticated;
revoke all on function public.admin_verify_payment(uuid) from public, anon;
grant execute on function public.admin_verify_payment(uuid) to authenticated;
revoke all on function public.admin_process_rider_payout(uuid, text) from public, anon;
grant execute on function public.admin_process_rider_payout(uuid, text) to authenticated;
revoke all on function public.customer_get_order_rider_location(uuid) from public, anon;
grant execute on function public.customer_get_order_rider_location(uuid) to authenticated;

create or replace function public.admin_set_vendor_product_status(
  p_vendor_product_id uuid,
  p_is_active boolean
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.is_admin() then
    raise exception 'Insufficient permissions' using errcode = '42501';
  end if;

  update public.vendor_products
  set is_active = p_is_active, updated_at = now()
  where id = p_vendor_product_id and approval_status = 'approved';

  if not found then
    raise exception 'Approved vendor product not found' using errcode = 'P0002';
  end if;
end;
$$;

revoke all on function public.admin_set_vendor_product_status(uuid, boolean) from public, anon;
grant execute on function public.admin_set_vendor_product_status(uuid, boolean) to authenticated;

comment on table public.carts is 'Customer shopping carts, scoped to one authenticated user.';
comment on table public.cart_items is 'Current cart quantities and price snapshots by vendor listing.';
comment on table public.vendor_payout_accounts is 'Private vendor settlement account details.';
comment on table public.rider_incentives is 'Rider incentive payouts calculated from recorded vendor cost prices.';

create or replace function public.search_products_fulltext(
  p_query text,
  p_latitude double precision default null,
  p_longitude double precision default null,
  p_radius_meters integer default 10000,
  p_category_id uuid default null,
  p_min_price numeric default null,
  p_max_price numeric default null,
  p_in_stock_only boolean default true,
  p_limit integer default 40,
  p_offset integer default 0
)
returns table (
  product_id uuid,
  vendor_product_id uuid,
  vendor_id uuid,
  product_name text,
  vendor_name text,
  price numeric,
  available_stock integer,
  in_stock boolean,
  distance_meters double precision,
  estimated_delivery_minutes integer,
  category_slug text,
  rank real
)
language sql
stable
security invoker
set search_path = ''
as $$
  with query_terms as (
    select nullif(btrim(coalesce(p_query, '')), '') as value,
           websearch_to_tsquery('simple', coalesce(p_query, '')) as tsquery
  ),
  matches as (
    select
      p.id as product_id,
      vp.id as vendor_product_id,
      v.id as vendor_id,
      p.name as product_name,
      v.name as vendor_name,
      vp.price,
      greatest(vp.stock_quantity - vp.reserved_quantity, 0)::integer as available_stock,
      vp.stock_quantity > vp.reserved_quantity as in_stock,
      case when p_latitude is not null and p_longitude is not null and v.location is not null
        then extensions.st_distance(
          v.location,
          extensions.st_setsrid(extensions.st_makepoint(p_longitude, p_latitude), 4326)::extensions.geography
        )
        else null
      end as distance_meters,
      v.estimated_delivery_minutes,
      c.slug as category_slug,
      case
        when query_terms.value is null then 0::real
        when lower(p.name) = lower(query_terms.value) then 2::real
        else ts_rank_cd(
          to_tsvector('simple', concat_ws(' ', p.name, p.brand, p.model, p.description, vp.vendor_sku)),
          query_terms.tsquery
        )
      end as rank
    from public.vendor_products vp
    join public.products p on p.id = vp.product_id and p.is_active
    join public.vendors v on v.id = vp.vendor_id and v.status = 'active'
    left join public.categories c on c.id = p.category_id
    cross join query_terms
    where vp.is_active
      and vp.approval_status = 'approved'
      and (p_category_id is null or p.category_id = p_category_id)
      and (p_min_price is null or vp.price >= p_min_price)
      and (p_max_price is null or vp.price <= p_max_price)
      and (not coalesce(p_in_stock_only, true) or vp.stock_quantity > vp.reserved_quantity)
      and (
        query_terms.value is null
        or to_tsvector('simple', concat_ws(' ', p.name, p.brand, p.model, p.description, vp.vendor_sku)) @@ query_terms.tsquery
        or concat_ws(' ', p.name, p.brand, p.model, vp.vendor_sku) ilike '%' || query_terms.value || '%'
      )
      and (
        p_latitude is null or p_longitude is null
        or (v.location is not null and extensions.st_dwithin(
          v.location,
          extensions.st_setsrid(extensions.st_makepoint(p_longitude, p_latitude), 4326)::extensions.geography,
          least(greatest(coalesce(p_radius_meters, 10000), 1), 100000, v.delivery_radius_meters)
        ))
      )
  )
  select
    matches.product_id,
    matches.vendor_product_id,
    matches.vendor_id,
    matches.product_name,
    matches.vendor_name,
    matches.price,
    matches.available_stock,
    matches.in_stock,
    matches.distance_meters,
    matches.estimated_delivery_minutes,
    matches.category_slug,
    matches.rank
  from matches
  order by matches.rank desc, matches.in_stock desc, matches.distance_meters asc nulls last,
           matches.estimated_delivery_minutes asc, matches.price asc
  limit greatest(1, least(coalesce(p_limit, 40), 100))
  offset greatest(0, coalesce(p_offset, 0));
$$;

create or replace function public.search_product_suggestions(
  p_query text,
  p_limit integer default 10
)
returns table (
  product_id uuid,
  product_name text,
  brand text,
  model text,
  category_slug text
)
language sql
stable
security invoker
set search_path = ''
as $$
  select p.id, p.name, p.brand, p.model, c.slug
  from public.products p
  left join public.categories c on c.id = p.category_id
  where p.is_active
    and p.name ilike '%' || btrim(coalesce(p_query, '')) || '%'
    and exists (
      select 1
      from public.vendor_products vp
      join public.vendors v on v.id = vp.vendor_id
      where vp.product_id = p.id
        and vp.is_active
        and vp.approval_status = 'approved'
        and v.status = 'active'
    )
  order by case when lower(p.name) = lower(btrim(coalesce(p_query, ''))) then 0 else 1 end,
           p.name
  limit greatest(1, least(coalesce(p_limit, 10), 20));
$$;

revoke all on function public.search_products_fulltext(text, double precision, double precision, integer, uuid, numeric, numeric, boolean, integer, integer) from public;
grant execute on function public.search_products_fulltext(text, double precision, double precision, integer, uuid, numeric, numeric, boolean, integer, integer) to anon, authenticated;
revoke all on function public.search_product_suggestions(text, integer) from public;
grant execute on function public.search_product_suggestions(text, integer) to anon, authenticated;

comment on function public.search_products_fulltext is 'Search active, approved vendor listings with optional filters and distance.';
comment on function public.search_product_suggestions is 'Autocomplete active catalog products with an active approved vendor listing.';
