-- Admin Role Management: super_admin, admin, staff with granular permissions

-- Create admin roles table
create table public.admin_roles (
  id text primary key, -- 'super_admin', 'admin', 'staff'
  name text not null,
  description text,
  permissions jsonb not null default '{}'::jsonb,
  sort_order integer not null default 0,
  created_at timestamptz not null default now()
);

insert into public.admin_roles (id, name, description, permissions, sort_order) values
  ('super_admin', 'Super Admin', 'Full system access including admin management', 
   '{"manage_admins": true, "manage_vendors": true, "manage_riders": true, "manage_categories": true, "manage_products": true, "view_analytics": true, "manage_commissions": true, "manage_settings": true, "view_all_orders": true, "manage_refunds": true, "manage_disputes": true}'::jsonb, 1),
  ('admin', 'Admin', 'Operational admin access for marketplace management',
   '{"manage_vendors": true, "manage_riders": true, "manage_categories": true, "manage_products": true, "view_analytics": true, "manage_commissions": true, "view_all_orders": true, "manage_refunds": true, "manage_disputes": true}'::jsonb, 2),
  ('staff', 'Staff', 'Limited operational access',
   '{"manage_vendors": false, "manage_riders": false, "manage_categories": true, "manage_products": true, "view_analytics": true, "manage_commissions": false, "view_all_orders": true, "manage_refunds": false, "manage_disputes": false}'::jsonb, 3);

-- Add admin_role column to profiles (nullable, only for admin users)
alter table public.profiles add column if not exists admin_role text references public.admin_roles(id);

-- Create index for admin queries
create index profiles_admin_role_idx on public.profiles(admin_role) where admin_role is not null;

-- ============================================================================
-- RLS Policy Functions (no parameters - use auth.uid() internally)
-- ============================================================================

-- Function to check if current user is super_admin
create or replace function public.is_super_admin()
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.profiles p
    where p.id = (select auth.uid()) and p.admin_role = 'super_admin'
  );
$$;

revoke all on function public.is_super_admin() from public, anon;
grant execute on function public.is_super_admin() to authenticated;

-- Function to check if current user is admin (admin or super_admin)
create or replace function public.is_admin_user()
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.profiles p
    where p.id = (select auth.uid()) and p.admin_role in ('admin', 'super_admin')
  );
$$;

revoke all on function public.is_admin_user() from public, anon;
grant execute on function public.is_admin_user() to authenticated;

-- Function to check if current user is staff (staff, admin, or super_admin)
create or replace function public.is_staff_user()
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.profiles p
    where p.id = (select auth.uid()) and p.admin_role in ('staff', 'admin', 'super_admin')
  );
$$;

revoke all on function public.is_staff_user() from public, anon;
grant execute on function public.is_staff_user() to authenticated;

-- ============================================================================
-- Admin Operation Functions (with parameters for checking other users)
-- ============================================================================

-- Function to check if specific user is super_admin
create or replace function public.is_super_admin_user(p_user_id uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.profiles p
    where p.id = p_user_id and p.admin_role = 'super_admin'
  );
$$;

revoke all on function public.is_super_admin_user(uuid) from public, anon;
grant execute on function public.is_super_admin_user(uuid) to authenticated;

-- Function to check if specific user is admin (admin or super_admin)
create or replace function public.is_admin_user_by_id(p_user_id uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.profiles p
    where p.id = p_user_id and p.admin_role in ('admin', 'super_admin')
  );
$$;

revoke all on function public.is_admin_user_by_id(uuid) from public, anon;
grant execute on function public.is_admin_user_by_id(uuid) to authenticated;

-- Function to check if specific user is staff
create or replace function public.is_staff_user_by_id(p_user_id uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.profiles p
    where p.id = p_user_id and p.admin_role in ('staff', 'admin', 'super_admin')
  );
$$;

revoke all on function public.is_staff_user_by_id(uuid) from public, anon;
grant execute on function public.is_staff_user_by_id(uuid) to authenticated;

-- Function to get user's admin permissions
create or replace function public.get_admin_permissions(p_user_id uuid)
returns jsonb language sql stable security definer set search_path = '' as $$
  select coalesce(ar.permissions, '{}'::jsonb)
  from public.profiles p
  left join public.admin_roles ar on ar.id = p.admin_role
  where p.id = p_user_id;
$$;

revoke all on function public.get_admin_permissions(uuid) from public, anon;
grant execute on function public.get_admin_permissions(uuid) to authenticated;

-- Function to check specific permission for specific user
create or replace function public.has_admin_permission(p_permission text, p_user_id uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.profiles p
    join public.admin_roles ar on ar.id = p.admin_role
    where p.id = p_user_id
      and (ar.permissions ->> p_permission)::boolean = true
  );
$$;

revoke all on function public.has_admin_permission(text, uuid) from public, anon;
grant execute on function public.has_admin_permission(text, uuid) to authenticated;

-- Function to check specific permission for current user
create or replace function public.current_user_has_permission(p_permission text)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.profiles p
    join public.admin_roles ar on ar.id = p.admin_role
    where p.id = (select auth.uid())
      and (ar.permissions ->> p_permission)::boolean = true
  );
$$;

revoke all on function public.current_user_has_permission(text) from public, anon;
grant execute on function public.current_user_has_permission(text) to authenticated;

-- Function to assign admin role (super_admin only)
create or replace function public.assign_admin_role(
  p_target_user_id uuid,
  p_admin_role text
)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_actor_role text;
begin
  -- Verify actor is super_admin
  select admin_role into v_actor_role
  from public.profiles
  where id = (select auth.uid());

  if v_actor_role <> 'super_admin' then
    raise exception 'Only super_admin can assign admin roles' using errcode = '42501';
  end if;

  -- Verify target role exists
  if not exists (select 1 from public.admin_roles where id = p_admin_role) then
    raise exception 'Invalid admin role' using errcode = '22023';
  end if;

  -- Cannot assign super_admin to others (security)
  if p_admin_role = 'super_admin' then
    raise exception 'Cannot assign super_admin role' using errcode = '42501';
  end if;

  -- Assign role
  update public.profiles
  set admin_role = p_admin_role,
      role = 'admin' -- Also set base role to admin for RLS
  where id = p_target_user_id;

  if not found then
    raise exception 'User not found' using errcode = 'P0002';
  end if;
end;
$$;

revoke all on function public.assign_admin_role(uuid, text) from public, anon;
grant execute on function public.assign_admin_role(uuid, text) to authenticated;

-- Function to remove admin role (super_admin only)
create or replace function public.remove_admin_role(
  p_target_user_id uuid
)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_actor_role text;
  v_target_role text;
begin
  -- Verify actor is super_admin
  select admin_role into v_actor_role
  from public.profiles
  where id = (select auth.uid());

  if v_actor_role <> 'super_admin' then
    raise exception 'Only super_admin can remove admin roles' using errcode = '42501';
  end if;

  -- Get target's current role
  select admin_role into v_target_role
  from public.profiles
  where id = p_target_user_id;

  if v_target_role is null then
    raise exception 'User has no admin role' using errcode = 'P0002';
  end if;

  if v_target_role = 'super_admin' then
    raise exception 'Cannot remove super_admin role' using errcode = '42501';
  end if;

  -- Remove admin role, revert to customer
  update public.profiles
  set admin_role = null,
      role = 'customer'
  where id = p_target_user_id;
end;
$$;

revoke all on function public.remove_admin_role(uuid) from public, anon;
grant execute on function public.remove_admin_role(uuid) to authenticated;

-- Function to list all admin users (super_admin only)
create or replace function public.list_admin_users()
returns table (
  user_id uuid,
  full_name text,
  email text,
  admin_role text,
  role_name text,
  created_at timestamptz
)
language sql stable security definer set search_path = '' as $$
  select 
    p.id as user_id,
    p.full_name,
    u.email,
    p.admin_role,
    ar.name as role_name,
    p.created_at
  from public.profiles p
  join auth.users u on u.id = p.id
  join public.admin_roles ar on ar.id = p.admin_role
  where p.admin_role is not null
  order by ar.sort_order, p.created_at;
$$;

revoke all on function public.list_admin_users() from public, anon;
grant execute on function public.list_admin_users() to authenticated;

-- RLS Policies for admin_roles table
alter table public.admin_roles enable row level security;

create policy admin_roles_read on public.admin_roles for select to authenticated
  using (public.is_staff_user());
create policy admin_roles_super_admin on public.admin_roles for all to authenticated
  using (public.is_super_admin()) with check (public.is_super_admin());

-- Update existing is_admin() to use new system (backward compatible)
create or replace function public.is_admin()
returns boolean language sql stable security definer set search_path = '' as $$
  select public.is_admin_user();
$$;

-- Comments
comment on table public.admin_roles is 'Admin role definitions with granular permissions';
comment on column public.profiles.admin_role is 'Admin role: super_admin, admin, or staff (null for regular users)';
comment on function public.is_super_admin is 'Check if current user is super_admin';
comment on function public.is_admin_user is 'Check if current user is admin or super_admin';
comment on function public.is_staff_user is 'Check if current user is staff, admin, or super_admin';
comment on function public.is_super_admin_user is 'Check if specific user is super_admin (admin operation)';
comment on function public.is_admin_user_by_id is 'Check if specific user is admin or super_admin (admin operation)';
comment on function public.is_staff_user_by_id is 'Check if specific user is staff, admin, or super_admin (admin operation)';
comment on function public.get_admin_permissions is 'Get JSON permissions object for specific user';
comment on function public.has_admin_permission is 'Check if specific user has specific admin permission';
comment on function public.current_user_has_permission is 'Check if current user has specific admin permission';
comment on function public.assign_admin_role is 'Assign admin role (super_admin only)';
comment on function public.remove_admin_role is 'Remove admin role (super_admin only)';
comment on function public.list_admin_users is 'List all admin users (super_admin only)';
