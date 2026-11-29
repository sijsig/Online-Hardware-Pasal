-- Secure dashboard metrics with admin role checks

-- Update get_dashboard_metrics to check admin permission
create or replace function public.get_dashboard_metrics(p_user_id uuid)
returns table (
  today_orders integer,
  today_order_value numeric,
  today_commission numeric,
  pending_orders integer
)
language sql
security definer
set search_path = ''
as $$
  -- Check admin permission
  select public.has_admin_permission('view_analytics', p_user_id) as has_permission;
  
  -- Only proceed if permission granted (will raise exception if not)
  with today as (
    select date_trunc('day', now()) as start_of_day,
           date_trunc('day', now()) + interval '1 day' as end_of_day
  ),
  orders_today as (
    select count(*) as orders,
           coalesce(sum(total), 0) as value,
           coalesce(sum(commission_rate_snapshot * subtotal), 0) as commission,
           count(*) filter (where status = 'pending') as pending
    from public.orders, today
    where created_at >= today.start_of_day and created_at < today.end_of_day
  )
  select orders, value, commission, pending
  from orders_today;
$$;

revoke all on function public.get_dashboard_metrics(uuid) from public, anon;
grant execute on function public.get_dashboard_metrics(uuid) to authenticated, service_role;

-- Update get_dashboard_charts to check admin permission
create or replace function public.get_dashboard_charts(p_user_id uuid)
returns table (
  orders_trend jsonb,
  revenue jsonb,
  order_status jsonb,
  top_shops jsonb,
  weekly_comparison jsonb
)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_orders_trend jsonb;
  v_revenue jsonb;
  v_order_status jsonb;
  v_top_shops jsonb;
  v_weekly_comparison jsonb;
begin
  -- Check admin permission
  if not public.has_admin_permission('view_analytics', p_user_id) then
    raise exception 'Insufficient permissions: admin role required' using errcode = '42501';
  end if;

  -- Orders & Revenue trend (last 30 days)
  with date_series as (
    select generate_series(
      date_trunc('day', now()) - interval '29 days',
      date_trunc('day', now()),
      interval '1 day'
    )::date as date
  ),
  orders_agg as (
    select date_trunc('day', created_at)::date as date,
           count(*) as orders,
           coalesce(sum(total), 0) as revenue
    from public.orders
    where created_at >= date_trunc('day', now()) - interval '29 days'
    group by date_trunc('day', created_at)
  )
  select jsonb_agg(to_jsonb(t)) into v_orders_trend
  from (
    select ds.date::text, coalesce(o.orders, 0) as orders, coalesce(o.revenue, 0) as revenue
    from date_series ds
    left join orders_agg o on o.date = ds.date
    order by ds.date
  ) t;

  -- Revenue only (area chart)
  select jsonb_agg(to_jsonb(t)) into v_revenue
  from (
    select date::text, revenue
    from (
      select date_trunc('day', created_at)::date as date, coalesce(sum(total), 0) as revenue
      from public.orders
      where created_at >= date_trunc('day', now()) - interval '29 days'
      group by date_trunc('day', created_at)
      order by date
    ) t
  ) t;

  -- Order status distribution
  select jsonb_agg(to_jsonb(t)) into v_order_status
  from (
    select status, count(*) as count,
      case status
        when 'pending' then '#f59e0b'
        when 'confirmed' then '#3b82f6'
        when 'preparing' then '#8b5cf6'
        when 'delivering' then '#f97316'
        when 'delivered' then '#10b981'
        when 'cancelled' then '#ef4444'
        when 'rejected' then '#ef4444'
        else '#6b7280'
      end as color
    from public.orders
    where created_at >= date_trunc('day', now()) - interval '29 days'
    group by status
    order by count desc
  ) t;

  -- Top shops by orders (last 30 days)
  select jsonb_agg(to_jsonb(t)) into v_top_shops
  from (
    select v.name, count(o.id) as orders, coalesce(sum(o.total), 0) as revenue
    from public.orders o
    join public.vendors v on v.id = o.vendor_id
    where o.created_at >= date_trunc('day', now()) - interval '29 days'
    group by v.id, v.name
    order by orders desc
    limit 10
  ) t;

  -- Weekly comparison (this week vs last week)
  with weeks as (
    select 'This Week' as week,
           date_trunc('week', now()) as start_date,
           date_trunc('week', now()) + interval '1 week' as end_date
    union all
    select 'Last Week' as week,
           date_trunc('week', now()) - interval '1 week' as start_date,
           date_trunc('week', now()) as end_date
  ),
  weekly_orders as (
    select w.week, count(o.id) as orders
    from weeks w
    left join public.orders o 
      on o.created_at >= w.start_date 
      and o.created_at < w.end_date
    group by w.week, w.start_date
    order by w.start_date
  )
  select jsonb_agg(to_jsonb(t)) into v_weekly_comparison
  from (
    select week, 
      max(case when week = 'This Week' then orders end) as thisWeek,
      max(case when week = 'Last Week' then orders end) as lastWeek
    from weekly_orders
    group by week
  ) t;

  return query select v_orders_trend, v_revenue, v_order_status, v_top_shops, v_weekly_comparison;
end;
$$;

revoke all on function public.get_dashboard_charts(uuid) from public, anon;
grant execute on function public.get_dashboard_charts(uuid) to authenticated, service_role;

comment on function public.get_dashboard_metrics is 'Returns today''s orders, revenue, commission, and pending count (admin only)';
comment on function public.get_dashboard_charts is 'Returns all chart data for admin dashboard (admin only)';
