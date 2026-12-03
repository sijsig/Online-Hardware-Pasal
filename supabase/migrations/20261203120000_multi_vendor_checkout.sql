create or replace function public.create_multi_vendor_orders(
  p_address_id uuid,
  p_items jsonb,
  p_payment_method public.payment_method default 'cash_on_delivery'
)
returns uuid[]
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_customer_id uuid := (select auth.uid());
  v_item_count integer;
  v_matched_count integer;
  v_vendor record;
  v_vendor_items jsonb;
  v_order_id uuid;
  v_order_ids uuid[] := array[]::uuid[];
begin
  if v_customer_id is null then
    raise exception 'Authentication required' using errcode = '28000';
  end if;

  if p_items is null or jsonb_typeof(p_items) <> 'array' then
    raise exception 'Order items must be a JSON array' using errcode = '22023';
  end if;

  v_item_count := jsonb_array_length(p_items);
  if v_item_count < 1 or v_item_count > 50 then
    raise exception 'Cart must contain between 1 and 50 products' using errcode = '22023';
  end if;

  if exists (
    select 1
    from jsonb_array_elements(p_items) as entries(item)
    group by entries.item->>'vendor_product_id'
    having count(*) > 1
  ) then
    raise exception 'Duplicate inventory item in cart' using errcode = '22023';
  end if;

  select count(*)::integer
  into v_matched_count
  from jsonb_array_elements(p_items) as entries(item)
  join public.vendor_products as vp
    on vp.id = (entries.item->>'vendor_product_id')::uuid;

  if v_matched_count <> v_item_count then
    raise exception 'A selected product is no longer available' using errcode = 'P0001';
  end if;

  for v_vendor in
    select distinct vp.vendor_id
    from jsonb_array_elements(p_items) as entries(item)
    join public.vendor_products as vp
      on vp.id = (entries.item->>'vendor_product_id')::uuid
    order by vp.vendor_id
  loop
    select jsonb_agg(entries.item order by entries.item->>'vendor_product_id')
    into v_vendor_items
    from jsonb_array_elements(p_items) as entries(item)
    join public.vendor_products as vp
      on vp.id = (entries.item->>'vendor_product_id')::uuid
    where vp.vendor_id = v_vendor.vendor_id;

    v_order_id := public.create_order(
      v_vendor.vendor_id,
      p_address_id,
      v_vendor_items,
      p_payment_method
    );
    v_order_ids := array_append(v_order_ids, v_order_id);
  end loop;

  return v_order_ids;
end;
$$;

revoke all on function public.create_multi_vendor_orders(uuid, jsonb, public.payment_method) from public, anon;
grant execute on function public.create_multi_vendor_orders(uuid, jsonb, public.payment_method) to authenticated;

comment on function public.create_multi_vendor_orders is
  'Creates one order per shop atomically; any invalid shop, address, or inventory rolls back the entire cart.';

create index if not exists orders_vendor_customer_created_at_idx
  on public.orders (vendor_id, customer_id, created_at);

create or replace function public.vendor_customer_retention(
  p_vendor_id uuid,
  p_months integer default 6
)
returns table (
  cohort_month date,
  new_customers bigint,
  repeat_customers bigint,
  repeat_rate numeric
)
language sql
stable
security invoker
set search_path = ''
as $$
  with bounds as (
    select
      date_trunc('month', now() at time zone 'utc')::date as current_month,
      date_trunc(
        'month',
        (now() at time zone 'utc') - make_interval(months => greatest(1, least(coalesce(p_months, 6), 12)))
      )::date as first_month
  ),
  months as (
    select generated.month_start::date as cohort_month
    from bounds
    cross join lateral generate_series(
      bounds.first_month::timestamp,
      (bounds.current_month - interval '1 month')::timestamp,
      interval '1 month'
    ) as generated(month_start)
    where generated.month_start + interval '2 months' <= now() at time zone 'utc'
  ),
  first_orders as (
    select o.customer_id, min(o.created_at) as first_order_at
    from public.orders as o
    where o.vendor_id = p_vendor_id
      and o.status not in ('cancelled', 'rejected')
    group by o.customer_id
  ),
  cohorts as (
    select
      date_trunc('month', f.first_order_at at time zone 'utc')::date as cohort_month,
      count(*)::bigint as new_customers,
      count(*) filter (where exists (
        select 1
        from public.orders as repeat_order
        where repeat_order.vendor_id = p_vendor_id
          and repeat_order.customer_id = f.customer_id
          and repeat_order.status not in ('cancelled', 'rejected')
          and repeat_order.created_at > f.first_order_at
          and repeat_order.created_at <= f.first_order_at + interval '30 days'
      ))::bigint as repeat_customers
    from first_orders as f
    cross join bounds
    where f.first_order_at >= bounds.first_month::timestamp at time zone 'utc'
      and f.first_order_at < bounds.current_month::timestamp at time zone 'utc'
      and date_trunc('month', f.first_order_at at time zone 'utc')::date + interval '2 months' <= now() at time zone 'utc'
    group by 1
  )
  select
    months.cohort_month,
    coalesce(cohorts.new_customers, 0),
    coalesce(cohorts.repeat_customers, 0),
    case when coalesce(cohorts.new_customers, 0) = 0 then 0::numeric
      else round(cohorts.repeat_customers::numeric * 100 / cohorts.new_customers, 1)
    end
  from months
  left join cohorts using (cohort_month)
  order by months.cohort_month desc;
$$;

revoke all on function public.vendor_customer_retention(uuid, integer) from public, anon;
grant execute on function public.vendor_customer_retention(uuid, integer) to authenticated;

comment on function public.vendor_customer_retention is
  'Returns monthly new-customer counts and 30-day repeat rates for mature cohorts, without returning customer identities.';
