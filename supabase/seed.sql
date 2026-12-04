-- Local development fixtures only. This file is run by `supabase db reset`;
-- `supabase db push` does not apply it. Never run it against a hosted project.
-- Demo login password for every account below: DemoPass123!

begin;

create temporary table seed_users (
  user_key text primary key,
  id uuid not null unique,
  email text not null unique,
  full_name text not null,
  phone text not null,
  app_role text not null,
  admin_role text
) on commit drop;

insert into seed_users (user_key, id, email, full_name, phone, app_role, admin_role) values
  ('admin',    '00000000-0000-4000-8000-000000000001', 'seed-admin@hardware.test',    'Demo Admin',        '0000000001', 'admin',       'super_admin'),
  ('owner',    '00000000-0000-4000-8000-000000000002', 'seed-vendor@hardware.test',   'Demo Shop Owner',   '0000000002', 'vendor_owner', null),
  ('staff',    '00000000-0000-4000-8000-000000000003', 'seed-staff@hardware.test',    'Demo Shop Staff',   '0000000003', 'vendor_staff', null),
  ('rider',    '00000000-0000-4000-8000-000000000004', 'seed-rider@hardware.test',    'Demo Rider',        '0000000004', 'rider',       null),
  ('customer', '00000000-0000-4000-8000-000000000005', 'seed-customer@hardware.test', 'Demo Customer',     '0000000005', 'customer',    null),
  ('referred', '00000000-0000-4000-8000-000000000006', 'seed-friend@hardware.test',   'Demo Referred User','0000000006', 'customer',    null);

-- Admin roles are migration-seeded in some environments; upsert them here so
-- this fixture also works when the role table starts empty.
insert into public.admin_roles (id, name, description, permissions, sort_order) values
  ('super_admin', 'Super Admin', 'Local demo role with full access', '{"manage_admins":true,"manage_vendors":true,"manage_riders":true,"manage_categories":true,"manage_products":true,"view_analytics":true,"manage_commissions":true,"manage_settings":true,"view_all_orders":true}'::jsonb, 1),
  ('admin', 'Admin', 'Local demo operational role', '{"manage_vendors":true,"manage_riders":true,"manage_categories":true,"manage_products":true,"view_analytics":true,"manage_commissions":true,"view_all_orders":true}'::jsonb, 2),
  ('staff', 'Staff', 'Local demo limited role', '{"manage_categories":true,"manage_products":true,"view_analytics":true}'::jsonb, 3)
on conflict (id) do nothing;

-- Create local-only auth users so the role workspaces can be opened in the app.
-- The auth trigger creates profiles and loyalty profiles; the upserts below
-- also repair those rows when this script is run again.
insert into auth.users (
  id, aud, role, email, encrypted_password, email_confirmed_at,
  raw_app_meta_data, raw_user_meta_data, created_at, updated_at
)
select
  u.id,
  'authenticated',
  'authenticated',
  u.email,
  extensions.crypt('DemoPass123!', extensions.gen_salt('bf')),
  now(),
  '{"provider":"email","providers":["email"]}'::jsonb,
  jsonb_build_object('full_name', u.full_name),
  now(),
  now()
from seed_users u
on conflict (id) do nothing;

insert into auth.identities (
  id, user_id, identity_data, provider, provider_id, last_sign_in_at, created_at, updated_at
)
select
  gen_random_uuid(),
  u.id,
  jsonb_build_object('sub', u.id::text, 'email', u.email, 'email_verified', true),
  'email',
  u.email,
  now(),
  now(),
  now()
from seed_users u
on conflict (provider_id, provider) do nothing;

insert into public.profiles (id, role, full_name, phone, preferred_language, admin_role)
select u.id, u.app_role::public.app_role, u.full_name, u.phone, 'en', u.admin_role
from seed_users u
on conflict (id) do nothing;

insert into public.categories (name, slug, sort_order) values
  ('Tools', 'tools', 10),
  ('Fasteners', 'fasteners', 20),
  ('Plumbing', 'plumbing', 30),
  ('Electrical', 'electrical', 40),
  ('Paint & Supplies', 'paint-supplies', 50),
  ('Building Materials', 'building-materials', 60),
  ('Safety', 'safety', 70),
  ('Bathroom', 'bathroom', 80),
  ('Locks & Security', 'locks-security', 90),
  ('Gardening', 'gardening', 100)
on conflict (slug) do nothing;

insert into public.categories (name, slug, parent_id, sort_order)
select seed.name, seed.slug, parent.id, seed.sort_order
from (values
  ('Hand Tools', 'hand-tools', 'tools', 10),
  ('Power Tools', 'power-tools', 'tools', 20),
  ('Tool Accessories', 'tool-accessories', 'tools', 30),
  ('Hammers', 'hammers', 'hand-tools', 10),
  ('Screwdrivers', 'screwdrivers', 'hand-tools', 20),
  ('Pliers', 'pliers', 'hand-tools', 30),
  ('Wrenches', 'wrenches', 'hand-tools', 40),
  ('Chisels', 'chisels', 'hand-tools', 50),
  ('Hand Saws', 'hand-saws', 'hand-tools', 60),
  ('Drill Machines', 'drill-machines', 'power-tools', 10),
  ('Angle Grinders', 'angle-grinders', 'power-tools', 20),
  ('Circular Saws', 'circular-saws', 'power-tools', 30),
  ('Sanders', 'sanders', 'power-tools', 40),
  ('Nuts', 'nuts', 'fasteners', 10),
  ('Bolts', 'bolts', 'fasteners', 20),
  ('Washers', 'washers', 'fasteners', 30),
  ('Screws', 'screws', 'fasteners', 40),
  ('Nails', 'nails', 'fasteners', 50),
  ('Rivets', 'rivets', 'fasteners', 60),
  ('Staples', 'staples', 'fasteners', 70),
  ('Anchors', 'anchors', 'fasteners', 80),
  ('Pipes', 'pipes', 'plumbing', 10),
  ('Pipe Fittings', 'pipe-fittings', 'plumbing', 20),
  ('Valves', 'valves', 'plumbing', 30),
  ('Taps', 'taps', 'plumbing', 40),
  ('Water Tanks', 'water-tanks', 'plumbing', 50),
  ('Plumbing Accessories', 'plumbing-accessories', 'plumbing', 60),
  ('Wires', 'wires', 'electrical', 10),
  ('Cables', 'cables', 'electrical', 20),
  ('Switches', 'switches', 'electrical', 30),
  ('Sockets', 'sockets', 'electrical', 40),
  ('MCBs', 'mcbs', 'electrical', 50),
  ('Distribution Boards', 'distribution-boards', 'electrical', 60),
  ('Electrical Accessories', 'electrical-accessories', 'electrical', 70)
) as seed(name, slug, parent_slug, sort_order)
join public.categories parent on parent.slug = seed.parent_slug
on conflict (slug) do nothing;

-- Add the second level after its parent categories exist.
insert into public.categories (name, slug, parent_id, sort_order)
select seed.name, seed.slug, parent.id, seed.sort_order
from (values
  ('Hammers', 'hammers', 'hand-tools', 10),
  ('Screwdrivers', 'screwdrivers', 'hand-tools', 20),
  ('Pliers', 'pliers', 'hand-tools', 30),
  ('Wrenches', 'wrenches', 'hand-tools', 40),
  ('Chisels', 'chisels', 'hand-tools', 50),
  ('Hand Saws', 'hand-saws', 'hand-tools', 60),
  ('Drill Machines', 'drill-machines', 'power-tools', 10),
  ('Angle Grinders', 'angle-grinders', 'power-tools', 20),
  ('Circular Saws', 'circular-saws', 'power-tools', 30),
  ('Sanders', 'sanders', 'power-tools', 40)
) as seed(name, slug, parent_slug, sort_order)
join public.categories parent on parent.slug = seed.parent_slug
on conflict (slug) do nothing;

insert into public.products (name, slug, description, category_id, brand, model, unit)
select seed.name, seed.slug, seed.description, category.id, seed.brand, seed.model, seed.unit
from (values
  ('Demo 13mm Drill Machine', 'demo-13mm-drill-machine', 'Local demo catalog item.', 'drill-machines', 'Demo Brand', 'D-13', 'each'),
  ('Demo Claw Hammer 500g', 'demo-claw-hammer-500g', 'Local demo catalog item.', 'hammers', 'Demo Brand', 'H-500', 'each'),
  ('Demo Screwdriver Set', 'demo-screwdriver-set', 'Local demo catalog item.', 'screwdrivers', 'Demo Brand', 'S-SET', 'set'),
  ('Demo PVC Pipe 1 inch', 'demo-pvc-pipe-1-inch', 'Local demo catalog item.', 'pipes', 'Demo Brand', 'P-1', 'length'),
  ('Demo Electrical Wire 2.5mm', 'demo-electrical-wire-25mm', 'Local demo catalog item.', 'wires', 'Demo Brand', 'W-25', 'meter'),
  ('Demo Concrete Nails 2 inch', 'demo-concrete-nails-2-inch', 'Local demo catalog item.', 'nails', 'Demo Brand', 'N-2', 'pack')
) as seed(name, slug, description, category_slug, brand, model, unit)
join public.categories category on category.slug = seed.category_slug
on conflict (slug) do nothing;

insert into public.vendors (
  name, slug, description, phone, email, address_line, city, district, province,
  location, delivery_radius_meters, estimated_delivery_minutes, base_delivery_fee,
  commission_rate, status, is_demo, owner_id
)
select
  seed.name, seed.slug, seed.description, seed.phone, seed.email, seed.address_line,
  seed.city, seed.district, seed.province,
  extensions.st_setsrid(extensions.st_makepoint(seed.longitude, seed.latitude), 4326)::extensions.geography,
  seed.radius_meters, seed.delivery_minutes, seed.delivery_fee, 0.10000,
  'active'::public.vendor_status, true, owner.id
from (values
  ('DEMO — Kathmandu Hardware', 'demo-kathmandu-hardware', 'Synthetic local-development shop.', '0000000011', 'kathmandu-demo@hardware.test', 'Demo address, New Road', 'Kathmandu', 'Kathmandu', 'Bagmati', 85.3140::double precision, 27.7040::double precision, 8000, 45, 100::numeric),
  ('DEMO — Lalitpur Supply', 'demo-lalitpur-supply', 'Synthetic local-development shop.', '0000000012', 'lalitpur-demo@hardware.test', 'Demo address, Pulchowk', 'Lalitpur', 'Lalitpur', 'Bagmati', 85.3240::double precision, 27.6760::double precision, 8000, 55, 120::numeric)
) as seed(name, slug, description, phone, email, address_line, city, district, province, longitude, latitude, radius_meters, delivery_minutes, delivery_fee)
cross join (select id from seed_users where user_key = 'owner') owner
on conflict (slug) do nothing;

insert into public.vendor_products (
  vendor_id, product_id, vendor_sku, price, cost_price, stock_quantity,
  reserved_quantity, currency, is_active, approval_status
)
select
  vendor.id, product.id, seed.vendor_sku, seed.price, seed.cost_price,
  seed.stock_quantity, 0, 'NPR', true, 'approved'
from (values
  ('demo-kathmandu-hardware', 'demo-13mm-drill-machine', 'DEMO-DRILL-01', 7500.00::numeric, 6000.00::numeric, 4),
  ('demo-lalitpur-supply', 'demo-13mm-drill-machine', 'DEMO-DRILL-02', 7300.00::numeric, 5900.00::numeric, 2),
  ('demo-kathmandu-hardware', 'demo-claw-hammer-500g', 'DEMO-HAMMER-01', 850.00::numeric, 600.00::numeric, 12),
  ('demo-lalitpur-supply', 'demo-screwdriver-set', 'DEMO-SCREW-01', 1250.00::numeric, 800.00::numeric, 7),
  ('demo-lalitpur-supply', 'demo-pvc-pipe-1-inch', 'DEMO-PIPE-01', 420.00::numeric, 300.00::numeric, 20),
  ('demo-kathmandu-hardware', 'demo-electrical-wire-25mm', 'DEMO-WIRE-01', 115.00::numeric, 75.00::numeric, 50),
  ('demo-kathmandu-hardware', 'demo-concrete-nails-2-inch', 'DEMO-NAILS-01', 180.00::numeric, 110.00::numeric, 0)
) as seed(vendor_slug, product_slug, vendor_sku, price, cost_price, stock_quantity)
join public.vendors vendor on vendor.slug = seed.vendor_slug
join public.products product on product.slug = seed.product_slug
on conflict (vendor_id, product_id) do nothing;

insert into public.vendor_categories (vendor_id, category_id)
select vendor.id, category.id
from (values
  ('demo-kathmandu-hardware', 'tools'),
  ('demo-kathmandu-hardware', 'electrical'),
  ('demo-lalitpur-supply', 'plumbing'),
  ('demo-lalitpur-supply', 'tools')
) as seed(vendor_slug, category_slug)
join public.vendors vendor on vendor.slug = seed.vendor_slug
join public.categories category on category.slug = seed.category_slug
on conflict (vendor_id, category_id) do nothing;

insert into public.vendor_staff (vendor_id, user_id, staff_role, is_active, invited_by)
select vendor.id, staff.id, 'inventory', true, owner.id
from public.vendors vendor
cross join (select id from seed_users where user_key = 'staff') staff
cross join (select id from seed_users where user_key = 'owner') owner
where vendor.slug = 'demo-kathmandu-hardware'
on conflict (vendor_id, user_id) do nothing;

insert into public.riders (user_id, status, vehicle_type, current_location, location_updated_at, application_status)
select
  rider.id,
  'available'::public.rider_status,
  'motorcycle',
  extensions.st_setsrid(extensions.st_makepoint(85.3100, 27.7000), 4326)::extensions.geography,
  now(),
  'approved'
from seed_users rider
where rider.user_key = 'rider'
on conflict (user_id) do nothing;

-- The database address trigger requires the owning customer auth context.
select
  set_config('request.jwt.claim.sub', customer.id::text, true),
  set_config('request.jwt.claims', jsonb_build_object(
    'sub', customer.id::text,
    'role', 'authenticated',
    'aud', 'authenticated'
  )::text, true)
from seed_users customer
where customer.user_key = 'customer';

insert into public.addresses (
  id, user_id, label, recipient_name, phone, address_line, city, district,
  province, location, is_default
)
select
  '00000000-0000-4000-8000-000000000010', customer.id, 'Home', customer.full_name,
  customer.phone, 'Demo address, Baluwatar', 'Kathmandu', 'Kathmandu', 'Bagmati',
  extensions.st_setsrid(extensions.st_makepoint(85.3200, 27.7200), 4326)::extensions.geography,
  true
from seed_users customer
where customer.user_key = 'customer'
on conflict (id) do nothing;

select
  set_config('request.jwt.claim.sub', '', true),
  set_config('request.jwt.claims', '', true);

insert into public.product_images (id, product_id, image_url, alt_text, sort_order)
select
  '00000000-0000-4000-8000-000000000020', product.id,
  'https://example.invalid/demo/13mm-drill-machine.jpg',
  'Demo 13mm drill machine', 0
from public.products product
where product.slug = 'demo-13mm-drill-machine'
on conflict (id) do nothing;

insert into public.vendor_payout_accounts (
  vendor_id, account_name, account_number, bank_name, bank_branch, pan_number, vat_number
)
select vendor.id, 'Demo Shop Settlement', '0000000000', 'Demo Bank', 'Local fixture', 'DEMO-PAN', 'DEMO-VAT'
from public.vendors vendor
where vendor.slug = 'demo-kathmandu-hardware'
on conflict (vendor_id) do nothing;

insert into public.vendor_product_submissions (
  id, vendor_id, submitted_by, category_id, product_name, brand, model, unit,
  vendor_sku, price, stock_quantity, status
)
select
  '00000000-0000-4000-8000-000000000030', vendor.id, owner.id, category.id,
  'Demo pending tile adhesive', 'Demo Brand', 'TA-20', 'bag', 'DEMO-TILE-001',
  320.00, 15, 'pending'
from public.vendors vendor
cross join (select id from seed_users where user_key = 'owner') owner
join public.categories category on category.slug = 'building-materials'
where vendor.slug = 'demo-kathmandu-hardware'
on conflict (id) do nothing;

insert into public.carts (user_id)
select id from seed_users where user_key = 'customer'
on conflict (user_id) do nothing;

insert into public.cart_items (cart_id, product_id, vendor_product_id, quantity, unit_price)
select cart.id, product.id, vendor_product.id, 1, vendor_product.price
from public.carts cart
join seed_users customer on customer.id = cart.user_id and customer.user_key = 'customer'
join public.products product on product.slug = 'demo-pvc-pipe-1-inch'
join public.vendors vendor on vendor.slug = 'demo-lalitpur-supply'
join public.vendor_products vendor_product on vendor_product.vendor_id = vendor.id and vendor_product.product_id = product.id
on conflict (cart_id, vendor_product_id) do nothing;

-- The database order trigger requires the order's customer auth context.
select
  set_config('request.jwt.claim.sub', customer.id::text, true),
  set_config('request.jwt.claims', jsonb_build_object(
    'sub', customer.id::text,
    'role', 'authenticated',
    'aud', 'authenticated'
  )::text, true)
from seed_users customer
where customer.user_key = 'customer';

insert into public.orders (
  id, customer_id, vendor_id, address_id, delivery_address_snapshot, status,
  payment_method, payment_status, subtotal, delivery_fee, discount, total,
  commission_rate_snapshot, notes, created_at, updated_at
)
select
  seed.id, customer.id, vendor.id, address.id, seed.address_snapshot,
  seed.status::public.order_status, 'cash_on_delivery'::public.payment_method,
  seed.payment_status::public.payment_status, seed.subtotal, seed.delivery_fee,
  0, seed.subtotal + seed.delivery_fee, 0.10000,
  'Local demo order; no real fulfillment requested.', now() - seed.order_age,
  now() - seed.order_age + interval '2 hours'
from (values
  ('00000000-0000-4000-8000-000000000040'::uuid, 'demo-kathmandu-hardware', 'delivered', 'paid', 850.00::numeric, 100.00::numeric, interval '120 days', jsonb_build_object('recipient_name', 'Demo Customer', 'phone', '0000000005', 'address_line', 'Demo address, Baluwatar', 'city', 'Kathmandu', 'district', 'Kathmandu', 'province', 'Bagmati')),
  ('00000000-0000-4000-8000-000000000041'::uuid, 'demo-kathmandu-hardware', 'delivered', 'paid', 7500.00::numeric, 100.00::numeric, interval '110 days', jsonb_build_object('recipient_name', 'Demo Customer', 'phone', '0000000005', 'address_line', 'Demo address, Baluwatar', 'city', 'Kathmandu', 'district', 'Kathmandu', 'province', 'Bagmati')),
  ('00000000-0000-4000-8000-000000000042'::uuid, 'demo-lalitpur-supply', 'pending', 'pending', 840.00::numeric, 120.00::numeric, interval '2 hours', jsonb_build_object('recipient_name', 'Demo Customer', 'phone', '0000000005', 'address_line', 'Demo address, Baluwatar', 'city', 'Kathmandu', 'district', 'Kathmandu', 'province', 'Bagmati'))
) as seed(id, vendor_slug, status, payment_status, subtotal, delivery_fee, order_age, address_snapshot)
cross join (select id from seed_users where user_key = 'customer') customer
cross join (select id from public.addresses where id = '00000000-0000-4000-8000-000000000010') address
join public.vendors vendor on vendor.slug = seed.vendor_slug
on conflict (id) do nothing;

select
  set_config('request.jwt.claim.sub', '', true),
  set_config('request.jwt.claims', '', true);

insert into public.order_items (
  id, order_id, vendor_product_id, product_name_snapshot, unit_snapshot,
  unit_price_snapshot, quantity, line_total
)
select seed.id, order_row.id, vendor_product.id, product.name, product.unit,
  seed.unit_price, seed.quantity, seed.unit_price * seed.quantity
from (values
  ('00000000-0000-4000-8000-000000000050'::uuid, '00000000-0000-4000-8000-000000000040'::uuid, 'demo-kathmandu-hardware', 'demo-claw-hammer-500g', 850.00::numeric, 1),
  ('00000000-0000-4000-8000-000000000051'::uuid, '00000000-0000-4000-8000-000000000041'::uuid, 'demo-kathmandu-hardware', 'demo-13mm-drill-machine', 7500.00::numeric, 1),
  ('00000000-0000-4000-8000-000000000052'::uuid, '00000000-0000-4000-8000-000000000042'::uuid, 'demo-lalitpur-supply', 'demo-pvc-pipe-1-inch', 420.00::numeric, 2)
) as seed(id, order_id, vendor_slug, product_slug, unit_price, quantity)
join public.orders order_row on order_row.id = seed.order_id
join public.vendors vendor on vendor.slug = seed.vendor_slug
join public.products product on product.slug = seed.product_slug
join public.vendor_products vendor_product on vendor_product.vendor_id = vendor.id and vendor_product.product_id = product.id
on conflict (id) do nothing;

insert into public.order_status_history (order_id, from_status, to_status, changed_by, note, created_at)
select order_row.id, null, order_row.status, null, 'Local demo seed status', order_row.created_at
from public.orders order_row
where order_row.id in (
  '00000000-0000-4000-8000-000000000040',
  '00000000-0000-4000-8000-000000000041',
  '00000000-0000-4000-8000-000000000042'
)
and not exists (
  select 1 from public.order_status_history history
  where history.order_id = order_row.id and history.to_status = order_row.status
);

insert into public.payments (
  id, order_id, method, status, amount, currency, cash_collected_by,
  cash_collected_at, idempotency_key, provider_payload
)
select seed.id, order_row.id, 'cash_on_delivery'::public.payment_method,
  seed.status::public.payment_status, order_row.total, 'NPR',
  case when seed.status = 'paid' then rider.id else null end,
  case when seed.status = 'paid' then order_row.updated_at else null end,
  seed.idempotency_key, '{"seed":"local-demo"}'::jsonb
from (values
  ('00000000-0000-4000-8000-000000000060'::uuid, '00000000-0000-4000-8000-000000000040'::uuid, 'paid', 'seed-order-040-payment'),
  ('00000000-0000-4000-8000-000000000061'::uuid, '00000000-0000-4000-8000-000000000041'::uuid, 'paid', 'seed-order-041-payment'),
  ('00000000-0000-4000-8000-000000000062'::uuid, '00000000-0000-4000-8000-000000000042'::uuid, 'pending', 'seed-order-042-payment')
) as seed(id, order_id, status, idempotency_key)
join public.orders order_row on order_row.id = seed.order_id
cross join (select id from seed_users where user_key = 'rider') rider
on conflict (id) do nothing;

insert into public.commissions (
  order_id, vendor_id, subtotal_snapshot, rate_snapshot, commission_amount,
  vendor_payout, status, paid_at, payout_reference
)
select order_row.id, order_row.vendor_id, order_row.subtotal,
  order_row.commission_rate_snapshot,
  round(order_row.subtotal * order_row.commission_rate_snapshot, 2),
  order_row.subtotal - round(order_row.subtotal * order_row.commission_rate_snapshot, 2),
  case when order_row.status = 'delivered' then 'earned'::public.commission_status else 'pending'::public.commission_status end,
  null, null
from public.orders order_row
where order_row.id in (
  '00000000-0000-4000-8000-000000000040',
  '00000000-0000-4000-8000-000000000041',
  '00000000-0000-4000-8000-000000000042'
)
on conflict (order_id) do nothing;

insert into public.delivery_assignments (
  id, order_id, rider_id, status, distance_to_vendor_meters, offered_at,
  accepted_at, picked_up_at, delivered_at
)
select
  '00000000-0000-4000-8000-000000000070',
  order_row.id,
  rider.id,
  'delivered'::public.assignment_status,
  850,
  order_row.created_at,
  order_row.created_at + interval '15 minutes',
  order_row.created_at + interval '1 hour',
  order_row.updated_at
from public.orders order_row
cross join (select id from seed_users where user_key = 'rider') rider
where order_row.id = '00000000-0000-4000-8000-000000000040'
on conflict (id) do nothing;

insert into public.delivery_proofs (
  id, assignment_id, order_id, created_by, proof_type, photos, signature, notes
)
select
  '00000000-0000-4000-8000-000000000080', assignment.id, assignment.order_id,
  rider.id, 'delivery', '[]'::jsonb, 'Demo signature', 'Synthetic local delivery proof.'
from public.delivery_assignments assignment
cross join (select id from seed_users where user_key = 'rider') rider
where assignment.id = '00000000-0000-4000-8000-000000000070'
on conflict (id) do nothing;

insert into public.rider_incentives (
  delivery_assignment_id, rider_id, order_id, margin_amount,
  incentive_rate, incentive_amount, status
)
select assignment.id, rider.id, assignment.order_id, 250.00, 0.0200, 5.00, 'earned'
from public.delivery_assignments assignment
cross join (select id from seed_users where user_key = 'rider') rider
where assignment.id = '00000000-0000-4000-8000-000000000070'
on conflict (delivery_assignment_id) do nothing;

insert into public.rider_location_history (rider_id, location, accuracy_meters, recorded_at)
select
  rider.id,
  extensions.st_setsrid(extensions.st_makepoint(85.3100, 27.7000), 4326)::extensions.geography,
  5.0,
  now() - interval '5 minutes'
from seed_users rider
where rider.user_key = 'rider'
and not exists (
  select 1 from public.rider_location_history history
  where history.rider_id = rider.id
    and history.accuracy_meters = 5.0
    and extensions.st_x(history.location::extensions.geometry) = 85.3100
    and extensions.st_y(history.location::extensions.geometry) = 27.7000
);

insert into public.reviews (id, product_id, customer_id, vendor_id, order_id, rating, comment)
select
  '00000000-0000-4000-8000-000000000090', product.id, customer.id,
  vendor.id, order_row.id, 5, 'Demo review for local development.'
from public.products product
join public.vendor_products vendor_product on vendor_product.product_id = product.id
join public.vendors vendor on vendor.id = vendor_product.vendor_id and vendor.slug = 'demo-kathmandu-hardware'
join public.orders order_row on order_row.id = '00000000-0000-4000-8000-000000000040'
cross join (select id from seed_users where user_key = 'customer') customer
where product.slug = 'demo-claw-hammer-500g'
on conflict (product_id, customer_id) do nothing;

insert into public.favorites (user_id, product_id)
select customer.id, product.id
from seed_users customer
cross join public.products product
where customer.user_key = 'customer' and product.slug = 'demo-13mm-drill-machine'
on conflict (user_id, product_id) do nothing;

insert into public.loyalty_tiers (id, name, min_points, points_per_100_npr, benefits, sort_order) values
  ('bronze', 'Bronze', 0, 1.00, '["Earn points on purchases"]'::jsonb, 1),
  ('silver', 'Silver', 5000, 1.25, '["Priority support"]'::jsonb, 2),
  ('gold', 'Gold', 15000, 1.50, '["Free delivery"]'::jsonb, 3),
  ('platinum', 'Platinum', 50000, 2.00, '["Dedicated support"]'::jsonb, 4)
on conflict (id) do nothing;

insert into public.loyalty_profiles (user_id, points, total_spent, orders_count, referral_code, referred_by)
select customer.id, 85, 8550.00, 2, 'HPSEED01', null
from seed_users customer
where customer.user_key = 'customer'
on conflict (user_id) do nothing;

insert into public.loyalty_profiles (user_id, points, total_spent, orders_count, referral_code, referred_by)
select referred.id, 25, 0, 0, 'HPSEED02', customer.id
from seed_users referred
cross join (select id from seed_users where user_key = 'customer') customer
where referred.user_key = 'referred'
on conflict (user_id) do nothing;

insert into public.loyalty_points (user_id, order_id, type, points, balance_after, description, metadata)
select customer.id, order_row.id, 'earned', 85, 85,
  'Local demo points from completed orders', '{"seed":"local-demo"}'::jsonb
from seed_users customer
join public.orders order_row on order_row.id = '00000000-0000-4000-8000-000000000041'
where customer.user_key = 'customer'
and not exists (
  select 1 from public.loyalty_points points
  where points.user_id = customer.id and points.order_id = order_row.id
    and points.type = 'earned' and points.description = 'Local demo points from completed orders'
);

insert into public.referrals (referrer_id, referred_id, referrer_bonus_points, referred_bonus_points, status, completed_at)
select customer.id, referred.id, 25, 25, 'completed', now() - interval '30 days'
from seed_users customer
cross join (select id from seed_users where user_key = 'referred') referred
where customer.user_key = 'customer'
on conflict (referred_id) do nothing;

insert into public.conversations (
  id, order_id, delivery_assignment_id, customer_id, vendor_id, rider_id,
  status, last_message_at
)
select
  '00000000-0000-4000-8000-000000000100', order_row.id, assignment.id,
  customer.id, vendor.id, rider.id, 'active', now() - interval '1 day'
from public.orders order_row
join public.vendors vendor on vendor.id = order_row.vendor_id
left join public.delivery_assignments assignment on assignment.order_id = order_row.id
cross join (select id from seed_users where user_key = 'customer') customer
cross join (select id from seed_users where user_key = 'rider') rider
where order_row.id = '00000000-0000-4000-8000-000000000040'
on conflict (order_id) do nothing;

insert into public.messages (id, conversation_id, sender_id, sender_role, content, message_type, is_read)
select
  '00000000-0000-4000-8000-000000000110', conversation.id,
  customer.id, 'customer', 'Thanks, I received the delivery.', 'text', true
from public.conversations conversation
cross join (select id from seed_users where user_key = 'customer') customer
where conversation.id = '00000000-0000-4000-8000-000000000100'
on conflict (id) do nothing;

insert into public.vendor_notifications (id, vendor_id, order_id, type, title, body, data, push_sent)
select
  seed.id, vendor.id, order_row.id, 'demo_seed', 'Demo order update',
  'This is a synthetic local-development notification.',
  jsonb_build_object('seed', 'local-demo', 'order_id', order_row.id), false
from (values
  ('00000000-0000-4000-8000-000000000120'::uuid, '00000000-0000-4000-8000-000000000040'::uuid),
  ('00000000-0000-4000-8000-000000000121'::uuid, '00000000-0000-4000-8000-000000000042'::uuid)
) as seed(id, order_id)
join public.orders order_row on order_row.id = seed.order_id
join public.vendors vendor on vendor.id = order_row.vendor_id
on conflict (id) do nothing;

insert into public.audit_logs (id, actor_id, actor_role, action, resource_type, resource_id, metadata)
select
  '00000000-0000-4000-8000-000000000130', admin.id, 'admin', 'seed.demo_data',
  'orders', '00000000-0000-4000-8000-000000000040', '{"seed":"local-demo"}'::jsonb
from seed_users admin
where admin.user_key = 'admin'
on conflict (id) do nothing;

insert into public.admin_settings (key, value, description, category, is_public)
values
  ('seed.demo_mode', 'true'::jsonb, 'Marks local demo fixtures; not a production setting.', 'development', false),
  ('seed.demo_order_count', '3'::jsonb, 'Number of sample orders created by the local seed.', 'development', false)
on conflict (key) do nothing;

insert into public.feature_flags (key, enabled, description, rollout_percentage, target_roles)
values ('seed.demo_data', true, 'Identifies local demo fixtures.', 100, '{}'::text[])
on conflict (key) do nothing;

insert into public.sentry_config (
  id, dsn, environment, release, traces_sample_rate,
  profiles_sample_rate, enable_tracking, ignored_errors
)
values (1, null, 'development', 'local-seed', 0, 0, false, '[]'::jsonb)
on conflict (id) do nothing;

insert into public.error_logs (
  user_id, session_id, error_type, severity, message, context, url, tags, fingerprint
)
select
  customer.id, 'seed-demo-session', 'frontend', 'info',
  'Synthetic local demo event', '{"seed":"local-demo"}'::jsonb,
  'http://localhost:3000/demo', '{"source":"seed"}'::jsonb,
  'seed-demo-frontend-event-v1'
from seed_users customer
where customer.user_key = 'customer'
and not exists (
  select 1 from public.error_logs log
  where log.fingerprint = 'seed-demo-frontend-event-v1'
);

insert into public.performance_metrics (
  user_id, session_id, metric_type, name, value, unit, url, method, status_code, metadata
)
select
  customer.id, 'seed-demo-session', 'page_load', 'demo_home_load', 120, 'ms',
  'http://localhost:3000/', 'GET', 200, '{"seed":"local-demo"}'::jsonb
from seed_users customer
where customer.user_key = 'customer'
and not exists (
  select 1 from public.performance_metrics metric
  where metric.session_id = 'seed-demo-session' and metric.name = 'demo_home_load'
);

insert into public.user_feedback (user_id, error_log_id, name, email, message, status)
select
  customer.id, log.id,
  'Demo Customer', customer.email, 'Synthetic local feedback entry.', 'open'
from seed_users customer
join public.error_logs log on log.fingerprint = 'seed-demo-frontend-event-v1'
where customer.user_key = 'customer'
and not exists (
  select 1 from public.user_feedback feedback
  where feedback.user_id = customer.id
    and feedback.message = 'Synthetic local feedback entry.'
);

insert into public.push_tokens (user_id, token, device_type, app_version, device_id)
select customer.id, 'SeedOnlyNotARealPushToken', 'android', 'local-demo', 'seed-device'
from seed_users customer
where customer.user_key = 'customer'
on conflict (user_id, token) do nothing;

insert into public.web_push_subscriptions (user_id, endpoint, p256dh_key, auth_key, user_agent)
select customer.id, 'https://example.invalid/seed/demo-subscription', 'seed-not-a-real-p256dh-key',
  'seed-not-a-real-auth-key', 'Local demo fixture'
from seed_users customer
where customer.user_key = 'customer'
on conflict (user_id, endpoint) do nothing;

commit;

-- Local demo accounts all use DemoPass123!:
--   seed-admin@hardware.test
--   seed-vendor@hardware.test
--   seed-staff@hardware.test
--   seed-rider@hardware.test
--   seed-customer@hardware.test
--   seed-friend@hardware.test
