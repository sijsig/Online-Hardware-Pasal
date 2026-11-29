-- Rider zone assignment and delivery area management

-- Delivery zones table
create table if not exists public.delivery_zones (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  description text,
  boundary geometry(polygon, 4326) not null,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_delivery_zones_boundary on public.delivery_zones using gist (boundary);
create index if not exists idx_delivery_zones_active on public.delivery_zones (is_active);

alter table public.delivery_zones enable row level security;

create policy "Admins can manage delivery zones"
on public.delivery_zones for all
using (public.is_admin(auth.uid()))
with check (public.is_admin(auth.uid()));

create policy "Anyone can view active delivery zones"
on public.delivery_zones for select
using (is_active = true);

-- Rider zone assignments
create table if not exists public.rider_zone_assignments (
  id uuid primary key default gen_random_uuid(),
  rider_id uuid not null references public.riders(user_id) on delete cascade,
  zone_id uuid not null references public.delivery_zones(id) on delete cascade,
  is_primary boolean not null default false,
  assigned_at timestamptz not null default now(),
  assigned_by uuid references auth.users(id) on delete set null,
  unique (rider_id, zone_id)
);

create index if not exists idx_rider_zone_assignments_rider on public.rider_zone_assignments (rider_id);
create index if not exists idx_rider_zone_assignments_zone on public.rider_zone_assignments (zone_id);

alter table public.rider_zone_assignments enable row level security;

create policy "Admins can manage rider zone assignments"
on public.rider_zone_assignments for all
using (public.is_admin(auth.uid()))
with check (public.is_admin(auth.uid()));

create policy "Riders can view their own zone assignments"
on public.rider_zone_assignments for select
using (rider_id = auth.uid());

-- Function to get rider's assigned zones
create or replace function public.get_rider_zones(p_rider_id uuid)
returns table (zone_id uuid, name text, boundary geometry)
language sql
security definer
set search_path = ''
as $$
  select rza.zone_id, dz.name, dz.boundary
  from public.rider_zone_assignments rza
  join public.delivery_zones dz on dz.id = rza.zone_id
  where rza.rider_id = p_rider_id
    and dz.is_active = true;
$$;

revoke all on function public.get_rider_zones(uuid) from public, anon;
grant execute on function public.get_rider_zones(uuid) to authenticated, service_role;

-- Function to auto-assign nearest available rider for an order
create or replace function public.auto_assign_rider(
  p_order_id uuid,
  p_latitude double precision,
  p_longitude double precision
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_rider_id uuid;
  v_zone_id uuid;
  v_distance double precision;
begin
  -- Find the zone containing the delivery location
  select dz.id into v_zone_id
  from public.delivery_zones dz
  where dz.is_active = true
    and extensions.st_contains(dz.boundary, extensions.st_setsrid(extensions.st_makepoint(p_longitude, p_latitude), 4326)::extensions.geography)
  limit 1;

  if v_zone_id is null then
    raise exception 'No delivery zone covers this location' using errcode = 'P0001';
  end if;

  -- Find available rider in that zone (nearest first)
  select r.user_id, extensions.st_distance(
    r.current_location,
    extensions.st_setsrid(extensions.st_makepoint(p_longitude, p_latitude), 4326)::extensions.geography
  ) into v_rider_id, v_distance
  from public.riders r
  join public.rider_zone_assignments rza on rza.rider_id = r.user_id
  where r.status = 'available'
    and r.application_status = 'approved'
    and rza.zone_id = v_zone_id
    and r.current_location is not null
  order by 2 asc
  limit 1;

  if v_rider_id is null then
    -- Try any available rider in the zone
    select r.user_id into v_rider_id
    from public.riders r
    join public.rider_zone_assignments rza on rza.rider_id = r.user_id
    where r.status = 'available'
      and r.application_status = 'approved'
      and rza.zone_id = v_zone_id
    order by r.last_assigned_at asc nulls first
    limit 1;
  end if;

  if v_rider_id is null then
    raise exception 'No available riders in this zone' using errcode = 'P0001';
  end if;

  return v_rider_id;
end;
$$;

revoke all on function public.auto_assign_rider(uuid, double precision, double precision) from public, anon;
grant execute on function public.auto_assign_rider(uuid, double precision, double precision) to authenticated, service_role;

-- Trigger to update rider's last_assigned_at
alter table public.riders add column if not exists last_assigned_at timestamptz;

create or replace function public.update_rider_last_assigned()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.status = 'assigned' and old.status <> 'assigned' then
    update public.riders set last_assigned_at = now() where user_id = new.rider_id;
  end if;
  return new;
end;
$$;

drop trigger if exists trigger_update_rider_last_assigned on public.delivery_assignments;
create trigger trigger_update_rider_last_assigned
after update of status on public.delivery_assignments
for each row
execute function public.update_rider_last_assigned();

-- Function to check if a point is in any delivery zone
create or replace function public.is_in_delivery_zone(p_latitude double precision, p_longitude double precision)
returns boolean
language sql
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.delivery_zones
    where is_active = true
      and extensions.st_contains(
        boundary,
        extensions.st_setsrid(extensions.st_makepoint(p_longitude, p_latitude), 4326)::extensions.geography
      )
  );
$$;

revoke all on function public.is_in_delivery_zone(double precision, double precision) from public, anon;
grant execute on function public.is_in_delivery_zone(double precision, double precision) to authenticated, service_role, anon;

comment on table public.delivery_zones is 'Geographic delivery zones for rider assignment';
comment on table public.rider_zone_assignments is 'Many-to-many mapping of riders to delivery zones';
