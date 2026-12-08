-- ============================================================================
-- HARDWARE ONLINE PASAL - CLEAN TEST DATA ONLY
-- Run in Supabase Dashboard → SQL Editor → New Query
-- ============================================================================
-- This ONLY removes test data (by email/shop slug), preserves all real data
-- ============================================================================

-- Use CTEs to avoid any column resolution issues

WITH test_users AS (
  SELECT id FROM auth.users 
  WHERE email IN ('customer@test.com', 'vendor@test.com', 'admin@test.com', 'rider@test.com')
),
test_shop AS (
  SELECT id FROM public.shops 
  WHERE slug = 'test-hardware-store'
),
test_orders AS (
  SELECT id FROM public.orders 
  WHERE buyer_id IN (SELECT id FROM test_users)
),
vendor_shop AS (
  SELECT id FROM public.shops 
  WHERE owner_id IN (SELECT id FROM auth.users WHERE email = 'vendor@test.com')
)

-- 1. Order items
DELETE FROM public.order_items WHERE order_id IN (SELECT id FROM test_orders);

-- 2. Commissions
DELETE FROM public.commissions WHERE order_id IN (SELECT id FROM test_orders);

-- 3. Orders
DELETE FROM public.orders WHERE buyer_id IN (SELECT id FROM test_users);

-- 4. Vendor products
DELETE FROM public.vendor_products WHERE vendor_id IN (SELECT id FROM vendor_shop);

-- 5. Test products (by known slugs)
DELETE FROM public.products 
WHERE slug IN (
  'copper-wire-2.5mm', 'led-bulb-9w', 'pvc-pipe-half-inch', 'water-tap-chrome',
  'wall-paint-white-20l', 'paint-brush-set', 'hammer-500g', 'screwdriver-set',
  'safety-helmet', 'work-gloves'
);

-- 6. Test shop
DELETE FROM public.shops WHERE slug = 'test-hardware-store';

-- 7. Rider profile
DELETE FROM public.riders WHERE user_id IN (SELECT id FROM auth.users WHERE email = 'rider@test.com');

-- 8. Profiles
DELETE FROM public.profiles WHERE id IN (SELECT id FROM test_users);

-- 9. Auth users
DELETE FROM auth.users WHERE email IN ('customer@test.com', 'vendor@test.com', 'admin@test.com', 'rider@test.com');

-- Verify cleanup
SELECT '=== CLEANUP COMPLETE ===' as status;
SELECT 'Remaining test users' as check, count(*) FROM auth.users WHERE email LIKE '%@test.com';
SELECT 'Remaining test shops' as check, count(*) FROM public.shops WHERE slug = 'test-hardware-store';
SELECT 'Remaining test products' as check, count(*) FROM public.products WHERE slug IN (
  'copper-wire-2.5mm', 'led-bulb-9w', 'pvc-pipe-half-inch', 'water-tap-chrome',
  'wall-paint-white-20l', 'paint-brush-set', 'hammer-500g', 'screwdriver-set',
  'safety-helmet', 'work-gloves'
);
