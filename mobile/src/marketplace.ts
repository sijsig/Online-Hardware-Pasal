import * as Location from 'expo-location';
import { supabase } from '@/src/lib/supabase';

export type NearbyProduct = {
  product_id: string; vendor_product_id: string; vendor_id: string; product_name: string;
  vendor_name: string; price: number; available_stock: number; in_stock: boolean;
  distance_meters: number; estimated_delivery_minutes: number; category_slug: string | null;
  rank?: number;
};
export type Category = { id: string; name: string; slug: string; parent_id: string | null };
export type Coordinates = { latitude: number; longitude: number };

// Push notification types
export type PushToken = {
  id: string;
  user_id: string;
  token: string;
  device_type: 'ios' | 'android' | 'web';
  app_version: string;
  device_id: string | null;
  created_at: string;
  updated_at: string;
};

export type NotificationQueueItem = {
  id: string;
  user_id: string;
  type: string;
  title: string;
  body: string;
  data: Record<string, any>;
  sound: string;
  badge: number | null;
  status: 'pending' | 'sent' | 'failed';
  attempts: number;
  last_error: string | null;
  created_at: string;
  sent_at: string | null;
};

export type SearchFilters = {
  category_id?: string;
  min_price?: number;
  max_price?: number;
  in_stock_only?: boolean;
  radius_meters?: number;
  limit?: number;
  offset?: number;
};

export async function requestLocation(): Promise<Coordinates> {
  const permission = await Location.requestForegroundPermissionsAsync();
  if (permission.status !== 'granted') throw new Error('Location permission is required to find nearby hardware shops. You can enable it in your phone settings.');
  const location = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
  return { latitude: location.coords.latitude, longitude: location.coords.longitude };
}

export async function getCategories() {
  const { data, error } = await supabase.from('categories').select('id,name,slug,parent_id').eq('is_active', true).order('sort_order').limit(60);
  if (error) throw error;
  return (data ?? []) as Category[];
}

/**
 * Search products using full-text search with optional location, category, and price filters
 */
export async function searchProducts(
  query: string,
  point?: Coordinates | null,
  filters?: SearchFilters
): Promise<NearbyProduct[]> {
  const { data, error } = await supabase.rpc('search_products_fulltext', {
    p_query: query.trim() || null,
    p_latitude: point?.latitude ?? null,
    p_longitude: point?.longitude ?? null,
    p_radius_meters: filters?.radius_meters ?? 10000,
    p_category_id: filters?.category_id ?? null,
    p_min_price: filters?.min_price ?? null,
    p_max_price: filters?.max_price ?? null,
    p_in_stock_only: filters?.in_stock_only ?? true,
    p_limit: filters?.limit ?? 40,
    p_offset: filters?.offset ?? 0,
  });
  if (error) throw error;
  return (data ?? []) as NearbyProduct[];
}

/**
 * Get search suggestions for autocomplete
 */
export async function getSearchSuggestions(query: string, limit: number = 10) {
  const { data, error } = await supabase.rpc('search_product_suggestions', {
    p_query: query.trim(),
    p_limit: limit,
  });
  if (error) throw error;
  return data ?? [];
}

// Legacy function for backward compatibility
export async function searchNearbyProducts(query: string, point: Coordinates) {
  return searchProducts(query, point);
}

export function money(value: number | string) {
  return `Rs. ${Number(value).toLocaleString('en-IN', { maximumFractionDigits: 2 })}`;
}

export function formatDistance(meters: number) {
  return meters < 1000 ? `${Math.round(meters)} m` : `${(meters / 1000).toFixed(1)} km`;
}

export function getFriendlyError(error: unknown) {
  const message = error instanceof Error ? error.message : 'Something went wrong. Please try again.';
  if (message.includes('fetch')) return 'Could not connect to the marketplace. Check your internet connection and Supabase settings.';
  return message;
}
