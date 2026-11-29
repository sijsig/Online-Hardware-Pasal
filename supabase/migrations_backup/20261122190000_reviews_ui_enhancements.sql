-- Enhanced reviews functionality

-- Function to get product reviews with pagination
create or replace function public.get_product_reviews(
  p_product_id uuid,
  p_limit integer default 20,
  p_offset integer default 0
)
returns table (
  id uuid,
  rating integer,
  comment text,
  created_at timestamptz,
  buyer_name text,
  buyer_avatar text,
  is_verified boolean
)
language sql
security invoker
set search_path = ''
as $$
  select 
    r.id,
    r.rating,
    r.comment,
    r.created_at,
    p.full_name as buyer_name,
    null::text as buyer_avatar,
    case when exists (
      select 1 from public.orders o
      where o.buyer_id = r.buyer_id
        and o.shop_id = r.shop_id
        and o.status = 'delivered'
    ) then true else false end as is_verified
  from public.reviews r
  join public.profiles p on p.id = r.buyer_id
  where r.product_id = p_product_id
  order by r.created_at desc
  limit greatest(1, least(coalesce(p_limit, 20), 50))
  offset greatest(0, coalesce(p_offset, 0));
$$;

revoke all on function public.get_product_reviews(uuid, integer, integer) from public, anon;
grant execute on function public.get_product_reviews(uuid, integer, integer) to authenticated, anon;

-- Function to get review summary for a product
create or replace function public.get_product_review_summary(p_product_id uuid)
returns table (
  avg_rating numeric,
  total_reviews integer,
  rating_1 integer,
  rating_2 integer,
  rating_3 integer,
  rating_4 integer,
  rating_5 integer
)
language sql
security invoker
set search_path = ''
as $$
  select 
    round(avg(rating)::numeric, 1) as avg_rating,
    count(*) as total_reviews,
    count(*) filter (where rating = 1) as rating_1,
    count(*) filter (where rating = 2) as rating_2,
    count(*) filter (where rating = 3) as rating_3,
    count(*) filter (where rating = 4) as rating_4,
    count(*) filter (where rating = 5) as rating_5
  from public.reviews
  where product_id = p_product_id;
$$;

revoke all on function public.get_product_review_summary(uuid) from public, anon;
grant execute on function public.get_product_review_summary(uuid) to authenticated, anon;

-- Function to check if user can review a product
create or replace function public.can_review_product(p_product_id uuid, p_buyer_id uuid)
returns table (can_review boolean, reason text)
language plpgsql
security definer
set search_path = ''
as $$
begin
  -- Check if user has a delivered order with this product from this shop
  if exists (
    select 1 from public.orders o
    join public.order_items oi on oi.order_id = o.id
    where o.buyer_id = p_buyer_id
      and oi.product_id = p_product_id
      and o.status = 'delivered'
  ) then
    -- Check if already reviewed
    if exists (
      select 1 from public.reviews
      where product_id = p_product_id and buyer_id = p_buyer_id
    ) then
      return query select false, 'Already reviewed this product';
    else
      return query select true, 'Eligible to review';
    end if;
  else
    return query select false, 'Must purchase and receive delivery before reviewing';
  end if;
end;
$$;

revoke all on function public.can_review_product(uuid, uuid) from public, anon;
grant execute on function public.can_review_product(uuid, uuid) to authenticated;

-- Function to create a review
create or replace function public.create_review(
  p_product_id uuid,
  p_rating integer,
  p_comment text default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_buyer_id uuid := (select auth.uid());
  v_review_id uuid;
  v_shop_id uuid;
begin
  if v_buyer_id is null then
    raise exception 'Authentication required' using errcode = '28000';
  end if;

  if p_rating < 1 or p_rating > 5 then
    raise exception 'Rating must be between 1 and 5' using errcode = '22023';
  end if;

  -- Get shop_id from product
  select shop_id into v_shop_id
  from public.products
  where id = p_product_id;

  if v_shop_id is null then
    raise exception 'Product not found' using errcode = 'P0002';
  end if;

  -- Verify eligibility
  if not exists (
    select 1 from public.orders o
    join public.order_items oi on oi.order_id = o.id
    where o.buyer_id = v_buyer_id
      and oi.product_id = p_product_id
      and o.status = 'delivered'
  ) then
    raise exception 'You can only review products you have purchased and received' using errcode = '42501';
  end if;

  -- Check if already reviewed
  if exists (
    select 1 from public.reviews
    where product_id = p_product_id and buyer_id = v_buyer_id
  ) then
    raise exception 'You have already reviewed this product' using errcode = '22023';
  end if;

  insert into public.reviews (product_id, buyer_id, shop_id, rating, comment)
  values (p_product_id, v_buyer_id, v_shop_id, p_rating, p_comment)
  returning id into v_review_id;

  return v_review_id;
end;
$$;

revoke all on function public.create_review(uuid, integer, text) from public, anon;
grant execute on function public.create_review(uuid, integer, text) to authenticated;

comment on function public.get_product_reviews is 'Get paginated reviews for a product';
comment on function public.get_product_review_summary is 'Get review statistics for a product';
comment on function public.can_review_product is 'Check if user is eligible to review a product';
comment on function public.create_review is 'Create a new review for a product';
