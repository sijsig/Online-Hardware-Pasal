drop policy if exists sentry_config_super_admin_manage on public.sentry_config;
create policy sentry_config_super_admin_manage on public.sentry_config for all to authenticated
  using ((select public.is_super_admin_user((select auth.uid()))))
  with check ((select public.is_super_admin_user((select auth.uid()))));

create or replace function public.get_error_stats(
  p_hours integer default 24,
  p_severity text default null
)
returns table (
  error_type text,
  severity text,
  count bigint,
  unique_errors bigint,
  latest_occurrence timestamptz
)
language sql
stable
security invoker
set search_path = ''
as $$
  select
    el.error_type,
    el.severity,
    count(*) as count,
    count(distinct el.fingerprint) as unique_errors,
    max(el.created_at) as latest_occurrence
  from public.error_logs el
  where el.created_at >= now() - (p_hours || ' hours')::interval
    and (p_severity is null or el.severity = p_severity)
  group by el.error_type, el.severity
  order by count desc;
$$;

create or replace function public.get_performance_stats(
  p_hours integer default 24,
  p_metric_type text default null
)
returns table (
  metric_type text,
  name text,
  avg_value numeric,
  p50_value numeric,
  p95_value numeric,
  p99_value numeric,
  count bigint,
  min_value numeric,
  max_value numeric
)
language sql
stable
security invoker
set search_path = ''
as $$
  select
    pm.metric_type,
    pm.name,
    round(avg(pm.value)::numeric, 2) as avg_value,
    round(percentile_cont(0.50) within group (order by pm.value)::numeric, 2) as p50_value,
    round(percentile_cont(0.95) within group (order by pm.value)::numeric, 2) as p95_value,
    round(percentile_cont(0.99) within group (order by pm.value)::numeric, 2) as p99_value,
    count(*) as count,
    min(pm.value) as min_value,
    max(pm.value) as max_value
  from public.performance_metrics pm
  where pm.created_at >= now() - (p_hours || ' hours')::interval
    and (p_metric_type is null or pm.metric_type = p_metric_type)
  group by pm.metric_type, pm.name
  order by avg_value desc;
$$;

create or replace function public.resolve_error(
  p_error_log_id bigint,
  p_user_id uuid
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if p_user_id is distinct from (select auth.uid())
    or not public.has_admin_permission('manage_disputes', (select auth.uid())) then
    raise exception 'Insufficient permissions' using errcode = '42501';
  end if;

  update public.error_logs
  set resolved = true,
      resolved_at = now(),
      resolved_by = (select auth.uid())
  where id = p_error_log_id;
end;
$$;
