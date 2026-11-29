-- Full-text search improvements for products
-- Add tsvector column and GIN index for fast full-text search

-- Add search_vector column to products table
alter table public.products 
add column if not exists search_vector tsvector 
generated always as (
  setweight(to_tsvector('simple', coalesce(name, '')), 'A') ||
  setweight(to_tsvector('simple', coalesce(brand, '')), 'B') ||
  setweight(to_tsvector('simple', coalesce(model, '')), 'B') ||
  setweight(to_tsvector('simple', coalesce(description, '')), 'C')
) stored;

-- Create GIN index for fast full-text search
create index if not exists idx_products_search_vector 
on public.products using gin (search_vector);

-- Also add search_vector to vendor_products for vendor-specific search
alter table public.vendor_products
add column if not exists search_vector tsvector
generated always as (
  setweight(to_tsvector('simple', coalesce(vendor_sku, '')), 'A') ||
  setweight(to_tsvector('simple', coalesce((select name from public.products p where p.id = vendor_products.product_id), '')), 'A') ||
  setweight(to_tsvector('simple', coalesce((select brand from public.products p where p.id = vendor_products.product_id), '')), 'B') ||
  setweight(to_tsvector('simple', coalesce((select model from public.products p where p.id = vendor_products.product_id), '')), 'B')
) stored;

create index if not exists idx_vendor_products_search_vector 
on public.vendor_products using gin (search_vector);

-- Function for advanced full-text product search
create or replace function public.search_products_fulltext(
  p_query text,
  p_latitude double precision default null,
  p_longitude double precision default null,
  p_radius_meters integer default 10000,
  p_category_id uuid default null,
  p_min_price numeric default null,
  p_max_price numeric default null,
  p_in_stock_only boolean default true,
  p_limit integer default 40,
  p_offset integer default 0
)
returns table (
  product_id uuid,
  vendor_product_id uuid,
  vendor_id uuid,
  product_name text,
  vendor_name text,
  price numeric,
  available_stock integer,
  in_stock boolean,
  distance_meters double precision,
  estimated_delivery_minutes integer,
  category_slug text,
  rank real
)
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_tsquery text;
  v_query_plain text;
begin
  -- Parse query for full-text search
  v_query_plain := regexp_replace(coalesce(p_query, ''), '[^\w\s\-]', '', 'g');
  v_tsquery := string_agg(lexeme || ':*', ' & ') 
    from ts_parse('simple', v_query_plain) 
    where tokid in (1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13);
  
  if v_tsquery is null or v_tsquery = '' then
    v_tsquery := '*';
  end if;

  return query
  with filtered_vendors as (
    select v.id, v.name as vendor_name, v.location, v.estimated_delivery_minutes,
           v.delivery_radius_meters, v.base_delivery_fee
    from public.vendors v
    where v.status = 'active'
      and v.location is not null
      and (p_latitude is null or p_longitude is null or
           extensions.st_dwithin(
             v.location,
             extensions.st_setsrid(extensions.st_makepoint(p_longitude, p_latitude), 4326)::extensions.geography,
             least(greatest(1, least(coalesce(p_radius_meters, 10000), 100000)), v.delivery_radius_meters)
           ))
  ),
  product_matches as (
    select vp.id as vendor_product_id,
           vp.vendor_id,
           vp.product_id,
           vp.price,
           vp.stock_quantity,
           vp.reserved_quantity,
           vp.is_active,
           vp.vendor_sku,
           vp.search_vector,
           p.name as product_name,
           p.brand,
           p.model,
           p.category_id,
           c.slug as category_slug,
           ts_rank_cd(vp.search_vector, v_tsquery::tsquery, 32) as rank
    from public.vendor_products vp
    join public.products p on p.id = vp.product_id and p.is_active
    left join public.categories c on c.id = p.category_id
    where vp.is_active
      and (p_category_id is null or p.category_id = p_category_id or 
           exists (select 1 from public.categories cat where cat.id = p.category_id and cat.parent_id = p_category_id))
      and (p_min_price is null or vp.price >= p_min_price)
      and (p_max_price is null or vp.price <= p_max_price)
      and (not p_in_stock_only or vp.stock_quantity > vp.reserved_quantity)
      and vp.search_vector @@ v_tsquery::tsquery
  )
  select pm.product_id,
         pm.vendor_product_id,
         pm.vendor_id,
         pm.product_name,
         fv.vendor_name,
         pm.price,
         greatest(pm.stock_quantity - pm.reserved_quantity, 0) as available_stock,
         pm.stock_quantity > pm.reserved_quantity as in_stock,
         case when p_latitude is not null and p_longitude is not null and fv.location is not null
              then extensions.st_distance(
                fv.location,
                extensions.st_setsrid(extensions.st_makepoint(p_longitude, p_latitude), 4326)::extensions.geography
              )
         end as distance_meters,
         fv.estimated_delivery_minutes,
         pm.category_slug,
         pm.rank
  from product_matches pm
  join filtered_vendors fv on fv.id = pm.vendor_id
  order by pm.rank desc, 
           (pm.stock_quantity > pm.reserved_quantity) desc,
           distance_meters asc nulls last,
           fv.estimated_delivery_minutes asc,
           pm.price asc
  limit greatest(1, least(coalesce(p_limit, 40), 100))
  offset greatest(0, coalesce(p_offset, 0));
end;
$$;

revoke all on function public.search_products_fulltext(text, double precision, double precision, integer, uuid, numeric, numeric, boolean, integer, integer) from public, anon;
grant execute on function public.search_products_fulltext(text, double precision, double precision, integer, uuid, numeric, numeric, boolean, integer, integer) to authenticated;

-- Function for autocomplete/suggestions
create or replace function public.search_product_suggestions(
  p_query text,
  p_limit integer default 10
)
returns table (
  product_id uuid,
  product_name text,
  brand text,
  model text,
  category_slug text
)
language sql
security invoker
set search_path = ''
as $$
  select p.id, p.name, p.brand, p.model, c.slug
  from public.products p
  left join public.categories c on c.id = p.category_id
  where p.is_active
    and p.name ilike '%' || p_query || '%'
  order by similarity(p.name, p_query) desc
  limit greatest(1, least(coalesce(p_limit, 10), 20));
$$;

-- Enable pg_trgm for similarity search (run once)
create extension if not exists pg_trgm;

create index if not exists idx_products_name_trgm 
on public.products using gin (name gin_trgm_ops);

revoke all on function public.search_product_suggestions(text, integer) from public, anon;
grant execute on function public.search_product_suggestions(text, integer) to authenticated;

comment on function public.search_products_fulltext is 'Advanced full-text product search with location, category, price filters';
comment on function public.search_product_suggestions is 'Autocomplete suggestions for product search';
