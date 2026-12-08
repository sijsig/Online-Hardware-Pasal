-- ============================================================================
-- HARDWARE ONLINE PASAL - TEST DATA SETUP (CONFLICT-SAFE VERSION)
-- Run in Supabase Dashboard → SQL Editor → New Query
-- ============================================================================

-- ============================================================================
-- STEP 0: Clean up OLD test data (uncomment to reset)
-- ============================================================================

/*
DELETE FROM public.order_items WHERE order_id IN (
  SELECT id FROM public.orders WHERE buyer_id IN (
    SELECT id FROM auth.users WHERE email IN ('customer@test.com', 'vendor@test.com', 'admin@test.com', 'rider@test.com')
  )
);
DELETE FROM public.orders WHERE buyer_id IN (
  SELECT id FROM auth.users WHERE email IN ('customer@test.com', 'vendor@test.com', 'admin@test.com', 'rider@test.com')
);
DELETE FROM public.commissions WHERE order_id IN (
  SELECT id FROM public.orders WHERE buyer_id IN (
    SELECT id FROM auth.users WHERE email IN ('customer@test.com', 'vendor@test.com', 'admin@test.com', 'rider@test.com')
  )
);
DELETE FROM public.vendor_products WHERE vendor_id IN (
  SELECT id FROM public.shops WHERE owner_id IN (
    SELECT id FROM auth.users WHERE email = 'vendor@test.com'
  )
);
DELETE FROM public.products WHERE slug IN (
  'copper-wire-2.5mm', 'led-bulb-9w', 'pvc-pipe-half-inch', 'water-tap-chrome',
  'wall-paint-white-20l', 'paint-brush-set', 'hammer-500g', 'screwdriver-set',
  'safety-helmet', 'work-gloves'
);
DELETE FROM public.shops WHERE slug = 'test-hardware-store';
DELETE FROM public.riders WHERE user_id IN (
  SELECT id FROM auth.users WHERE email = 'rider@test.com'
);
DELETE FROM public.profiles WHERE id IN (
  SELECT id FROM auth.users WHERE email IN ('customer@test.com', 'vendor@test.com', 'admin@test.com', 'rider@test.com')
);
DELETE FROM auth.users WHERE email IN ('customer@test.com', 'vendor@test.com', 'admin@test.com', 'rider@test.com');
*/

-- ============================================================================
-- STEP 1: Create/Update Test Users (Safe Pattern)
-- ============================================================================

DO $$
DECLARE
  v_customer_id uuid;
  v_vendor_id uuid;
  v_admin_id uuid;
  v_rider_id uuid;
BEGIN
  -- Helper: Insert or get existing user
  
  -- Customer
  BEGIN
    INSERT INTO auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at, raw_user_meta_data, created_at, updated_at)
    VALUES ('00000000-0000-0000-0000-000000000000', gen_random_uuid(), 'authenticated', 'authenticated', 'customer@test.com', crypt('TestPass123!', gen_salt('bf')), now(), '{"full_name": "Test Customer", "phone": "9800000001"}', now(), now())
    RETURNING id INTO v_customer_id;
  EXCEPTION WHEN unique_violation THEN
    UPDATE auth.users SET 
      encrypted_password = crypt('TestPass123!', gen_salt('bf')),
      email_confirmed_at = now(),
      raw_user_meta_data = '{"full_name": "Test Customer", "phone": "9800000001"}',
      updated_at = now()
    WHERE email = 'customer@test.com'
    RETURNING id INTO v_customer_id;
  END;

  -- Vendor
  BEGIN
    INSERT INTO auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at, raw_user_meta_data, created_at, updated_at)
    VALUES ('00000000-0000-0000-0000-000000000000', gen_random_uuid(), 'authenticated', 'authenticated', 'vendor@test.com', crypt('TestPass123!', gen_salt('bf')), now(), '{"full_name": "Test Vendor", "phone": "9800000002"}', now(), now())
    RETURNING id INTO v_vendor_id;
  EXCEPTION WHEN unique_violation THEN
    UPDATE auth.users SET 
      encrypted_password = crypt('TestPass123!', gen_salt('bf')),
      email_confirmed_at = now(),
      raw_user_meta_data = '{"full_name": "Test Vendor", "phone": "9800000002"}',
      updated_at = now()
    WHERE email = 'vendor@test.com'
    RETURNING id INTO v_vendor_id;
  END;

  -- Admin
  BEGIN
    INSERT INTO auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at, raw_user_meta_data, created_at, updated_at)
    VALUES ('00000000-0000-0000-0000-000000000000', gen_random_uuid(), 'authenticated', 'authenticated', 'admin@test.com', crypt('TestPass123!', gen_salt('bf')), now(), '{"full_name": "Test Admin", "phone": "9800000003"}', now(), now())
    RETURNING id INTO v_admin_id;
  EXCEPTION WHEN unique_violation THEN
    UPDATE auth.users SET 
      encrypted_password = crypt('TestPass123!', gen_salt('bf')),
      email_confirmed_at = now(),
      raw_user_meta_data = '{"full_name": "Test Admin", "phone": "9800000003"}',
      updated_at = now()
    WHERE email = 'admin@test.com'
    RETURNING id INTO v_admin_id;
  END;

  -- Rider
  BEGIN
    INSERT INTO auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at, raw_user_meta_data, created_at, updated_at)
    VALUES ('00000000-0000-0000-0000-000000000000', gen_random_uuid(), 'authenticated', 'authenticated', 'rider@test.com', crypt('TestPass123!', gen_salt('bf')), now(), '{"full_name": "Test Rider", "phone": "9800000004"}', now(), now())
    RETURNING id INTO v_rider_id;
  EXCEPTION WHEN unique_violation THEN
    UPDATE auth.users SET 
      encrypted_password = crypt('TestPass123!', gen_salt('bf')),
      email_confirmed_at = now(),
      raw_user_meta_data = '{"full_name": "Test Rider", "phone": "9800000004"}',
      updated_at = now()
    WHERE email = 'rider@test.com'
    RETURNING id INTO v_rider_id;
  END;

  -- Store for later
  PERFORM set_config('test.customer_id', v_customer_id::text, false);
  PERFORM set_config('test.vendor_id', v_vendor_id::text, false);
  PERFORM set_config('test.admin_id', v_admin_id::text, false);
  PERFORM set_config('test.rider_id', v_rider_id::text, false);

  RAISE NOTICE 'Users ready: customer=%, vendor=%, admin=%, rider=%', v_customer_id, v_vendor_id, v_admin_id, v_rider_id;
END $$;

-- ============================================================================
-- STEP 2: Upsert Profiles with Correct Roles (Cast to app_role enum)
-- ============================================================================

INSERT INTO public.profiles (id, full_name, phone, role, created_at, updated_at)
SELECT 
  au.id,
  au.raw_user_meta_data->>'full_name',
  au.raw_user_meta_data->>'phone',
  CASE 
    WHEN au.email = 'admin@test.com' THEN 'admin'::app_role
    WHEN au.email = 'vendor@test.com' THEN 'vendor_owner'::app_role
    WHEN au.email = 'rider@test.com' THEN 'rider'::app_role
    ELSE 'customer'::app_role
  END,
  COALESCE(p.created_at, now()),
  now()
FROM auth.users au
LEFT JOIN public.profiles p ON p.id = au.id
WHERE au.email IN ('customer@test.com', 'vendor@test.com', 'admin@test.com', 'rider@test.com')
ON CONFLICT (id) DO UPDATE SET
  full_name = EXCLUDED.full_name,
  phone = EXCLUDED.phone,
  role = EXCLUDED.role,
  updated_at = now();

-- ============================================================================
-- STEP 3: Categories (Safe Upsert)
-- ============================================================================

INSERT INTO public.categories (name, slug, is_active, sort_order, created_at, updated_at) VALUES
  ('Electrical', 'electrical', true, 1, now(), now()),
  ('Plumbing', 'plumbing', true, 2, now(), now()),
  ('Paint Supplies', 'paint-supplies', true, 3, now(), now()),
  ('Tools', 'tools', true, 4, now(), now()),
  ('Safety Equipment', 'safety-equipment', true, 5, now(), now())
ON CONFLICT (slug) DO UPDATE SET
  name = EXCLUDED.name,
  is_active = EXCLUDED.is_active,
  sort_order = EXCLUDED.sort_order,
  updated_at = now();

-- ============================================================================
-- STEP 4: Vendor Shop (Safe Upsert)
-- ============================================================================

DO $$
DECLARE
  v_vendor_id uuid;
  v_shop_id uuid;
BEGIN
  SELECT id INTO v_vendor_id FROM auth.users WHERE email = 'vendor@test.com';
  
  INSERT INTO public.shops (owner_id, name, slug, description, phone, email, address, latitude, longitude, is_active, status, commission_rate, created_at, updated_at)
  VALUES (
    v_vendor_id,
    'Test Hardware Store',
    'test-hardware-store',
    'A test hardware store for E2E testing - located in Thamel, Kathmandu',
    '9800000002',
    'vendor@test.com',
    'Thamel, Kathmandu, Nepal',
    27.7172,
    85.3240,
    true,
    'active',
    0.10,
    now(),
    now()
  )
  ON CONFLICT (slug) DO UPDATE SET
    owner_id = EXCLUDED.owner_id,
    name = EXCLUDED.name,
    description = EXCLUDED.description,
    phone = EXCLUDED.phone,
    email = EXCLUDED.email,
    address = EXCLUDED.address,
    latitude = EXCLUDED.latitude,
    longitude = EXCLUDED.longitude,
    is_active = EXCLUDED.is_active,
    status = EXCLUDED.status,
    commission_rate = EXCLUDED.commission_rate,
    updated_at = now()
  RETURNING id INTO v_shop_id;

  PERFORM set_config('test.shop_id', v_shop_id::text, false);
  RAISE NOTICE 'Shop ready: %', v_shop_id;
END $$;

-- ============================================================================
-- STEP 5: Master Products + Vendor Products (Safe Upserts)
-- ============================================================================

DO $$
DECLARE
  v_shop_id uuid;
  v_cat_electrical uuid;
  v_cat_plumbing uuid;
  v_cat_paint uuid;
  v_cat_tools uuid;
  v_cat_safety uuid;
  v_product_id uuid;
BEGIN
  -- Get IDs
  SELECT id INTO v_shop_id FROM public.shops WHERE slug = 'test-hardware-store';
  SELECT id INTO v_cat_electrical FROM public.categories WHERE slug = 'electrical';
  SELECT id INTO v_cat_plumbing FROM public.categories WHERE slug = 'plumbing';
  SELECT id INTO v_cat_paint FROM public.categories WHERE slug = 'paint-supplies';
  SELECT id INTO v_cat_tools FROM public.categories WHERE slug = 'tools';
  SELECT id INTO v_cat_safety FROM public.categories WHERE slug = 'safety-equipment';

  -- Product: Copper Wire
  INSERT INTO public.products (name, slug, category_id, description, price, cost_price, currency, stock_quantity, is_active, is_featured, created_at, updated_at)
  VALUES ('Copper Wire 2.5mm (90m)', 'copper-wire-2.5mm', v_cat_electrical, 'High quality copper wire for electrical wiring', 4500, 3200, 'NPR', 0, true, false, now(), now())
  ON CONFLICT (slug) DO UPDATE SET 
    price = EXCLUDED.price, 
    cost_price = EXCLUDED.cost_price,
    updated_at = now()
  RETURNING id INTO v_product_id;

  INSERT INTO public.vendor_products (vendor_id, product_id, vendor_sku, price, cost_price, stock_quantity, reserved_quantity, is_active, approval_status, created_at, updated_at)
  VALUES (v_shop_id, v_product_id, 'CW-2.5MM-90M', 4500, 3200, 50, 0, true, 'approved', now(), now())
  ON CONFLICT (vendor_id, product_id) DO UPDATE SET 
    price = EXCLUDED.price, 
    cost_price = EXCLUDED.cost_price,
    stock_quantity = EXCLUDED.stock_quantity,
    approval_status = EXCLUDED.approval_status,
    updated_at = now();

  -- LED Bulb
  INSERT INTO public.products (name, slug, category_id, description, price, cost_price, currency, stock_quantity, is_active, is_featured, created_at, updated_at)
  VALUES ('LED Bulb 9W', 'led-bulb-9w', v_cat_electrical, 'Energy efficient 9W LED bulb', 350, 200, 'NPR', 0, true, false, now(), now())
  ON CONFLICT (slug) DO UPDATE SET 
    price = EXCLUDED.price, 
    cost_price = EXCLUDED.cost_price,
    updated_at = now()
  RETURNING id INTO v_product_id;

  INSERT INTO public.vendor_products (vendor_id, product_id, vendor_sku, price, cost_price, stock_quantity, reserved_quantity, is_active, approval_status, created_at, updated_at)
  VALUES (v_shop_id, v_product_id, 'LED-9W', 350, 200, 100, 0, true, 'approved', now(), now())
  ON CONFLICT (vendor_id, product_id) DO UPDATE SET 
    price = EXCLUDED.price, 
    stock_quantity = EXCLUDED.stock_quantity,
    updated_at = now();

  -- PVC Pipe
  INSERT INTO public.products (name, slug, category_id, description, price, cost_price, currency, stock_quantity, is_active, is_featured, created_at, updated_at)
  VALUES ('PVC Pipe 1/2 inch (3m)', 'pvc-pipe-half-inch', v_cat_plumbing, 'Durable PVC pipe for plumbing', 180, 120, 'NPR', 0, true, false, now(), now())
  ON CONFLICT (slug) DO UPDATE SET 
    price = EXCLUDED.price, 
    cost_price = EXCLUDED.cost_price,
    updated_at = now()
  RETURNING id INTO v_product_id;

  INSERT INTO public.vendor_products (vendor_id, product_id, vendor_sku, price, cost_price, stock_quantity, reserved_quantity, is_active, approval_status, created_at, updated_at)
  VALUES (v_shop_id, v_product_id, 'PVC-0.5IN-3M', 180, 120, 200, 0, true, 'approved', now(), now())
  ON CONFLICT (vendor_id, product_id) DO UPDATE SET 
    price = EXCLUDED.price, 
    stock_quantity = EXCLUDED.stock_quantity,
    updated_at = now();

  -- Water Tap
  INSERT INTO public.products (name, slug, category_id, description, price, cost_price, currency, stock_quantity, is_active, is_featured, created_at, updated_at)
  VALUES ('Water Tap Chrome', 'water-tap-chrome', v_cat_plumbing, 'Chrome plated water tap', 1200, 750, 'NPR', 0, true, false, now(), now())
  ON CONFLICT (slug) DO UPDATE SET 
    price = EXCLUDED.price, 
    cost_price = EXCLUDED.cost_price,
    updated_at = now()
  RETURNING id INTO v_product_id;

  INSERT INTO public.vendor_products (vendor_id, product_id, vendor_sku, price, cost_price, stock_quantity, reserved_quantity, is_active, approval_status, created_at, updated_at)
  VALUES (v_shop_id, v_product_id, 'TAP-CHR', 1200, 750, 30, 0, true, 'approved', now(), now())
  ON CONFLICT (vendor_id, product_id) DO UPDATE SET 
    price = EXCLUDED.price, 
    stock_quantity = EXCLUDED.stock_quantity,
    updated_at = now();

  -- Wall Paint
  INSERT INTO public.products (name, slug, category_id, description, price, cost_price, currency, stock_quantity, is_active, is_featured, created_at, updated_at)
  VALUES ('Wall Paint White 20L', 'wall-paint-white-20l', v_cat_paint, 'Premium white wall paint 20 liter bucket', 5500, 3800, 'NPR', 0, true, false, now(), now())
  ON CONFLICT (slug) DO UPDATE SET 
    price = EXCLUDED.price, 
    cost_price = EXCLUDED.cost_price,
    updated_at = now()
  RETURNING id INTO v_product_id;

  INSERT INTO public.vendor_products (vendor_id, product_id, vendor_sku, price, cost_price, stock_quantity, reserved_quantity, is_active, approval_status, created_at, updated_at)
  VALUES (v_shop_id, v_product_id, 'PNT-WHT-20L', 5500, 3800, 20, 0, true, 'approved', now(), now())
  ON CONFLICT (vendor_id, product_id) DO UPDATE SET 
    price = EXCLUDED.price, 
    stock_quantity = EXCLUDED.stock_quantity,
    updated_at = now();

  -- Paint Brush Set
  INSERT INTO public.products (name, slug, category_id, description, price, cost_price, currency, stock_quantity, is_active, is_featured, created_at, updated_at)
  VALUES ('Paint Brush Set', 'paint-brush-set', v_cat_paint, 'Professional paint brush set', 450, 280, 'NPR', 0, true, false, now(), now())
  ON CONFLICT (slug) DO UPDATE SET 
    price = EXCLUDED.price, 
    cost_price = EXCLUDED.cost_price,
    updated_at = now()
  RETURNING id INTO v_product_id;

  INSERT INTO public.vendor_products (vendor_id, product_id, vendor_sku, price, cost_price, stock_quantity, reserved_quantity, is_active, approval_status, created_at, updated_at)
  VALUES (v_shop_id, v_product_id, 'BRSH-SET', 450, 280, 50, 0, true, 'approved', now(), now())
  ON CONFLICT (vendor_id, product_id) DO UPDATE SET 
    price = EXCLUDED.price, 
    stock_quantity = EXCLUDED.stock_quantity,
    updated_at = now();

  -- Hammer
  INSERT INTO public.products (name, slug, category_id, description, price, cost_price, currency, stock_quantity, is_active, is_featured, created_at, updated_at)
  VALUES ('Hammer 500g', 'hammer-500g', v_cat_tools, 'Claw hammer 500g with fiberglass handle', 650, 400, 'NPR', 0, true, false, now(), now())
  ON CONFLICT (slug) DO UPDATE SET 
    price = EXCLUDED.price, 
    cost_price = EXCLUDED.cost_price,
    updated_at = now()
  RETURNING id INTO v_product_id;

  INSERT INTO public.vendor_products (vendor_id, product_id, vendor_sku, price, cost_price, stock_quantity, reserved_quantity, is_active, approval_status, created_at, updated_at)
  VALUES (v_shop_id, v_product_id, 'HMR-500G', 650, 400, 40, 0, true, 'approved', now(), now())
  ON CONFLICT (vendor_id, product_id) DO UPDATE SET 
    price = EXCLUDED.price, 
    stock_quantity = EXCLUDED.stock_quantity,
    updated_at = now();

  -- Screwdriver Set
  INSERT INTO public.products (name, slug, category_id, description, price, cost_price, currency, stock_quantity, is_active, is_featured, created_at, updated_at)
  VALUES ('Screwdriver Set', 'screwdriver-set', v_cat_tools, 'Multi-bit screwdriver set', 850, 520, 'NPR', 0, true, false, now(), now())
  ON CONFLICT (slug) DO UPDATE SET 
    price = EXCLUDED.price, 
    cost_price = EXCLUDED.cost_price,
    updated_at = now()
  RETURNING id INTO v_product_id;

  INSERT INTO public.vendor_products (vendor_id, product_id, vendor_sku, price, cost_price, stock_quantity, reserved_quantity, is_active, approval_status, created_at, updated_at)
  VALUES (v_shop_id, v_product_id, 'SCREW-SET', 850, 520, 35, 0, true, 'approved', now(), now())
  ON CONFLICT (vendor_id, product_id) DO UPDATE SET 
    price = EXCLUDED.price, 
    stock_quantity = EXCLUDED.stock_quantity,
    updated_at = now();

  -- Safety Helmet
  INSERT INTO public.products (name, slug, category_id, description, price, cost_price, currency, stock_quantity, is_active, is_featured, created_at, updated_at)
  VALUES ('Safety Helmet', 'safety-helmet', v_cat_safety, 'Industrial safety helmet with chin strap', 1200, 700, 'NPR', 0, true, false, now(), now())
  ON CONFLICT (slug) DO UPDATE SET 
    price = EXCLUDED.price, 
    cost_price = EXCLUDED.cost_price,
    updated_at = now()
  RETURNING id INTO v_product_id;

  INSERT INTO public.vendor_products (vendor_id, product_id, vendor_sku, price, cost_price, stock_quantity, reserved_quantity, is_active, approval_status, created_at, updated_at)
  VALUES (v_shop_id, v_product_id, 'HLMT-STD', 1200, 700, 25, 0, true, 'approved', now(), now())
  ON CONFLICT (vendor_id, product_id) DO UPDATE SET 
    price = EXCLUDED.price, 
    stock_quantity = EXCLUDED.stock_quantity,
    updated_at = now();

  -- Work Gloves
  INSERT INTO public.products (name, slug, category_id, description, price, cost_price, currency, stock_quantity, is_active, is_featured, created_at, updated_at)
  VALUES ('Work Gloves (Pair)', 'work-gloves', v_cat_safety, 'Heavy duty work gloves', 350, 180, 'NPR', 0, true, false, now(), now())
  ON CONFLICT (slug) DO UPDATE SET 
    price = EXCLUDED.price, 
    cost_price = EXCLUDED.cost_price,
    updated_at = now()
  RETURNING id INTO v_product_id;

  INSERT INTO public.vendor_products (vendor_id, product_id, vendor_sku, price, cost_price, stock_quantity, reserved_quantity, is_active, approval_status, created_at, updated_at)
  VALUES (v_shop_id, v_product_id, 'GLV-HD', 350, 180, 60, 0, true, 'approved', now(), now())
  ON CONFLICT (vendor_id, product_id) DO UPDATE SET 
    price = EXCLUDED.price, 
    stock_quantity = EXCLUDED.stock_quantity,
    updated_at = now();

  RAISE NOTICE 'All products and vendor_products ready';
END $$;

-- ============================================================================
-- STEP 6: Test Orders (Conditional - only if customer/shop exist)
-- ============================================================================

DO $$
DECLARE
  v_customer_id uuid;
  v_shop_id uuid;
  v_wire_id uuid;
  v_bulb_id uuid;
  v_pipe_id uuid;
  v_tap_id uuid;
  v_brush_id uuid;
  v_hammer_id uuid;
  v_screwdriver_id uuid;
  v_order1_id uuid;
  v_order2_id uuid;
  v_order3_id uuid;
BEGIN
  -- Get IDs
  SELECT id INTO v_customer_id FROM auth.users WHERE email = 'customer@test.com';
  SELECT id INTO v_shop_id FROM public.shops WHERE slug = 'test-hardware-store';
  SELECT id INTO v_wire_id FROM public.products WHERE slug = 'copper-wire-2.5mm';
  SELECT id INTO v_bulb_id FROM public.products WHERE slug = 'led-bulb-9w';
  SELECT id INTO v_pipe_id FROM public.products WHERE slug = 'pvc-pipe-half-inch';
  SELECT id INTO v_tap_id FROM public.products WHERE slug = 'water-tap-chrome';
  SELECT id INTO v_brush_id FROM public.products WHERE slug = 'paint-brush-set';
  SELECT id INTO v_hammer_id FROM public.products WHERE slug = 'hammer-500g';
  SELECT id INTO v_screwdriver_id FROM public.products WHERE slug = 'screwdriver-set';

  IF v_customer_id IS NULL OR v_shop_id IS NULL THEN
    RAISE NOTICE 'Skipping orders - customer or shop not found';
    RETURN;
  END IF;

  -- Order 1: PENDING
  IF NOT EXISTS (
    SELECT 1 FROM public.orders 
    WHERE buyer_id = v_customer_id AND shop_id = v_shop_id AND status = 'pending'
    LIMIT 1
  ) THEN
    INSERT INTO public.orders (buyer_id, shop_id, status, subtotal, shipping_fee, total, currency, shipping_address, notes, created_at, updated_at)
    VALUES (
      v_customer_id, v_shop_id, 'pending',
      4850, 100, 4950, 'NPR',
      jsonb_build_object(
        'name', 'Test Customer',
        'phone', '9800000001',
        'address', 'Boudha, Kathmandu',
        'city', 'Kathmandu',
        'latitude', 27.7216,
        'longitude', 85.3631
      ),
      'Test order - pending confirmation',
      now(), now()
    )
    RETURNING id INTO v_order1_id;

    IF v_order1_id IS NOT NULL THEN
      INSERT INTO public.order_items (order_id, product_id, quantity, unit_price, total_price) VALUES
        (v_order1_id, v_wire_id, 1, 4500, 4500),
        (v_order1_id, v_bulb_id, 1, 350, 350)
      ON CONFLICT DO NOTHING;
      RAISE NOTICE 'Order 1 (pending) created: %', v_order1_id;
    END IF;
  ELSE
    RAISE NOTICE 'Order 1 (pending) already exists';
  END IF;

  -- Order 2: CONFIRMED
  IF NOT EXISTS (
    SELECT 1 FROM public.orders 
    WHERE buyer_id = v_customer_id AND shop_id = v_shop_id AND status = 'confirmed'
    LIMIT 1
  ) THEN
    INSERT INTO public.orders (buyer_id, shop_id, status, subtotal, shipping_fee, total, currency, shipping_address, vendor_confirmed_at, created_at, updated_at)
    VALUES (
      v_customer_id, v_shop_id, 'confirmed',
      2580, 100, 2680, 'NPR',
      jsonb_build_object(
        'name', 'Test Customer',
        'phone', '9800000001',
        'address', 'Boudha, Kathmandu',
        'city', 'Kathmandu',
        'latitude', 27.7216,
        'longitude', 85.3631
      ),
      now() - interval '2 hours', now(), now()
    )
    RETURNING id INTO v_order2_id;

    IF v_order2_id IS NOT NULL THEN
      INSERT INTO public.order_items (order_id, product_id, quantity, unit_price, total_price) VALUES
        (v_order2_id, v_pipe_id, 5, 180, 900),
        (v_order2_id, v_tap_id, 1, 1200, 1200),
        (v_order2_id, v_brush_id, 1, 450, 450)
      ON CONFLICT DO NOTHING;

      PERFORM public.vendor_confirm_order(v_order2_id, v_shop_id);
      RAISE NOTICE 'Order 2 (confirmed) created: %', v_order2_id;
    END IF;
  ELSE
    RAISE NOTICE 'Order 2 (confirmed) already exists';
  END IF;

  -- Order 3: DELIVERED
  IF NOT EXISTS (
    SELECT 1 FROM public.orders 
    WHERE buyer_id = v_customer_id AND shop_id = v_shop_id AND status = 'delivered'
    LIMIT 1
  ) THEN
    INSERT INTO public.orders (buyer_id, shop_id, status, subtotal, shipping_fee, total, currency, shipping_address, vendor_confirmed_at, picked_up_at, delivered_at, created_at, updated_at)
    VALUES (
      v_customer_id, v_shop_id, 'delivered',
      1500, 100, 1600, 'NPR',
      jsonb_build_object(
        'name', 'Test Customer',
        'phone', '9800000001',
        'address', 'Boudha, Kathmandu',
        'city', 'Kathmandu',
        'latitude', 27.7216,
        'longitude', 85.3631
      ),
      now() - interval '1 day',
      now() - interval '12 hours',
      now(),
      now() - interval '1 day',
      now()
    )
    RETURNING id INTO v_order3_id;

    IF v_order3_id IS NOT NULL THEN
      INSERT INTO public.order_items (order_id, product_id, quantity, unit_price, total_price) VALUES
        (v_order3_id, v_hammer_id, 1, 650, 650),
        (v_order3_id, v_screwdriver_id, 1, 850, 850)
      ON CONFLICT DO NOTHING;

      INSERT INTO public.commissions (order_id, vendor_id, subtotal_snapshot, commission_rate, commission_amount, vendor_payout, status, created_at, updated_at)
      SELECT v_order3_id, v_shop_id, 1500, s.commission_rate, 
        round(1500 * s.commission_rate, 2),
        1500 - round(1500 * s.commission_rate, 2),
        'paid_out', now(), now()
      FROM public.shops s WHERE s.id = v_shop_id
      ON CONFLICT DO NOTHING;

      RAISE NOTICE 'Order 3 (delivered) created: %', v_order3_id;
    END IF;
  ELSE
    RAISE NOTICE 'Order 3 (delivered) already exists';
  END IF;
END $$;

-- ============================================================================
-- STEP 7: Rider Profile (Safe Upsert)
-- ============================================================================

DO $$
DECLARE
  v_rider_id uuid;
BEGIN
  SELECT id INTO v_rider_id FROM auth.users WHERE email = 'rider@test.com';
  
  IF v_rider_id IS NOT NULL THEN
    INSERT INTO public.riders (user_id, vehicle_type, vehicle_number, license_number, status, current_latitude, current_longitude, is_verified, application_status, rating, total_deliveries, total_earnings, created_at, updated_at)
    VALUES (
      v_rider_id,
      'bike',
      'Ba 12 Pa 3456',
      'DL-12345678',
      'available',
      27.7172,
      85.3240,
      true,
      'approved',
      4.8,
      42,
      12500.00,
      now(),
      now()
    )
    ON CONFLICT (user_id) DO UPDATE SET
      status = EXCLUDED.status,
      is_verified = EXCLUDED.is_verified,
      application_status = EXCLUDED.application_status,
      rating = EXCLUDED.rating,
      total_deliveries = EXCLUDED.total_deliveries,
      total_earnings = EXCLUDED.total_earnings,
      updated_at = now();
    
    RAISE NOTICE 'Rider profile ready';
  ELSE
    RAISE NOTICE 'Skipping rider - user not found';
  END IF;
END $$;

-- ============================================================================
-- STEP 8: Verification
-- ============================================================================

SELECT '=== TEST DATA VERIFICATION ===' as info;

SELECT 'Auth Users' as table_name, count(*) as count FROM auth.users WHERE email LIKE '%@test.com'
UNION ALL
SELECT 'Profiles', count(*) FROM public.profiles WHERE id IN (SELECT id FROM auth.users WHERE email LIKE '%@test.com')
UNION ALL
SELECT 'Categories', count(*) FROM public.categories WHERE is_active = true
UNION ALL
SELECT 'Test Shop', count(*) FROM public.shops WHERE slug = 'test-hardware-store'
UNION ALL
SELECT 'Test Products', count(*) FROM public.products WHERE slug IN ('copper-wire-2.5mm', 'led-bulb-9w', 'pvc-pipe-half-inch', 'water-tap-chrome', 'wall-paint-white-20l', 'paint-brush-set', 'hammer-500g', 'screwdriver-set', 'safety-helmet', 'work-gloves')
UNION ALL
SELECT 'Vendor Products', count(*) FROM public.vendor_products vp JOIN public.shops s ON s.id = vp.vendor_id WHERE s.slug = 'test-hardware-store' AND vp.approval_status = 'approved'
UNION ALL
SELECT 'Test Orders', count(*) FROM public.orders WHERE buyer_id IN (SELECT id FROM auth.users WHERE email = 'customer@test.com')
UNION ALL
SELECT 'Test Rider', count(*) FROM public.riders WHERE application_status = 'approved'
UNION ALL
SELECT 'Commissions', count(*) FROM public.commissions WHERE status = 'paid_out';

-- Show test accounts
SELECT '=== TEST ACCOUNTS ===' as info;
SELECT 
  au.email, 
  au.raw_user_meta_data->>'full_name' as name, 
  p.role,
  CASE WHEN p.role = 'vendor_owner' THEN (SELECT name FROM public.shops WHERE owner_id = au.id) END as shop_name
FROM auth.users au
JOIN public.profiles p ON p.id = au.id
WHERE au.email IN ('customer@test.com', 'vendor@test.com', 'admin@test.com', 'rider@test.com');

-- ============================================================================
-- IMPORTANT: Enable admin access
-- ============================================================================
-- UPDATE public.profiles SET role = 'admin'::app_role WHERE id = (SELECT id FROM auth.users WHERE email = 'admin@test.com');
