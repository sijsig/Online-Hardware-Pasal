/**
 * TypeScript types for Hardware Online Pasal marketplace RPCs
 * Matches the Supabase schema exactly
 */

// Re-export Supabase realtime types
export type { RealtimeChannel, RealtimePostgresChangesPayload } from '@supabase/supabase-js';

// ===== BASE TYPES =====
export type OrderStatus =
  | 'pending'
  | 'confirmed'
  | 'preparing'
  | 'ready_for_pickup'
  | 'picked_up'
  | 'out_for_delivery'
  | 'delivered'
  | 'cancelled'
  | 'rejected';

export type RiderStatus = 'offline' | 'available' | 'busy' | 'suspended';
export type RiderApplicationStatus = 'pending' | 'approved' | 'rejected';
export type ShopStatus = 'pending' | 'active' | 'suspended' | 'rejected';
export type DeliveryStatus = 'offered' | 'accepted' | 'declined' | 'picked_up' | 'delivered' | 'cancelled';
export type PaymentStatus = 'pending' | 'authorized' | 'paid' | 'failed' | 'refunded' | 'voided';
export type CommissionStatus = 'pending' | 'earned' | 'paid' | 'void';
export type IncentiveStatus = 'earned' | 'paid' | 'void';
export type VendorProductApproval = 'pending' | 'approved' | 'rejected';
export type VehicleType = 'bike' | 'scooter' | 'bicycle' | 'van';
export type UserRole = 'customer' | 'vendor_owner' | 'vendor_staff' | 'rider' | 'admin';

// ===== RPC INPUT/OUTPUT TYPES =====

// find_nearest_vendor
export interface FindNearestVendorInput {
  p_product_id: string;
  p_latitude: number;
  p_longitude: number;
  p_radius_km?: number;
}

export interface NearestVendor {
  vendor_id: string;
  vendor_name: string;
  distance_km: number;
  price: number;
  stock_quantity: number;
  estimated_delivery_minutes: number;
}

// find_nearest_rider
// calculate_commission
export interface CalculateCommissionOutput {
  commission_amount: number;
  vendor_payout: number;
  commission_rate: number;
}

// calculate_rider_incentive
export interface CalculateRiderIncentiveOutput {
  margin_amount: number;
  incentive_amount: number;
  incentive_rate: number;
}

// auto_assign_rider
export interface AutoAssignRiderInput {
  p_order_id: string;
}

export interface AutoAssignRiderOutput {
  assignment_id: string;
}

// vendor_confirm_order
export interface VendorConfirmOrderInput {
  p_order_id: string;
  p_next_status: OrderStatus;
  p_note?: string;
}

// vendor_ready_for_pickup
export interface VendorReadyForPickupInput {
  p_order_id: string;
  p_next_status: OrderStatus;
  p_note?: string;
}

// rider_pickup_order
export interface RiderPickupOrderInput {
  p_order_id: string;
  p_rider_id: string;
}

// rider_deliver_order
export interface RiderDeliverOrderInput {
  p_order_id: string;
  p_rider_id: string;
  p_cod_collected?: boolean;
  p_cod_amount?: number;
  p_collection_notes?: string;
  p_proof_image_url?: string;
}

// admin_verify_payment
export interface AdminVerifyPaymentInput {
  p_payment_id: string;
}

// admin_process_vendor_payout
export interface AdminProcessVendorPayoutInput {
  p_commission_id: string;
  p_reference: string;
}

// admin_process_rider_payout
export interface AdminProcessRiderPayoutInput {
  p_incentive_id: string;
  p_reference: string;
}

// admin_dashboard_metrics
export interface AdminDashboardMetrics {
  today_orders: number;
  today_order_value: number;
  today_commission: number;
  active_vendors: number;
  available_riders: number;
  pending_orders: number;
  active_deliveries: number;
  pending_shop_applications: number;
  pending_rider_applications: number;
}

// search_nearby_products
export interface SearchNearbyProductsInput {
  p_query: string;
  p_latitude: number;
  p_longitude: number;
  p_radius_meters?: number;
  p_limit?: number;
}

export interface NearbyProduct {
  product_id: string;
  vendor_product_id: string;
  vendor_id: string;
  product_name: string;
  vendor_name: string;
  price: number;
  available_stock: number;
  in_stock: boolean;
  distance_meters: number;
  estimated_delivery_minutes: number;
  category_slug: string | null;
}

// ===== TABLE ROW TYPES =====

export interface Rider {
  user_id: string;
  vehicle_type: VehicleType | null;
  status: RiderStatus;
  current_location: unknown;
  location_updated_at: string | null;
  application_status: RiderApplicationStatus;
  created_at: string;
  updated_at: string;
}

export interface DeliveryAssignment {
  id: string;
  order_id: string;
  rider_id: string | null;
  status: DeliveryStatus;
  offered_at: string;
  accepted_at: string | null;
  picked_up_at: string | null;
  delivered_at: string | null;
  distance_to_vendor_meters: number | null;
  updated_at: string;
}

export interface Payment {
  id: string;
  order_id: string;
  amount: number;
  currency: string;
  method: 'cash_on_delivery' | 'esewa' | 'khalti';
  status: PaymentStatus;
  cash_collected_by: string | null;
  cash_collected_at: string | null;
  provider_reference: string | null;
  provider_payload: Record<string, unknown> | null;
  idempotency_key: string | null;
  created_at: string;
  updated_at: string;
}

export interface Commission {
  id: string;
  order_id: string;
  vendor_id: string;
  subtotal_snapshot: number;
  rate_snapshot: number;
  commission_amount: number;
  vendor_payout: number;
  status: CommissionStatus;
  payout_reference: string | null;
  paid_at: string | null;
  created_at: string;
}

export interface RiderIncentive {
  id: string;
  rider_id: string;
  delivery_assignment_id: string;
  order_id: string;
  margin_amount: number;
  incentive_rate: number;
  incentive_amount: number;
  status: IncentiveStatus;
  paid_out_at: string | null;
  paid_out_by: string | null;
  payout_reference: string | null;
  created_at: string;
}

export interface VendorNotification {
  id: string;
  vendor_id: string;
  order_id: string | null;
  type: string;
  title: string;
  body: string;
  data: Record<string, unknown>;
  sent_at: string;
  read_at: string | null;
  push_token: string | null;
  push_sent: boolean;
  push_response: Record<string, unknown> | null;
}

export interface VendorProduct {
  id: string;
  vendor_id: string;
  product_id: string;
  vendor_sku: string | null;
  price: number;
  stock_quantity: number;
  reserved_quantity: number;
  cost_price: number | null;
  currency: string;
  is_active: boolean;
  approval_status: VendorProductApproval;
  created_at: string;
  updated_at: string;
}

export interface VendorProductSubmission {
  id: string;
  vendor_id: string;
  product_id: string | null;
  category_id: string | null;
  product_name: string;
  brand: string | null;
  model: string | null;
  unit: string;
  price: number;
  stock_quantity: number;
  vendor_sku: string | null;
  status: VendorProductApproval;
  admin_note: string | null;
  created_at: string;
  submitted_by: string;
  reviewed_at: string | null;
  reviewed_by: string | null;
}

export interface AuditLog {
  id: string;
  actor_id: string | null;
  actor_role: string | null;
  action: string;
  resource_type: string;
  resource_id: string | null;
  old_values: Record<string, unknown> | null;
  new_values: Record<string, unknown> | null;
  metadata: Record<string, unknown>;
  ip_address: string | null;
  user_agent: string | null;
  created_at: string;
}

// ===== COMPOSITE TYPES FOR UI =====

export interface OrderWithDetails {
  id: string;
  address_id: string | null;
  customer_id: string;
  vendor_id: string;
  status: OrderStatus;
  commission_rate_snapshot: number;
  subtotal: number;
  total: number;
  delivery_address_snapshot: Record<string, unknown>;
  notes: string | null;
  delivery_fee: number;
  discount: number;
  payment_method: 'cash_on_delivery' | 'esewa' | 'khalti';
  payment_status: PaymentStatus;
  created_at: string;
  updated_at: string;
  // Relations
  vendor?: { id: string; name: string; address_line: string; city: string };
  assignment?: DeliveryAssignment;
  payment?: Payment;
  commission?: Commission;
}

export interface RiderWithProfile extends Rider {
  profile?: {
    id: string;
    full_name: string | null;
    phone: string | null;
    city: string | null;
    district: string | null;
  };
}

export interface VendorWithProducts {
  id: string;
  name: string;
  location: unknown;
  commission_rate: number | null;
  products: VendorProduct[];
}
