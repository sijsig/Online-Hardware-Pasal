-- ============================================================================
-- DATABASE INSPECTION QUERIES
-- Run in Supabase Dashboard → SQL Editor to see actual schema
-- ============================================================================

-- 1. Check orders table columns
SELECT column_name, data_type, is_nullable, column_default
FROM information_schema.columns
WHERE table_schema = 'public' AND table_name = 'orders'
ORDER BY ordinal_position;

-- 2. Check all tables in public schema
SELECT table_name
FROM information_schema.tables
WHERE table_schema = 'public' AND table_type = 'BASE TABLE'
ORDER BY table_name;

-- 3. Check auth.users columns
SELECT column_name, data_type
FROM information_schema.columns
WHERE table_schema = 'auth' AND table_name = 'users'
ORDER BY ordinal_position;

-- 4. Check profiles table columns
SELECT column_name, data_type, is_nullable
FROM information_schema.columns
WHERE table_schema = 'public' AND table_name = 'profiles'
ORDER BY ordinal_position;

-- 5. Check shops table columns
SELECT column_name, data_type, is_nullable
FROM information_schema.columns
WHERE table_schema = 'public' AND table_name = 'shops'
ORDER BY ordinal_position;

-- 6. Check if test data exists
SELECT 'auth.users' as table_name, count(*) FROM auth.users WHERE email LIKE '%@test.com'
UNION ALL SELECT 'profiles', count(*) FROM public.profiles p JOIN auth.users au ON au.id = p.id WHERE au.email LIKE '%@test.com'
UNION ALL SELECT 'shops', count(*) FROM public.shops WHERE slug = 'test-hardware-store'
UNION ALL SELECT 'orders', count(*) FROM public.orders
UNION ALL SELECT 'products', count(*) FROM public.products
UNION ALL SELECT 'vendor_products', count(*) FROM public.vendor_products;

-- 7. Sample orders data (if any)
SELECT id, buyer_id, shop_id, status, subtotal, total, created_at
FROM public.orders
LIMIT 5;
