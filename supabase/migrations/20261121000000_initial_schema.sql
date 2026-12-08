-- Hardware Online Pasal schema for Supabase
-- PostgreSQL / Supabase compatible schema

create extension if not exists pgcrypto;
create extension if not exists postgis;

create type public.payment_status as enum ('pending', 'paid', 'collected', 'verified', 'released', 'disputed', 'refunded');

create type public.payment_method as enum ('cash_on_delivery', 'online', 'wallet', 'bank_transfer');

create type public.commission_status as enum ('pending', 'earned', 'paid', 'cancelled');

create type public.assignment_status as enum ('offered', 'accepted', 'picked_up', 'delivered', 'cancelled', 'rejected');

create type public.app_role as enum ('customer', 'vendor_owner', 'vendor_staff', 'rider', 'admin');

create type public.order_status as enum (
  'pending',
  'paid',
  'processing',
  'shipped',
  'delivered',
  'cancelled',
  'rejected'
);

-- Profiles
create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  full_name text not null,
  phone text,
  city text,
  district text,
  role public.app_role not null default 'customer',
  preferred_language text not null default 'en',
  is_vendor boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Shops
create table if not exists public.shops (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles (id) on delete cascade,
  name text not null,
  slug text not null unique,
  description text,
  phone text,
  email text,
  address text,
  latitude double precision,
  longitude double precision,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Categories
create table if not exists public.categories (
  id uuid primary key default gen_random_uuid(),
  parent_id uuid references public.categories (id) on delete set null,
  name text not null,
  slug text not null unique,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Products
create table if not exists public.products (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid references public.shops (id) on delete cascade,
  category_id uuid references public.categories (id) on delete set null,
  name text not null,
  slug text not null unique,
  description text,
  price numeric(12,2) check (price is null or price > 0),
  compare_at_price numeric(12,2),
  currency text not null default 'NPR',
  stock_quantity integer not null default 0 check (stock_quantity >= 0),
  unit text,
  brand text,
  model text,
  is_active boolean not null default true,
  is_featured boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Product Images
create table if not exists public.product_images (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products (id) on delete cascade,
  image_url text not null,
  alt_text text,
  is_primary boolean not null default false,
  created_at timestamptz not null default now()
);

-- Vendor Status
create type public.rider_status as enum ('offline', 'available', 'busy', 'suspended');

create type public.vendor_status as enum ('pending', 'active', 'suspended', 'rejected');

-- Vendors
create table if not exists public.vendors (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  slug text not null unique,
  description text,
  phone text,
  email text,
  address_line text,
  city text,
  district text,
  province text,
  location geography(point, 4326),
  delivery_radius_meters integer not null default 5000 check (delivery_radius_meters > 0),
  estimated_delivery_minutes integer not null default 30 check (estimated_delivery_minutes > 0),
  base_delivery_fee numeric(10,2) not null default 0 check (base_delivery_fee >= 0),
  commission_rate numeric(4,3) not null default 0.100 check (commission_rate >= 0 and commission_rate <= 1),
  status public.vendor_status not null default 'pending',
  is_demo boolean not null default false,
  owner_id uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_vendors_owner on public.vendors (owner_id);
create index if not exists idx_vendors_status on public.vendors (status);
create index if not exists idx_vendors_location on public.vendors using gist (location);

alter table public.vendors enable row level security;

create policy "Vendors can view their own vendor profile" on public.vendors for select using (owner_id = auth.uid());
create policy "Vendors can update their own vendor profile" on public.vendors for update using (owner_id = auth.uid());
create policy "Admins can manage all vendors" on public.vendors for all using (exists (select 1 from public.profiles where id = auth.uid() and role = 'admin')) with check (exists (select 1 from public.profiles where id = auth.uid() and role = 'admin'));
create policy "Customers can view active vendors" on public.vendors for select using (status = 'active');

-- Vendor Staff
create table if not exists public.vendor_staff (
  vendor_id uuid not null references public.vendors (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  staff_role text not null check (staff_role in ('manager', 'inventory', 'orders', 'support')),
  is_active boolean not null default true,
  invited_by uuid not null references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (vendor_id, user_id)
);

create index if not exists idx_vendor_staff_user on public.vendor_staff (user_id) where is_active = true;

alter table public.vendor_staff enable row level security;

create policy "Vendors can manage their staff" on public.vendor_staff for all using (exists (select 1 from public.vendors where id = vendor_id and owner_id = auth.uid())) with check (exists (select 1 from public.vendors where id = vendor_id and owner_id = auth.uid()));
create policy "Staff can view their own assignments" on public.vendor_staff for select using (user_id = auth.uid());

-- Addresses
create table if not exists public.addresses (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  label text not null,
  recipient_name text not null,
  phone text,
  address_line text not null,
  city text not null,
  district text not null,
  province text not null,
  location geography(point, 4326),
  is_default boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_addresses_user on public.addresses (user_id);
create index if not exists idx_addresses_location on public.addresses using gist (location);

alter table public.addresses enable row level security;

create policy "Users can manage their own addresses" on public.addresses for all using (user_id = auth.uid()) with check (user_id = auth.uid());

-- Orders
create table if not exists public.orders (
  id uuid primary key default gen_random_uuid(),
  buyer_id uuid references public.profiles (id) on delete restrict,
  customer_id uuid not null references public.profiles (id) on delete restrict,
  vendor_id uuid not null references public.vendors (id) on delete restrict,
  shop_id uuid references public.shops (id) on delete restrict,
  address_id uuid references public.addresses (id) on delete set null,
  delivery_address_snapshot jsonb not null default '{}'::jsonb,
  payment_method public.payment_method not null default 'cash_on_delivery',
  payment_status public.payment_status not null default 'pending',
  status public.order_status not null default 'pending',
  subtotal numeric(12,2) not null default 0 check (subtotal >= 0),
  shipping_fee numeric(12,2) not null default 0 check (shipping_fee >= 0),
  delivery_fee numeric(12,2) not null default 0 check (delivery_fee >= 0),
  discount numeric(12,2) not null default 0 check (discount >= 0),
  total numeric(12,2) not null default 0 check (total >= 0),
  commission_rate_snapshot numeric(4,3) not null default 0 check (commission_rate_snapshot >= 0),
  currency text not null default 'NPR',
  shipping_address jsonb not null default '{}'::jsonb,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
-- Order Status History
create table if not exists public.order_status_history (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders (id) on delete cascade,
  from_status public.order_status,
  to_status public.order_status not null,
  changed_by uuid references public.profiles (id) on delete set null,
  note text,
  created_at timestamptz not null default now()
);

create index if not exists idx_order_status_history_order on public.order_status_history (order_id);

alter table public.order_status_history enable row level security;

create policy "Order participants can view status history" on public.order_status_history for select using (
  exists (select 1 from public.orders where id = order_id and (customer_id = auth.uid() or vendor_id in (select id from public.vendors where owner_id = auth.uid())))
);

-- Payments
create table if not exists public.riders (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade unique,
  vehicle_type text not null check (vehicle_type in ('bike', 'scooter', 'bicycle', 'van', 'motorcycle')),
  vehicle_number text,
  license_number text,
  status text not null default 'offline' check (status in ('offline', 'available', 'busy', 'suspended')),
  current_location geography(point, 4326),
  location_updated_at timestamptz,
  last_location_update timestamptz,
  rating numeric(3,2) default 5.0 check (rating >= 0 and rating <= 5),
  total_deliveries integer default 0,
  total_earnings numeric(12,2) default 0,
  is_verified boolean default false,
  verification_documents jsonb default '{}',
  application_status text default 'pending' check (application_status in ('pending', 'approved', 'rejected')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_riders_status on public.riders (status);
create index if not exists idx_riders_location on public.riders using gist (current_location);
create index if not exists idx_riders_user on public.riders (user_id);

alter table public.riders enable row level security;

create policy "Riders can view their own profile" on public.riders for select using (auth.uid() = user_id);
create policy "Riders can update their own profile" on public.riders for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "Admins can manage all riders" on public.riders for all using (exists (select 1 from public.profiles where id = auth.uid() and role = 'admin')) with check (exists (select 1 from public.profiles where id = auth.uid() and role = 'admin'));

-- Delivery Assignments
-- Function to check if current user is a member of a vendor (owner or staff)
create or replace function public.is_vendor_member(p_vendor_id uuid)
returns boolean
language sql
stable
security definer
set search_path = '' as $$
  select exists (
    select 1
    from public.vendors v
    left join public.vendor_staff vs on vs.vendor_id = v.id and vs.user_id = auth.uid() and vs.is_active = true
    where v.id = p_vendor_id
      and (v.owner_id = auth.uid() or vs.user_id is not null)
  );
$$;

revoke all on function public.is_vendor_member(uuid) from public, anon;
grant execute on function public.is_vendor_member(uuid) to authenticated;

-- Function to check if current user is the owner of a vendor
create or replace function public.is_vendor_owner(p_vendor_id uuid)
returns boolean
language sql
stable
security definer
set search_path = '' as $$
  select exists (
    select 1 from public.vendors where id = p_vendor_id and owner_id = auth.uid()
  );
$$;

revoke all on function public.is_vendor_owner(uuid) from public, anon;
grant execute on function public.is_vendor_owner(uuid) to authenticated;

-- Function to check if current user can manage vendor inventory (owner or staff with manager/inventory role)
create or replace function public.can_manage_vendor_inventory(p_vendor_id uuid)
returns boolean
language sql
stable
security definer
set search_path = '' as $$
  select exists (
    select 1 from public.vendors v where v.id = p_vendor_id and v.owner_id = auth.uid()
    union
    select 1 from public.vendor_staff vs where vs.vendor_id = p_vendor_id and vs.user_id = auth.uid() and vs.is_active and vs.staff_role in ('manager', 'inventory')
  );
$$;

revoke all on function public.can_manage_vendor_inventory(uuid) from public, anon;
grant execute on function public.can_manage_vendor_inventory(uuid) to authenticated;

-- Function to check if user can access financial details of an order


-- Indexes
create index if not exists idx_profiles_city on public.profiles (city);
create index if not exists idx_profiles_vendor on public.profiles (is_vendor);
create index if not exists idx_shops_owner on public.shops (owner_id);
create index if not exists idx_shops_active on public.shops (is_active);
create index if not exists idx_categories_parent on public.categories (parent_id);
create index if not exists idx_products_shop on public.products (shop_id);
create index if not exists idx_products_category on public.products (category_id);
create index if not exists idx_products_active on public.products (is_active);
create index if not exists idx_product_images_primary on public.product_images (product_id, is_primary);
create index if not exists idx_orders_buyer on public.orders (buyer_id);
create index if not exists idx_orders_shop on public.orders (shop_id);
create index if not exists idx_orders_status on public.orders (status);

create index if not exists idx_reviews_product on public.reviews (product_id);
create index if not exists idx_favorites_user on public.favorites (user_id);

-- RLS
alter table public.profiles enable row level security;
alter table public.shops enable row level security;
alter table public.categories enable row level security;
alter table public.products enable row level security;
alter table public.product_images enable row level security;
alter table public.orders enable row level security;
alter table public.order_items enable row level security;
alter table public.reviews enable row level security;
alter table public.favorites enable row level security;

-- Policies
create policy "Profiles are viewable by everyone"
on public.profiles for select
using (true);

create policy "Users can insert their own profile"
on public.profiles for insert
with check (auth.uid() = id);

create policy "Users can update their own profile"
on public.profiles for update
using (auth.uid() = id);

create policy "Shops are viewable by everyone"
on public.shops for select
using (true);

create policy "Shop owners can manage their shops"
on public.shops for all
using (owner_id = auth.uid())
with check (owner_id = auth.uid());

create policy "Categories are viewable by everyone"
on public.categories for select
using (true);

create policy "Products are viewable by everyone"
on public.products for select
using (true);

create policy "Shop owners can manage their products"
on public.products for all
using (shop_id in (select id from public.shops where owner_id = auth.uid()))
with check (shop_id in (select id from public.shops where owner_id = auth.uid()));

create policy "Product images are viewable by everyone"
on public.product_images for select
using (true);

create policy "Shop owners can manage product images"
on public.product_images for all
using (product_id in (select id from public.products where shop_id in (select id from public.shops where owner_id = auth.uid())))
with check (product_id in (select id from public.products where shop_id in (select id from public.shops where owner_id = auth.uid())));

create policy "Anyone can read product reviews"
on public.reviews for select
using (true);

create policy "Users can create reviews for delivered products"
on public.reviews for insert
with check (
  customer_id = auth.uid()
  and exists (
    select 1
    from public.orders o
    where o.id = order_id
      and o.buyer_id = auth.uid()
      and o.status = 'delivered'
  )
);

create policy "Users can update their own reviews"
on public.reviews for update
using (customer_id = auth.uid())
with check (customer_id = auth.uid());

create policy "Anyone can read favorites"
on public.favorites for select
using (true);

create policy "Users can manage their own favorites"
on public.favorites for insert
with check (user_id = auth.uid());

create policy "Users can delete their own favorites"
on public.favorites for delete
using (user_id = auth.uid());

-- Updated at trigger function
create or replace function public.set_updated_at()
returns trigger
language plpgsql
security definer
set search_path = '' as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

revoke all on function public.set_updated_at() from public, anon;
grant execute on function public.set_updated_at() to authenticated;

-- Updated at triggers
create trigger profiles_set_updated_at
before update on public.profiles
for each row execute function public.set_updated_at();

create trigger shops_set_updated_at
before update on public.shops
for each row execute function public.set_updated_at();

create trigger categories_set_updated_at
before update on public.categories
for each row execute function public.set_updated_at();

create trigger products_set_updated_at
before update on public.products
for each row execute function public.set_updated_at();

create trigger orders_set_updated_at
before update on public.orders
for each row execute function public.set_updated_at();

create trigger order_items_set_updated_at
before update on public.order_items
for each row execute function public.set_updated_at();

create trigger reviews_set_updated_at
before update on public.reviews
for each row execute function public.set_updated_at();

create trigger favorites_set_updated_at
before update on public.favorites
for each row execute function public.set_updated_at();

create trigger vendor_products_set_updated_at
before update on public.vendor_products
for each row execute function public.set_updated_at();

create trigger vendor_product_submissions_set_updated_at
before update on public.vendor_product_submissions
for each row execute function public.set_updated_at();

create trigger vendor_staff_set_updated_at
before update on public.vendor_staff
for each row execute function public.set_updated_at();

create trigger vendors_set_updated_at
before update on public.vendors
for each row execute function public.set_updated_at();

create trigger riders_set_updated_at
before update on public.riders
for each row execute function public.set_updated_at();

create trigger delivery_assignments_set_updated_at
before update on public.delivery_assignments
for each row execute function public.set_updated_at();

-- Comments
comment on table public.profiles is 'Stores public profile data for authenticated users.';
comment on table public.shops is 'Independent hardware shops available on the marketplace.';
comment on table public.categories is 'Product categories used to organize inventory.';
comment on table public.products is 'Catalog products for each shop.';
comment on table public.orders is 'Customer orders placed against shop inventories.';
comment on table public.reviews is 'Customer review and rating records for products.';
comment on table public.favorites is 'Saved products for each user.';

create table if not exists public.delivery_assignments (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders (id) on delete cascade,
  rider_id uuid not null references public.riders (id) on delete restrict,
  vendor_id uuid not null references public.vendors (id) on delete restrict,
  status text not null default 'offered' check (status in ('offered', 'accepted', 'picked_up', 'delivered', 'cancelled', 'rejected')),
  offered_at timestamptz not null default now(),
  accepted_at timestamptz,
  picked_up_at timestamptz,
  delivered_at timestamptz,
  cancelled_at timestamptz,
  rejection_reason text,
  pickup_latitude double precision,
  pickup_longitude double precision,
  dropoff_latitude double precision,
  dropoff_longitude double precision,
  estimated_distance_km numeric(8,2),
  actual_distance_km numeric(8,2),
  incentive_amount numeric(12,2) default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_delivery_assignments_order on public.delivery_assignments (order_id);
create index if not exists idx_delivery_assignments_rider on public.delivery_assignments (rider_id);
create index if not exists idx_delivery_assignments_status on public.delivery_assignments (status);

alter table public.delivery_assignments enable row level security;

create policy "Riders can view their assignments" on public.delivery_assignments for select using (exists (select 1 from public.riders where id = rider_id and user_id = auth.uid()));
create policy "Riders can update their assignments" on public.delivery_assignments for update using (exists (select 1 from public.riders where id = rider_id and user_id = auth.uid())) with check (exists (select 1 from public.riders where id = rider_id and user_id = auth.uid()));
create policy "Vendors can view assignments for their orders" on public.delivery_assignments for select using (exists (select 1 from public.vendors where id = vendor_id and owner_id = auth.uid()));
create policy "Admins can manage all assignments" on public.delivery_assignments for all using (exists (select 1 from public.profiles where id = auth.uid() and role = 'admin')) with check (exists (select 1 from public.profiles where id = auth.uid() and role = 'admin'));
create policy "Customers can view their order assignments" on public.delivery_assignments for select using (exists (select 1 from public.orders where id = order_id and buyer_id = auth.uid()));



create or replace function public.can_access_financial_order(p_order_id uuid)
returns boolean
language sql
stable
security definer
set search_path = '' as $$
  select exists (
    select 1
    from public.orders o
    join public.shops s on s.id = o.shop_id
    left join public.vendors v on v.id = s.id
    left join public.delivery_assignments da on da.order_id = o.id
    where o.id = p_order_id
      and (
        s.owner_id = auth.uid()
        or exists (select 1 from public.profiles where id = auth.uid() and role = 'admin')
        or da.rider_id in (select id from public.riders where user_id = auth.uid())
      )
  );
$$;

revoke all on function public.can_access_financial_order(uuid) from public, anon;
grant execute on function public.can_access_financial_order(uuid) to authenticated;

-- Vendor Order Workflow
create or replace function public.vendor_update_order_status(
  p_order_id uuid,
  p_next_status public.order_status,
  p_note text default null
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_actor uuid := (select auth.uid());
  v_order record;
  v_line record;
  v_can_manage boolean;
begin
  if v_actor is null then
    raise exception 'Authentication required' using errcode = '28000';
  end if;

  select o.id, o.vendor_id, o.status
  into v_order
  from public.orders o
  where o.id = p_order_id
  for update;
  if not found then
    raise exception 'Order not found' using errcode = 'P0002';
  end if;

  select public.is_vendor_owner(v_order.vendor_id) or exists (
    select 1 from public.vendor_staff s
    where s.vendor_id = v_order.vendor_id
      and s.user_id = v_actor
      and s.is_active
      and s.staff_role in ('manager', 'orders')
  ) into v_can_manage;
  if not v_can_manage then
    raise exception 'Not allowed to manage this shop order' using errcode = '42501';
  end if;

  if not (
    (v_order.status = 'pending' and p_next_status in ('confirmed', 'rejected'))
    or (v_order.status = 'confirmed' and p_next_status = 'preparing')
    or (v_order.status = 'preparing' and p_next_status = 'ready_for_pickup')
  ) then
    raise exception 'Invalid order status transition' using errcode = '22023';
  end if;

  if p_next_status = 'rejected' then
    for v_line in
      select oi.vendor_product_id, sum(oi.quantity)::integer as quantity
      from public.order_items oi
      where oi.order_id = p_order_id
      group by oi.vendor_product_id
      order by oi.vendor_product_id
    loop
      update public.vendor_products vp
      set reserved_quantity = vp.reserved_quantity - v_line.quantity
      where vp.id = v_line.vendor_product_id
        and vp.reserved_quantity >= v_line.quantity;
      if not found then
        raise exception 'Reserved stock could not be released safely' using errcode = 'P0001';
      end if;
    end loop;
  end if;

  perform set_config(
    'app.order_status_note',
    coalesce(nullif(left(trim(p_note), 500), ''), case when p_next_status = 'rejected' then 'Rejected by shop' else '' end),
    true
  );
  update public.orders set status = p_next_status where id = p_order_id;
end;
$$;

revoke all on function public.vendor_update_order_status(uuid, public.order_status, text) from public, anon;
grant execute on function public.vendor_update_order_status(uuid, public.order_status, text) to authenticated;

-- Vendor Inventory Management
create or replace function public.vendor_upsert_inventory(
  p_vendor_id uuid,
  p_product_id uuid,
  p_price numeric,
  p_stock_quantity integer,
  p_is_active boolean default true,
  p_vendor_sku text default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_inventory_id uuid;
  v_sku text := nullif(left(trim(p_vendor_sku), 100), '');
begin
  if (select auth.uid()) is null then
    raise exception 'Authentication required' using errcode = '28000';
  end if;
  if not public.can_manage_vendor_inventory(p_vendor_id) then
    raise exception 'Not allowed to manage this shop inventory' using errcode = '42501';
  end if;
  if p_price is null or p_price <= 0 or p_price > 1000000000 then
    raise exception 'Enter a valid product price' using errcode = '22023';
  end if;
  if p_stock_quantity is null or p_stock_quantity < 0 or p_stock_quantity > 1000000 then
    raise exception 'Enter a valid stock quantity' using errcode = '22023';
  end if;
  if p_is_active is null then
    raise exception 'Availability is required' using errcode = '22023';
  end if;
  if not exists (select 1 from public.products p where p.id = p_product_id and p.is_active) then
    raise exception 'This catalog product is unavailable' using errcode = 'P0002';
  end if;

  update public.vendor_products vp
  set vendor_sku = v_sku, price = p_price, stock_quantity = p_stock_quantity,
      is_active = p_is_active, updated_at = now()
  where vp.vendor_id = p_vendor_id and vp.product_id = p_product_id
    and vp.approval_status = 'approved'
    and vp.reserved_quantity <= p_stock_quantity
  returning vp.id into v_inventory_id;

  if v_inventory_id is null then
    if exists (select 1 from public.vendor_products vp where vp.vendor_id = p_vendor_id and vp.product_id = p_product_id) then
      raise exception 'Only approved listings can be edited here, and stock cannot go below reserved units' using errcode = 'P0001';
    end if;
    raise exception 'New product listings must be submitted for administrator approval' using errcode = '22023';
  end if;
  return v_inventory_id;
end;
$$;

revoke all on function public.vendor_upsert_inventory(uuid, uuid, numeric, integer, boolean, text) from public, anon;
grant execute on function public.vendor_upsert_inventory(uuid, uuid, numeric, integer, boolean, text) to authenticated;

-- Vendor Product Submission
create or replace function public.submit_vendor_product(
  p_vendor_id uuid,
  p_product_id uuid default null,
  p_product_name text default null,
  p_category_id uuid default null,
  p_brand text default null,
  p_model text default null,
  p_unit text default 'each',
  p_price numeric default null,
  p_stock_quantity integer default null,
  p_vendor_sku text default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := (select auth.uid());
  v_vendor_status public.vendor_status;
  v_name text;
  v_brand text := nullif(left(trim(p_brand), 100), '');
  v_model text := nullif(left(trim(p_model), 100), '');
  v_unit text := coalesce(nullif(left(trim(p_unit), 32), ''), 'each');
  v_submission_id uuid;
begin
  if v_user_id is null then raise exception 'Authentication required' using errcode = '28000'; end if;
  if not public.can_manage_vendor_inventory(p_vendor_id) then
    raise exception 'Not allowed to manage this shop inventory' using errcode = '42501';
  end if;
  select status into v_vendor_status from public.vendors where id = p_vendor_id;
  if v_vendor_status <> 'active' then raise exception 'Only approved active shops can submit products' using errcode = '22023'; end if;
  if p_price is null or p_price <= 0 or p_price > 1000000000 then raise exception 'Enter a valid product price' using errcode = '22023'; end if;
  if p_stock_quantity is null or p_stock_quantity < 0 or p_stock_quantity > 1000000 then raise exception 'Enter a valid stock quantity' using errcode = '22023'; end if;
  if nullif(trim(p_vendor_sku), '') is not null and char_length(trim(p_vendor_sku)) > 100 then raise exception 'Shop SKU is too long' using errcode = '22023'; end if;

  if p_product_id is not null then
    select name, brand, model, unit into v_name, v_brand, v_model, v_unit
    from public.products where id = p_product_id and is_active;
    if not found then raise exception 'This catalog product is unavailable' using errcode = 'P0002'; end if;
    if exists (select 1 from public.vendor_products where vendor_id = p_vendor_id and product_id = p_product_id and approval_status = 'approved') then
      raise exception 'This product is already approved for your shop. Edit it from inventory.' using errcode = '22023';
    end if;
  else
    v_name := nullif(trim(p_product_name), '');
    if v_name is null or char_length(v_name) < 2 or char_length(v_name) > 160 then
      raise exception 'Product name must be between 2 and 160 characters' using errcode = '22023';
    end if;
    if p_category_id is null or not exists (select 1 from public.categories where id = p_category_id and is_active) then
      raise exception 'Choose an active product category' using errcode = '22023';
    end if;
  end if;

  insert into public.vendor_product_submissions (
    vendor_id, product_id, category_id, product_name, brand, model, unit,
    price, stock_quantity, vendor_sku, submitted_by
  ) values (
    p_vendor_id, p_product_id, case when p_product_id is null then p_category_id else null end,
    v_name, v_brand, v_model, v_unit, p_price, p_stock_quantity,
    nullif(left(trim(p_vendor_sku), 100), ''), v_user_id
  ) returning id into v_submission_id;
  return v_submission_id;
end;
$$;

revoke all on function public.submit_vendor_product(uuid, uuid, text, uuid, text, text, text, numeric, integer, text) from public, anon;
grant execute on function public.submit_vendor_product(uuid, uuid, text, uuid, text, text, text, numeric, integer, text) to authenticated;

-- Admin Review Vendor Product
create or replace function public.admin_review_vendor_product(
  p_submission_id uuid,
  p_approve boolean,
  p_admin_note text default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_submission public.vendor_product_submissions%rowtype;
  v_product_id uuid;
  v_slug text;
begin
  if (select auth.uid()) is null or not (select public.is_admin()) then
    raise exception 'Administrator access required' using errcode = '42501';
  end if;
  if p_approve is null then raise exception 'Choose approve or reject' using errcode = '22023'; end if;
  select * into v_submission from public.vendor_product_submissions where id = p_submission_id for update;
  if not found then raise exception 'Product submission not found' using errcode = 'P0002'; end if;
  if v_submission.status <> 'pending' then raise exception 'This product submission has already been reviewed' using errcode = '22023'; end if;

  if not p_approve then
    update public.vendor_product_submissions
    set status = 'rejected', admin_note = nullif(left(trim(p_admin_note), 1000), ''), reviewed_by = (select auth.uid()), reviewed_at = now()
    where id = p_submission_id;
    return v_submission.product_id;
  end if;

  v_product_id := v_submission.product_id;
  if v_product_id is null then
    v_slug := trim(both '-' from regexp_replace(lower(v_submission.product_name), '[^a-z0-9]+', '-', 'g'));
    v_slug := left(coalesce(nullif(v_slug, ''), 'product'), 90) || '-' || left(v_submission.id::text, 8);
    insert into public.products (category_id, name, slug, brand, model, unit, is_active)
    values (v_submission.category_id, v_submission.product_name, v_slug, v_submission.brand, v_submission.model, v_submission.unit, true)
    returning id into v_product_id;
  end if;

  if exists (
    select 1 from public.vendor_products vp
    where vp.vendor_id = v_submission.vendor_id and vp.product_id = v_product_id
      and vp.reserved_quantity > v_submission.stock_quantity
  ) then raise exception 'Submitted stock is lower than units already reserved' using errcode = 'P0001'; end if;

  insert into public.vendor_products (vendor_id, product_id, vendor_sku, price, stock_quantity, is_active, approval_status)
  values (v_submission.vendor_id, v_product_id, v_submission.vendor_sku, v_submission.price, v_submission.stock_quantity, true, 'approved')
  on conflict (vendor_id, product_id) do update
  set vendor_sku = excluded.vendor_sku, price = excluded.price, stock_quantity = excluded.stock_quantity,
      is_active = true, approval_status = 'approved', updated_at = now();

  update public.vendor_product_submissions
  set status = 'approved', product_id = v_product_id, admin_note = nullif(left(trim(p_admin_note), 1000), ''),
      reviewed_by = (select auth.uid()), reviewed_at = now()
  where id = p_submission_id;
  return v_product_id;
end;
$$;

revoke all on function public.admin_review_vendor_product(uuid, boolean, text) from public, anon;
grant execute on function public.admin_review_vendor_product(uuid, boolean, text) to authenticated;

-- Rider Location History
create table if not exists public.rider_location_history (
  id uuid primary key default gen_random_uuid(),
  rider_id uuid not null references public.riders (id) on delete cascade,
  location geometry(point, 4326) not null,
  recorded_at timestamptz not null default now()
);

create index if not exists idx_rider_location_history_rider on public.rider_location_history (rider_id, recorded_at desc);

alter table public.rider_location_history enable row level security;

create policy "Riders can view their own location history" on public.rider_location_history for select using (exists (select 1 from public.riders where id = rider_id and user_id = auth.uid()));
create policy "Admins can view all rider location history" on public.rider_location_history for select using (exists (select 1 from public.profiles where id = auth.uid() and role = 'admin'));

create table if not exists public.payments (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders (id) on delete cascade,
  method public.payment_method not null default 'cash_on_delivery',
  status public.payment_status not null default 'pending',
  amount numeric(12,2) not null check (amount >= 0),
  currency text not null default 'NPR',
  cash_collected_by uuid references public.profiles (id) on delete set null,
  cash_collected_at timestamptz,
  idempotency_key text not null unique,
  provider_payload jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_payments_order on public.payments (order_id);
create index if not exists idx_payments_status on public.payments (status);
create index if not exists idx_payments_idempotency on public.payments (idempotency_key);

alter table public.payments enable row level security;

create policy "Order participants can view payments" on public.payments for select using (
  exists (select 1 from public.orders where id = order_id and (customer_id = auth.uid() or vendor_id in (select id from public.vendors where owner_id = auth.uid())))
);
create policy "Riders can view payments for their orders" on public.payments for select using (
  exists (select 1 from public.orders where id = order_id and exists (select 1 from public.delivery_assignments da where da.order_id = public.orders.id and da.rider_id in (select id from public.riders where user_id = auth.uid())))
);
create policy "Admins can manage all payments" on public.payments for all using (exists (select 1 from public.profiles where id = auth.uid() and role = 'admin')) with check (exists (select 1 from public.profiles where id = auth.uid() and role = 'admin'));

-- Commissions
create table if not exists public.commissions (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null unique references public.orders (id) on delete cascade,
  vendor_id uuid not null references public.vendors (id) on delete restrict,
  subtotal_snapshot numeric(12,2) not null check (subtotal_snapshot >= 0),
  rate_snapshot numeric(4,3) not null check (rate_snapshot >= 0),
  commission_amount numeric(12,2) not null check (commission_amount >= 0),
  vendor_payout numeric(12,2) not null check (vendor_payout >= 0),
  status public.commission_status not null default 'pending',
  paid_at timestamptz,
  payout_reference text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_commissions_vendor on public.commissions (vendor_id);
create index if not exists idx_commissions_status on public.commissions (status);

alter table public.commissions enable row level security;

create policy "Vendors can view their commissions" on public.commissions for select using (exists (select 1 from public.vendors where id = vendor_id and owner_id = auth.uid()));
create policy "Admins can manage all commissions" on public.commissions for all using (exists (select 1 from public.profiles where id = auth.uid() and role = 'admin')) with check (exists (select 1 from public.profiles where id = auth.uid() and role = 'admin'));

-- Admin Settings
create table if not exists public.admin_settings (
  key text primary key,
  value jsonb not null,
  description text,
  category text not null default 'general',
  is_public boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.admin_settings enable row level security;

create policy "Admins can manage settings" on public.admin_settings for all using (exists (select 1 from public.profiles where id = auth.uid() and role = 'admin')) with check (exists (select 1 from public.profiles where id = auth.uid() and role = 'admin'));
create policy "Anyone can view public settings" on public.admin_settings for select using (is_public = true);

-- Feature Flags
create table if not exists public.feature_flags (
  key text primary key,
  enabled boolean not null default false,
  description text,
  rollout_percentage integer not null default 0 check (rollout_percentage >= 0 and rollout_percentage <= 100),
  target_roles text[] not null default '{}',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.feature_flags enable row level security;

create policy "Admins can manage feature flags" on public.feature_flags for all using (exists (select 1 from public.profiles where id = auth.uid() and role = 'admin')) with check (exists (select 1 from public.profiles where id = auth.uid() and role = 'admin'));
create policy "Anyone can view feature flags" on public.feature_flags for select using (true);



-- Order Items
create table if not exists public.vendor_products (
  id uuid primary key default gen_random_uuid(),
  vendor_id uuid not null references public.vendors (id) on delete cascade,
  product_id uuid not null references public.products (id) on delete cascade,
  vendor_sku text,
  price numeric(12,2) check (price is null or price > 0),
  compare_at_price numeric(12,2),
  stock_quantity integer not null default 0 check (stock_quantity >= 0),
  reserved_quantity integer not null default 0 check (reserved_quantity >= 0),
  currency text not null default 'NPR',
  is_active boolean not null default true,
  approval_status text not null default 'pending' check (approval_status in ('pending', 'approved', 'rejected')),
  admin_note text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (vendor_id, product_id)
);

create index if not exists idx_vendor_products_vendor on public.vendor_products (vendor_id);
create index if not exists idx_vendor_products_product on public.vendor_products (product_id);
create index if not exists idx_vendor_products_active on public.vendor_products (is_active);

alter table public.vendor_products enable row level security;

create policy "Vendors can manage their products" on public.vendor_products for all using (exists (select 1 from public.shops where id = vendor_id and owner_id = auth.uid())) with check (exists (select 1 from public.shops where id = vendor_id and owner_id = auth.uid()));
create policy "Customers can view active vendor products" on public.vendor_products for select using (is_active = true and approval_status = 'approved');
create policy "Admins can manage all vendor products" on public.vendor_products for all using (exists (select 1 from public.profiles where id = auth.uid() and role = 'admin')) with check (exists (select 1 from public.profiles where id = auth.uid() and role = 'admin'));

-- Vendor Product Submissions
create table if not exists public.vendor_product_submissions (
  id uuid primary key default gen_random_uuid(),
  vendor_id uuid not null references public.vendors (id) on delete cascade,
  product_id uuid references public.products (id) on delete set null,
  category_id uuid references public.categories (id) on delete set null,
  product_name text not null,
  description text,
  brand text,
  model text,
  unit text,
  vendor_sku text,
  price numeric(12,2) check (price is null or price > 0),
  compare_at_price numeric(12,2),
  stock_quantity integer not null default 0 check (stock_quantity >= 0),
  images jsonb default '[]'::jsonb,
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected', 'needs_revision')),
  admin_note text,
  submitted_by uuid not null references public.profiles (id) on delete cascade,
  submitted_at timestamptz not null default now(),
  reviewed_at timestamptz,
  reviewed_by uuid references public.profiles (id) on delete set null
);

create index if not exists idx_vendor_product_submissions_vendor on public.vendor_product_submissions (vendor_id);
create index if not exists idx_vendor_product_submissions_status on public.vendor_product_submissions (status);

alter table public.vendor_product_submissions enable row level security;

create policy "Vendors can manage their submissions" on public.vendor_product_submissions for all using (exists (select 1 from public.shops where id = vendor_id and owner_id = auth.uid())) with check (exists (select 1 from public.shops where id = vendor_id and owner_id = auth.uid()));
create policy "Admins can manage all submissions" on public.vendor_product_submissions for all using (exists (select 1 from public.profiles where id = auth.uid() and role = 'admin')) with check (exists (select 1 from public.profiles where id = auth.uid() and role = 'admin'));

create table if not exists public.order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders (id) on delete cascade,
  product_id uuid references public.products (id) on delete restrict,
  vendor_product_id uuid references public.vendor_products (id) on delete restrict,
  product_name_snapshot text not null,
  unit_snapshot text not null,
  unit_price_snapshot numeric(12,2) not null check (unit_price_snapshot >= 0),
  line_total numeric(12,2) not null check (line_total >= 0),
  quantity integer not null check (quantity > 0),
  unit_price numeric(12,2) check (unit_price is null or unit_price >= 0),
  total_price numeric(12,2) check (total_price is null or total_price >= 0),
  created_at timestamptz not null default now()
);

-- Reviews
create index if not exists idx_order_items_order on public.order_items (order_id);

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

-- Favorites
create table if not exists public.favorites (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  product_id uuid not null references public.products (id) on delete cascade,
  created_at timestamptz not null default now(),
  unique (user_id, product_id)
);

-- Vendor Products


-- Riders
-- Vendor Payout Accounts
create table if not exists public.vendor_payout_accounts (
  id uuid primary key default gen_random_uuid(),
  vendor_id uuid not null references public.vendors (id) on delete cascade,
  account_name text not null,
  account_number text not null,
  bank_name text not null,
  bank_branch text,
  pan_number text,
  vat_number text,
  is_verified boolean default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (vendor_id)
);

alter table public.vendor_payout_accounts enable row level security;

create policy "Vendors can manage their payout accounts" on public.vendor_payout_accounts for all using (exists (select 1 from public.vendors where id = vendor_id and owner_id = auth.uid())) with check (exists (select 1 from public.vendors where id = vendor_id and owner_id = auth.uid()));
create policy "Admins can manage all payout accounts" on public.vendor_payout_accounts for all using (exists (select 1 from public.profiles where id = auth.uid() and role = 'admin')) with check (exists (select 1 from public.profiles where id = auth.uid() and role = 'admin'));

-- Product Images (add sort_order if missing)
-- The existing product_images table already exists, just need to ensure sort_order exists
alter table if exists public.product_images add column if not exists sort_order integer not null default 0;

