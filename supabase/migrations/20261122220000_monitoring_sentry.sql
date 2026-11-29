-- Monitoring & Sentry Integration: Error tracking, performance monitoring

-- Create monitoring tables for error logging and performance metrics

-- Error logs table (for application errors)
create table public.error_logs (
  id bigint generated always as identity primary key,
  user_id uuid references public.profiles(id) on delete set null,
  session_id text,
  error_type text not null check (error_type in ('frontend', 'backend', 'mobile', 'database', 'edge_function')),
  severity text not null check (severity in ('debug', 'info', 'warning', 'error', 'critical')),
  message text not null,
  stack_trace text,
  context jsonb default '{}'::jsonb,
  url text,
  user_agent text,
  ip_address inet,
  tags jsonb default '{}'::jsonb,
  fingerprint text, -- For grouping similar errors
  resolved boolean not null default false,
  resolved_at timestamptz,
  resolved_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);

create index error_logs_user_created_idx on public.error_logs(user_id, created_at desc);
create index error_logs_type_severity_idx on public.error_logs(error_type, severity);
create index error_logs_fingerprint_idx on public.error_logs(fingerprint);
create index error_logs_resolved_idx on public.error_logs(resolved) where resolved = false;
create index error_logs_created_idx on public.error_logs(created_at desc);

-- Performance metrics table
create table public.performance_metrics (
  id bigint generated always as identity primary key,
  user_id uuid references public.profiles(id) on delete set null,
  session_id text,
  metric_type text not null check (metric_type in ('page_load', 'api_request', 'database_query', 'render', 'navigation', 'custom')),
  name text not null,
  value numeric not null, -- milliseconds for timing, bytes for size, etc.
  unit text not null default 'ms',
  url text,
  method text, -- HTTP method for API requests
  status_code integer,
  metadata jsonb default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index performance_metrics_user_created_idx on public.performance_metrics(user_id, created_at desc);
create index performance_metrics_type_name_idx on public.performance_metrics(metric_type, name);
create index performance_metrics_created_idx on public.performance_metrics(created_at desc);

-- Sentry configuration table (for storing DSN and settings)
create table public.sentry_config (
  id integer primary key default 1 check (id = 1), -- Singleton
  dsn text,
  environment text not null default 'development',
  release text,
  traces_sample_rate numeric not null default 0.1,
  profiles_sample_rate numeric not null default 0.1,
  enable_tracking boolean not null default true,
  ignored_errors jsonb default '[]'::jsonb, -- Error messages/patterns to ignore
  updated_at timestamptz not null default now(),
  updated_by uuid references public.profiles(id) on delete set null
);

-- User feedback table (for error reporting)
create table public.user_feedback (
  id bigint generated always as identity primary key,
  user_id uuid references public.profiles(id) on delete set null,
  error_log_id bigint references public.error_logs(id) on delete set null,
  name text,
  email text,
  message text not null,
  screenshot_url text,
  status text not null default 'open' check (status in ('open', 'in_progress', 'resolved', 'closed')),
  created_at timestamptz not null default now()
);

create index user_feedback_user_idx on public.user_feedback(user_id);
create index user_feedback_error_idx on public.user_feedback(error_log_id);

-- Enable RLS
alter table public.error_logs enable row level security;
alter table public.performance_metrics enable row level security;
alter table public.sentry_config enable row level security;
alter table public.user_feedback enable row level security;

-- Policies for error_logs
create policy error_logs_admin_read on public.error_logs for select to authenticated
  using ((select public.has_admin_permission('view_analytics', (select auth.uid()))));
create policy error_logs_admin_manage on public.error_logs for all to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));
create policy error_logs_service_insert on public.error_logs for insert to service_role with check (true);

-- Policies for performance_metrics
create policy perf_metrics_admin_read on public.performance_metrics for select to authenticated
  using ((select public.has_admin_permission('view_analytics', (select auth.uid()))));
create policy perf_metrics_service_insert on public.performance_metrics for insert to service_role with check (true);

-- Policies for sentry_config
create policy sentry_config_admin_read on public.sentry_config for select to authenticated
  using ((select public.is_admin()));
create policy sentry_config_super_admin_manage on public.sentry_config for all to authenticated
  using ((select public.is_super_admin())) with check ((select public.is_super_admin()));

-- Policies for user_feedback
create policy user_feedback_user_insert on public.user_feedback for insert to authenticated
  with check (user_id = (select auth.uid()));
create policy user_feedback_user_read on public.user_feedback for select to authenticated
  using (user_id = (select auth.uid()));
create policy user_feedback_admin_read on public.user_feedback for select to authenticated
  using ((select public.has_admin_permission('view_analytics', (select auth.uid()))));
create policy user_feedback_admin_manage on public.user_feedback for all to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));

-- Function to log frontend errors (called from web/mobile)
create or replace function public.log_frontend_error(
  p_error_type text,
  p_severity text,
  p_message text,
  p_stack_trace text default null,
  p_context jsonb default '{}'::jsonb,
  p_url text default null,
  p_user_agent text default null,
  p_tags jsonb default '{}'::jsonb
)
returns bigint
language plpgsql security definer set search_path = '' as $$
declare
  v_user_id uuid := (select auth.uid());
  v_fingerprint text;
  v_id bigint;
begin
  -- Create fingerprint for grouping similar errors
  v_fingerprint := md5(p_message || coalesce(p_stack_trace, '') || p_error_type);
  
  insert into public.error_logs (
    user_id, error_type, severity, message, stack_trace, 
    context, url, user_agent, tags, fingerprint
  ) values (
    v_user_id, p_error_type, p_severity, p_message, p_stack_trace,
    p_context, p_url, p_user_agent, p_tags, v_fingerprint
  ) returning id into v_id;
  
  return v_id;
end;
$$;

revoke all on function public.log_frontend_error(text, text, text, text, jsonb, text, text, jsonb) from public, anon;
grant execute on function public.log_frontend_error(text, text, text, text, jsonb, text, text, jsonb) to authenticated, anon;

-- Function to log performance metric
create or replace function public.log_performance_metric(
  p_metric_type text,
  p_name text,
  p_value numeric,
  p_unit text default 'ms',
  p_url text default null,
  p_method text default null,
  p_status_code integer default null,
  p_metadata jsonb default '{}'::jsonb
)
returns bigint
language plpgsql security definer set search_path = '' as $$
declare
  v_user_id uuid := (select auth.uid());
  v_id bigint;
begin
  insert into public.performance_metrics (
    user_id, metric_type, name, value, unit, url, method, status_code, metadata
  ) values (
    v_user_id, p_metric_type, p_name, p_value, p_unit, p_url, p_method, p_status_code, p_metadata
  ) returning id into v_id;
  
  return v_id;
end;
$$;

revoke all on function public.log_performance_metric(text, text, numeric, text, text, text, integer, jsonb) from public, anon;
grant execute on function public.log_performance_metric(text, text, numeric, text, text, text, integer, jsonb) to authenticated, anon;

-- Function to get error statistics (admin only)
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
language sql stable security definer set search_path = '' as $$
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

revoke all on function public.get_error_stats(integer, text) from public, anon;
grant execute on function public.get_error_stats(integer, text) to authenticated;

-- Function to get performance statistics (admin only)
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
language sql stable security definer set search_path = '' as $$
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

revoke all on function public.get_performance_stats(integer, text) from public, anon;
grant execute on function public.get_performance_stats(integer, text) to authenticated;

-- Function to resolve error (admin only)
create or replace function public.resolve_error(
  p_error_log_id bigint,
  p_user_id uuid
)
returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not public.has_admin_permission('manage_disputes', p_user_id) then
    raise exception 'Insufficient permissions' using errcode = '42501';
  end if;

  update public.error_logs
  set resolved = true,
      resolved_at = now(),
      resolved_by = p_user_id
  where id = p_error_log_id;
end;
$$;

revoke all on function public.resolve_error(bigint, uuid) from public, anon;
grant execute on function public.resolve_error(bigint, uuid) to authenticated;

-- Trigger for updated_at on sentry_config
create trigger sentry_config_set_updated_at before update on public.sentry_config
for each row execute function public.set_updated_at();

-- Comments
comment on table public.error_logs is 'Application error logs for monitoring and debugging';
comment on table public.performance_metrics is 'Performance metrics for monitoring (page loads, API requests, etc.)';
comment on table public.sentry_config is 'Sentry configuration (singleton)';
comment on table public.user_feedback is 'User feedback on errors';
comment on function public.log_frontend_error is 'Log frontend errors from web/mobile';
comment on function public.log_performance_metric is 'Log performance metrics';
comment on function public.get_error_stats is 'Get error statistics for admin dashboard';
comment on function public.get_performance_stats is 'Get performance statistics for admin dashboard';
comment on function public.resolve_error is 'Mark error as resolved (admin only)';
