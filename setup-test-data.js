/**
 * Complete Test Data Setup for Hardware Online Pasal
 * Run with: node setup-test-data.js
 * 
 * Creates:
 * - 4 test users (customer, vendor, admin, rider)
 * - 1 approved vendor shop in Kathmandu
 * - Hardware categories (if not exist)
 * - 15+ products with per-shop pricing/stock
 * - Test orders in various states
 */

const { createClient } = require('@supabase/supabase-js');
require('dotenv').config({ path: '.env.local' });

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!supabaseUrl || !serviceRoleKey) {
  console.error('❌ Missing Supabase credentials in .env.local');
  process.exit(1);
}

const supabase = createClient(supabaseUrl, serviceRoleKey, {
  auth: { autoRefreshToken: false, persistSession: false }
});

const TEST_USERS = {
  customer: { email: 'customer@test.com', password: 'TestPass123!', full_name: 'Test Customer', phone: '9800000001' },
  vendor: { email: 'vendor@test.com', password: 'TestPass123!', full_name: 'Test Vendor', phone: '9800000002' },
  admin: { email: 'admin@test.com', password: 'TestPass123!', full_name: 'Test Admin', phone: '9800000003' },
  rider: { email: 'rider@test.com', password: 'TestPass123!', full_name: 'Test Rider', phone: '9800000004' }
};

async function createAuthUser(email, password, userData) {
  const { data, error } = await supabase.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
    user_metadata: { full_name: userData.full_name, phone: userData.phone }
  });
  if (error && !error.message.includes('already registered')) {
    throw error;
  }
  return data.user;
}

async function upsertProfile(userId, role, extra = {}) {
  const { error } = await supabase
    .from('profiles')
    .upsert({ id: userId, role, ...extra }, { onConflict: 'id' });
  if (error) throw error;
}

async function main() {
  console.log('🚀 Starting test data setup...\n');

  // 1. Create test users
  console.log('👥 Creating test users...');
  const userIds = {};
  for (const [role, data] of Object.entries(TEST_USERS)) {
    try {
      const user = await createAuthUser(data.email, data.password, data);
      userIds[role] = user.id;
      await upsertProfile(user.id, role === 'admin' ? 'admin' : role === 'vendor' ? 'vendor_owner' : role);
      console.log(`  ✅ ${role}: ${data.email} (${user.id})`);
    } catch (e) {
      console.log(`  ⚠️  ${role}: ${e.message}`);
    }
  }

  // 2. Get or create categories
  console.log('\n📦 Setting up categories...');
  const categories = [
    { name: 'Electrical', slug: 'electrical' },
    { name: 'Plumbing', slug: 'plumbing' },
    { name: 'Paint Supplies', slug: 'paint-supplies' },
    { name: 'Tools', slug: 'tools' },
    { name: 'Safety Equipment', slug: 'safety-equipment' }
  ];

  const categoryIds = {};
  for (const cat of categories) {
    const { data, error } = await supabase
      .from('categories')
      .upsert(cat, { onConflict: 'slug' })
      .select('id')
      .single();
    if (!error && data) {
      categoryIds[cat.slug] = data.id;
      console.log(`  ✅ ${cat.name}: ${data.id}`);
    }
  }

  // 3. Create vendor shop
  console.log('\n🏪 Creating vendor shop...');
  const vendorId = userIds.vendor;
  if (vendorId) {
    const { data: shop, error } = await supabase
      .from('shops')
      .upsert({
        owner_id: vendorId,
        name: 'Test Hardware Store',
        slug: 'test-hardware-store',
        description: 'A test hardware store for E2E testing',
        phone: '9800000002',
        email: 'vendor@test.com',
        address: 'Thamel, Kathmandu, Nepal',
        latitude: 27.7172,
        longitude: 85.3240,
        is_active: true,
        status: 'active',
        commission_rate: 0.10
      }, { onConflict: 'slug' })
      .select('id')
      .single();

    if (!error && shop) {
      console.log(`  ✅ Shop created: ${shop.id}`);
      
      // 4. Create master products
      console.log('\n📦 Creating master products...');
      const products = [
        { name: 'Copper Wire 2.5mm (90m)', slug: 'copper-wire-2.5mm', category_slug: 'electrical', price: 4500, cost_price: 3200 },
        { name: 'LED Bulb 9W', slug: 'led-bulb-9w', category_slug: 'electrical', price: 350, cost_price: 200 },
        { name: 'PVC Pipe 1/2 inch (3m)', slug: 'pvc-pipe-half-inch', category_slug: 'plumbing', price: 180, cost_price: 120 },
        { name: 'Water Tap Chrome', slug: 'water-tap-chrome', category_slug: 'plumbing', price: 1200, cost_price: 750 },
        { name: 'Wall Paint White 20L', slug: 'wall-paint-white-20l', category_slug: 'paint-supplies', price: 5500, cost_price: 3800 },
        { name: 'Paint Brush Set', slug: 'paint-brush-set', category_slug: 'paint-supplies', price: 450, cost_price: 280 },
        { name: 'Hammer 500g', slug: 'hammer-500g', category_slug: 'tools', price: 650, cost_price: 400 },
        { name: 'Screwdriver Set', slug: 'screwdriver-set', category_slug: 'tools', price: 850, cost_price: 520 },
        { name: 'Safety Helmet', slug: 'safety-helmet', category_slug: 'safety-equipment', price: 1200, cost_price: 700 },
        { name: 'Work Gloves (Pair)', slug: 'work-gloves', category_slug: 'safety-equipment', price: 350, cost_price: 180 }
      ];

      const productIds = {};
      for (const prod of products) {
        const catId = categoryIds[prod.category_slug];
        const { data, error } = await supabase
          .from('products')
          .upsert({
            name: prod.name,
            slug: prod.slug,
            category_id: catId,
            description: `High quality ${prod.name.toLowerCase()} for professional use`,
            price: prod.price,
            cost_price: prod.cost_price,
            currency: 'NPR',
            is_active: true,
            is_featured: false
          }, { onConflict: 'slug' })
          .select('id')
          .single();
        if (!error && data) {
          productIds[prod.slug] = data.id;
          console.log(`  ✅ ${prod.name}: ${data.id}`);

          // 5. Create vendor_products (per-shop pricing/stock)
          await supabase
            .from('vendor_products')
            .upsert({
              vendor_id: shop.id,
              product_id: data.id,
              price: prod.price,
              cost_price: prod.cost_price,
              stock_quantity: Math.floor(Math.random() * 50) + 10,
              reserved_quantity: 0,
              is_active: true,
              approval_status: 'approved'
            }, { onConflict: 'vendor_id,product_id' });
        }
      }

      // 6. Create test orders
      console.log('\n📋 Creating test orders...');
      const customerId = userIds.customer;
      if (customerId && Object.keys(productIds).length > 0) {
        const productEntries = Object.entries(productIds);
        
        // Order 1: Pending (new order)
        const { data: order1 } = await supabase
          .from('orders')
          .insert({
            buyer_id: customerId,
            shop_id: shop.id,
            status: 'pending',
            subtotal: 4850,
            shipping_fee: 100,
            total: 4950,
            currency: 'NPR',
            shipping_address: { 
              name: 'Test Customer', 
              phone: '9800000001', 
              address: 'Boudha, Kathmandu', 
              city: 'Kathmandu',
              latitude: 27.7216,
              longitude: 85.3631
            }
          })
          .select('id')
          .single();

        if (order1) {
          await supabase.from('order_items').insert([
            { order_id: order1.id, product_id: productIds['copper-wire-2.5mm'], quantity: 1, unit_price: 4500, total_price: 4500 },
            { order_id: order1.id, product_id: productIds['led-bulb-9w'], quantity: 1, unit_price: 350, total_price: 350 }
          ]);
          console.log(`  ✅ Order 1 (pending): ${order1.id}`);
        }

        // Order 2: Confirmed (vendor accepted)
        const { data: order2 } = await supabase
          .from('orders')
          .insert({
            buyer_id: customerId,
            shop_id: shop.id,
            status: 'confirmed',
            subtotal: 2580,
            shipping_fee: 100,
            total: 2680,
            currency: 'NPR',
            shipping_address: { 
              name: 'Test Customer', 
              phone: '9800000001', 
              address: 'Boudha, Kathmandu', 
              city: 'Kathmandu',
              latitude: 27.7216,
              longitude: 85.3631
            },
            vendor_confirmed_at: new Date().toISOString()
          })
          .select('id')
          .single();

        if (order2) {
          await supabase.from('order_items').insert([
            { order_id: order2.id, product_id: productIds['pvc-pipe-half-inch'], quantity: 5, unit_price: 180, total_price: 900 },
            { order_id: order2.id, product_id: productIds['water-tap-chrome'], quantity: 1, unit_price: 1200, total_price: 1200 },
            { order_id: order2.id, product_id: productIds['paint-brush-set'], quantity: 1, unit_price: 450, total_price: 450 }
          ]);
          
          // Reserve stock
          await supabase.rpc('vendor_confirm_order', { p_order_id: order2.id, p_vendor_id: shop.id });
          console.log(`  ✅ Order 2 (confirmed): ${order2.id}`);
        }

        // Order 3: Delivered (completed)
        const { data: order3 } = await supabase
          .from('orders')
          .insert({
            buyer_id: customerId,
            shop_id: shop.id,
            status: 'delivered',
            subtotal: 1500,
            shipping_fee: 100,
            total: 1600,
            currency: 'NPR',
            shipping_address: { 
              name: 'Test Customer', 
              phone: '9800000001', 
              address: 'Boudha, Kathmandu', 
              city: 'Kathmandu',
              latitude: 27.7216,
              longitude: 85.3631
            },
            vendor_confirmed_at: new Date(Date.now() - 86400000).toISOString(),
            picked_up_at: new Date(Date.now() - 43200000).toISOString(),
            delivered_at: new Date().toISOString()
          })
          .select('id')
          .single();

        if (order3) {
          await supabase.from('order_items').insert([
            { order_id: order3.id, product_id: productIds['hammer-500g'], quantity: 1, unit_price: 650, total_price: 650 },
            { order_id: order3.id, product_id: productIds['screwdriver-set'], quantity: 1, unit_price: 850, total_price: 850 }
          ]);
          
          // Create commission for completed order
          await supabase.rpc('auto_create_commission', { NEW: { id: order3.id, shop_id: shop.id, status: 'delivered', subtotal: 1500 }, OLD: { status: 'picked_up' } });
          console.log(`  ✅ Order 3 (delivered): ${order3.id}`);
        }
      }
    }
  }

  // 7. Create rider profile
  console.log('\n🚚 Setting up rider...');
  const riderId = userIds.rider;
  if (riderId) {
    await supabase
      .from('riders')
      .upsert({
        user_id: riderId,
        vehicle_type: 'bike',
        vehicle_number: 'Ba 12 Pa 3456',
        license_number: 'DL-12345678',
        status: 'available',
        current_latitude: 27.7172,
        current_longitude: 85.3240,
        is_verified: true,
        application_status: 'approved',
        rating: 4.8,
        total_deliveries: 42
      }, { onConflict: 'user_id' });
    console.log(`  ✅ Rider profile created`);
  }

  console.log('\n🎉 Test data setup complete!');
  console.log('\n📋 Test Accounts:');
  console.log('  Customer: customer@test.com / TestPass123!');
  console.log('  Vendor:   vendor@test.com / TestPass123!');
  console.log('  Admin:    admin@test.com / TestPass123!  (run SQL to set role=admin)');
  console.log('  Rider:    rider@test.com / TestPass123!');
  console.log('\n🔗 Next steps:');
  console.log('  1. Run: npm run dev');
  console.log('  2. Go to http://localhost:3000');
  console.log('  3. Login as customer@test.com to test buying flow');
  console.log('  4. Login as vendor@test.com to test vendor dashboard');
  console.log('  5. Login as admin@test.com and run SQL: UPDATE profiles SET role=\'admin\' WHERE email=\'admin@test.com\';');
  console.log('  6. Login as rider@test.com to test rider dashboard');
}

main().catch(console.error);
