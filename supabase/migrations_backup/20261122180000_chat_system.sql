-- Chat/Communication system for Customer ↔ Vendor ↔ Rider

create table if not exists public.conversations (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  customer_id uuid not null references auth.users(id) on delete cascade,
  vendor_id uuid not null references public.vendors(id) on delete cascade,
  rider_id uuid references public.riders(user_id) on delete set null,
  status text not null default 'active' check (status in ('active', 'closed', 'archived')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  last_message_at timestamptz,
  unique (order_id)
);

create index if not exists idx_conversations_order on public.conversations (order_id);
create index if not exists idx_conversations_customer on public.conversations (customer_id);
create index if not exists idx_conversations_vendor on public.conversations (vendor_id);
create index if not exists idx_conversations_rider on public.conversations (rider_id);

alter table public.conversations enable row level security;

create policy "Participants can view conversation"
on public.conversations for select
using (
  customer_id = auth.uid()
  or vendor_id in (select id from public.vendors where owner_id = auth.uid())
  or vendor_id in (select vendor_id from public.vendor_staff where user_id = auth.uid() and is_active)
  or rider_id = auth.uid()
);

create policy "Participants can insert conversation"
on public.conversations for insert
with check (
  customer_id = auth.uid()
  or vendor_id in (select id from public.vendors where owner_id = auth.uid())
  or vendor_id in (select vendor_id from public.vendor_staff where user_id = auth.uid() and is_active)
  or rider_id = auth.uid()
);

create policy "Participants can update conversation"
on public.conversations for update
using (
  customer_id = auth.uid()
  or vendor_id in (select id from public.vendors where owner_id = auth.uid())
  or vendor_id in (select vendor_id from public.vendor_staff where user_id = auth.uid() and is_active)
  or rider_id = auth.uid()
);

-- Messages table
create table if not exists public.messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.conversations(id) on delete cascade,
  sender_id uuid not null references auth.users(id) on delete cascade,
  sender_role text not null check (sender_role in ('customer', 'vendor', 'rider')),
  content text not null,
  message_type text not null default 'text' check (message_type in ('text', 'image', 'location', 'system')),
  metadata jsonb default '{}'::jsonb,
  is_read boolean not null default false,
  read_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists idx_messages_conversation on public.messages (conversation_id, created_at);
create index if not exists idx_messages_sender on public.messages (sender_id);
create index if not exists idx_messages_unread on public.messages (conversation_id, is_read) where is_read = false;

alter table public.messages enable row level security;

create policy "Conversation participants can view messages"
on public.messages for select
using (
  conversation_id in (
    select id from public.conversations
    where customer_id = auth.uid()
       or vendor_id in (select id from public.vendors where owner_id = auth.uid())
       or vendor_id in (select vendor_id from public.vendor_staff where user_id = auth.uid() and is_active)
       or rider_id = auth.uid()
  )
);

create policy "Conversation participants can send messages"
on public.messages for insert
with check (
  sender_id = auth.uid()
  and conversation_id in (
    select id from public.conversations
    where customer_id = auth.uid()
       or vendor_id in (select id from public.vendors where owner_id = auth.uid())
       or vendor_id in (select vendor_id from public.vendor_staff where user_id = auth.uid() and is_active)
       or rider_id = auth.uid()
  )
);

create policy "Sender can update their own messages"
on public.messages for update
using (sender_id = auth.uid());

-- Function to get or create conversation for an order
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
  v_conversation_id uuid;
  v_order record;
  v_rider_id uuid;
begin
  -- Get order details
  select o.id, o.customer_id, o.vendor_id, da.rider_id
  into v_order
  from public.orders o
  left join public.delivery_assignments da on da.order_id = o.id and da.status in ('accepted', 'picked_up')
  where o.id = p_order_id;

  if not found then
    raise exception 'Order not found' using errcode = 'P0002';
  end if;

  -- Check if conversation exists
  select id into v_conversation_id
  from public.conversations
  where order_id = p_order_id;

  if v_conversation_id is not null then
    return v_conversation_id;
  end if;

  -- Create new conversation
  insert into public.conversations (
    order_id, customer_id, vendor_id, rider_id, status
  ) values (
    p_order_id, v_order.customer_id, v_order.vendor_id, v_order.rider_id, 'active'
  ) returning id into v_conversation_id;

  -- Send system message
  insert into public.messages (
    conversation_id, sender_id, sender_role, content, message_type, metadata
  ) values (
    v_conversation_id, p_initiator_id, p_initiator_role,
    'Conversation started for order ' || substr(p_order_id::text, 1, 8),
    'system',
    jsonb_build_object('order_id', p_order_id, 'initiator_role', p_initiator_role)
  );

  return v_conversation_id;
end;
$$;

revoke all on function public.get_or_create_conversation(uuid, text, uuid) from public, anon;
grant execute on function public.get_or_create_conversation(uuid, text, uuid) to authenticated;

-- Function to send a message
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
  v_message_id uuid;
  v_sender_role text;
  v_conversation record;
begin
  -- Verify user is participant
  select c.* into v_conversation
  from public.conversations c
  where c.id = p_conversation_id
    and (c.customer_id = auth.uid()
      or c.vendor_id in (select id from public.vendors where owner_id = auth.uid())
      or c.vendor_id in (select vendor_id from public.vendor_staff where user_id = auth.uid() and is_active)
      or c.rider_id = auth.uid());

  if not found then
    raise exception 'Not a participant in this conversation' using errcode = '42501';
  end if;

  -- Determine sender role
  if v_conversation.customer_id = auth.uid() then
    v_sender_role := 'customer';
  elsif v_conversation.rider_id = auth.uid() then
    v_sender_role := 'rider';
  else
    v_sender_role := 'vendor';
  end if;

  -- Insert message
  insert into public.messages (
    conversation_id, sender_id, sender_role, content, message_type, metadata
  ) values (
    p_conversation_id, auth.uid(), v_sender_role, p_content, p_message_type, p_metadata
  ) returning id into v_message_id;

  -- Update conversation last_message_at
  update public.conversations set last_message_at = now() where id = p_conversation_id;

  return v_message_id;
end;
$$;

revoke all on function public.send_message(uuid, text, text, jsonb) from public, anon;
grant execute on function public.send_message(uuid, text, text, jsonb) to authenticated;

-- Function to mark messages as read
create or replace function public.mark_messages_read(p_conversation_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_participant boolean;
begin
  -- Verify user is participant
  select true into v_participant
  from public.conversations
  where id = p_conversation_id
    and (customer_id = auth.uid()
      or vendor_id in (select id from public.vendors where owner_id = auth.uid())
      or vendor_id in (select vendor_id from public.vendor_staff where user_id = auth.uid() and is_active)
      or rider_id = auth.uid());

  if not v_participant then
    raise exception 'Not a participant in this conversation' using errcode = '42501';
  end if;

  -- Mark unread messages from others as read
  update public.messages
  set is_read = true, read_at = now()
  where conversation_id = p_conversation_id
    and sender_id != auth.uid()
    and is_read = false;
end;
$$;

revoke all on function public.mark_messages_read(uuid) from public, anon;
grant execute on function public.mark_messages_read(uuid) to authenticated;

-- Function to get unread message count for user
create or replace function public.get_unread_message_count()
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_count integer;
begin
  select count(*) into v_count
  from public.messages m
  join public.conversations c on c.id = m.conversation_id
  where m.sender_id != auth.uid()
    and m.is_read = false
    and (c.customer_id = auth.uid()
      or c.vendor_id in (select id from public.vendors where owner_id = auth.uid())
      or c.vendor_id in (select vendor_id from public.vendor_staff where user_id = auth.uid() and is_active)
      or c.rider_id = auth.uid());

  return coalesce(v_count, 0);
end;
$$;

revoke all on function public.get_unread_message_count() from public, anon;
grant execute on function public.get_unread_message_count() to authenticated;

-- Trigger to update conversation updated_at
create or replace function public.update_conversation_timestamp()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  new.updated_at = now();
  if tg_op = 'INSERT' or (tg_op = 'UPDATE' and new.content != old.content) then
    new.last_message_at = now();
  end if;
  return new;
end;
$$;

drop trigger if exists trigger_update_conversation on public.conversations;
create trigger trigger_update_conversation
before insert or update on public.conversations
for each row
execute function public.update_conversation_timestamp();

comment on table public.conversations is 'Chat conversations linked to orders';
comment on table public.messages is 'Individual messages within conversations';
