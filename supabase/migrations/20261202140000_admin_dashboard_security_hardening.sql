-- The parameterized dashboard functions trusted a caller-supplied user ID.
-- Remove direct client access and expose chart data only through a self-scoped wrapper.
revoke all on function public.get_dashboard_metrics(uuid) from public, anon, authenticated;
revoke all on function public.get_dashboard_charts(uuid) from public, anon, authenticated;

create or replace function public.admin_dashboard_charts()
returns table (
  orders_trend jsonb,
  revenue jsonb,
  order_status jsonb,
  top_shops jsonb,
  weekly_comparison jsonb
)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := (select auth.uid());
begin
  if v_user_id is null
    or not public.has_admin_permission('view_analytics', v_user_id) then
    raise exception 'Insufficient permissions: admin role required' using errcode = '42501';
  end if;

  return query
    select * from public.get_dashboard_charts(v_user_id);
end;
$$;

revoke all on function public.admin_dashboard_charts() from public, anon;
grant execute on function public.admin_dashboard_charts() to authenticated;
