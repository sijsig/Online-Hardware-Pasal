-- Notification queue for async push notification delivery
create table if not exists public.notification_queue (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  type text not null, -- 'order_status', 'new_order', 'delivery_assignment', 'low_stock', 'payment_received'
  title text not null,
  body text not null,
  data jsonb default '{}'::jsonb,
  sound text default 'default',
  badge integer,
  status text not null default 'pending' check (status in ('pending', 'sent', 'failed')),
  attempts integer not null default 0,
  last_error text,
  created_at timestamptz not null default now(),
  sent_at timestamptz
);

create index if not exists idx_notification_queue_user on public.notification_queue (user_id);
create index if not exists idx_notification_queue_status on public.notification_queue (status);
create index if not exists idx_notification_queue_created on public.notification_queue (created_at);

alter table public.notification_queue enable row level security;

create policy "Users can view their own notifications"
on public.notification_queue for select
using (auth.uid() = user_id);

create policy "Service role can manage notification queue"
on public.notification_queue for all
using (true)
with check (true);

-- Function to queue a notification
create or replace function public.queue_notification(
  p_user_id uuid,
  p_type text,
  p_title text,
  p_body text,
  p_data jsonb default '{}'::jsonb,
  p_sound text default 'default',
  p_badge integer default null
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.notification_queue (
    user_id, type, title, body, data, sound, badge
  ) values (
    p_user_id, p_type, p_title, p_body, p_data, p_sound, p_badge
  );
end;
$$;

revoke all on function public.queue_notification(uuid, text, text, text, jsonb, text, integer) from public, anon;
grant execute on function public.queue_notification(uuid, text, text, text, jsonb, text, integer) to authenticated, service_role;

-- Trigger function to queue order status change notifications
create or replace function public.notify_order_status_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_customer_id uuid;
  v_vendor_owner_id uuid;
  v_shop_name text;
  v_status_labels record;
begin
  -- Only act on status changes
  if old.status = new.status then
    return new;
  end if;

  -- Get customer ID
  v_customer_id := new.customer_id;

  -- Get vendor owner ID and shop name
  select v.owner_id, v.name
  into v_vendor_owner_id, v_shop_name
  from public.vendors v
  where v.id = new.vendor_id;

  -- Define status messages
  if new.status = 'confirmed' then
    if v_customer_id is not null then
      perform public.queue_notification(
        v_customer_id, 'order_status',
        'Order Confirmed ✅',
        v_shop_name || ' has confirmed your order. They''ll start preparing it soon.',
        jsonb_build_object('type', 'order_status', 'order_id', new.id, 'status', new.status)
      );
    end if;
  elsif new.status = 'preparing' then
    if v_customer_id is not null then
      perform public.queue_notification(
        v_customer_id, 'order_status',
        'Order Being Prepared 📦',
        v_shop_name || ' is now preparing your order.',
        jsonb_build_object('type', 'order_status', 'order_id', new.id, 'status', new.status)
      );
    end if;
  elsif new.status = 'ready_for_pickup' then
    if v_customer_id is not null then
      perform public.queue_notification(
        v_customer_id, 'order_status',
        'Ready for Pickup 🛵',
        'Your order from ' || v_shop_name || ' is ready. A rider will pick it up soon.',
        jsonb_build_object('type', 'order_status', 'order_id', new.id, 'status', new.status)
      );
    end if;
    -- Notify vendor that order is ready
    if v_vendor_owner_id is not null then
      perform public.queue_notification(
        v_vendor_owner_id, 'order_status',
        'Order Ready for Pickup 🛵',
        'Order #' || substr(new.id::text, 1, 8) || ' is ready for rider pickup.',
        jsonb_build_object('type', 'order_ready', 'order_id', new.id)
      );
    end if;
  elsif new.status = 'picked_up' then
    if v_customer_id is not null then
      perform public.queue_notification(
        v_customer_id, 'order_status',
        'Order Picked Up 🚚',
        'Your order has been picked up and is on the way!',
        jsonb_build_object('type', 'order_status', 'order_id', new.id, 'status', new.status)
      );
    end if;
  elsif new.status = 'out_for_delivery' then
    if v_customer_id is not null then
      perform public.queue_notification(
        v_customer_id, 'order_status',
        'Out for Delivery 🛵',
        'Your rider is on the way with your order from ' || v_shop_name || '.',
        jsonb_build_object('type', 'order_status', 'order_id', new.id, 'status', new.status)
      );
    end if;
  elsif new.status = 'delivered' then
    if v_customer_id is not null then
      perform public.queue_notification(
        v_customer_id, 'order_status',
        'Order Delivered 🎉',
        'Your order from ' || v_shop_name || ' has been delivered. Enjoy your hardware!',
        jsonb_build_object('type', 'order_status', 'order_id', new.id, 'status', new.status)
      );
    end if;
    -- Notify vendor
    if v_vendor_owner_id is not null then
      perform public.queue_notification(
        v_vendor_owner_id, 'order_status',
        'Order Delivered ✅',
        'Order #' || substr(new.id::text, 1, 8) || ' has been delivered to the customer.',
        jsonb_build_object('type', 'order_delivered', 'order_id', new.id)
      );
    end if;
  elsif new.status = 'cancelled' then
    if v_customer_id is not null then
      perform public.queue_notification(
        v_customer_id, 'order_status',
        'Order Cancelled ❌',
        'Your order from ' || v_shop_name || ' has been cancelled.',
        jsonb_build_object('type', 'order_status', 'order_id', new.id, 'status', new.status)
      );
    end if;
  elsif new.status = 'rejected' then
    if v_customer_id is not null then
      perform public.queue_notification(
        v_customer_id, 'order_status',
        'Order Rejected ❌',
        v_shop_name || ' couldn''t accept your order. Please try another shop.',
        jsonb_build_object('type', 'order_status', 'order_id', new.id, 'status', new.status)
      );
    end if;
  end if;

  return new;
end;
$$;

-- Attach trigger to orders table
drop trigger if exists trigger_notify_order_status_change on public.orders;
create trigger trigger_notify_order_status_change
after update of status on public.orders
for each row
execute function public.notify_order_status_change();

comment on table public.notification_queue is 'Queue for async push notification delivery';
