"use client";

import { useEffect, useState } from 'react';
import { createClient } from '@/lib/supabase/client';

interface RealtimeMetrics {
  today_orders: number;
  today_order_value: number;
  today_commission: number;
  active_vendors: number;
  available_riders: number;
  pending_orders: number;
  active_deliveries: number;
  pending_shop_applications: number;
  pending_rider_applications: number;
  orders_trend: Array<{ date: string; orders: number; revenue: number }>;
  revenue: Array<{ date: string; revenue: number }>;
  order_status: Array<{ status: string; count: number; color: string }>;
  top_shops: Array<{ name: string; orders: number; revenue: number }>;
  weekly_comparison: Array<{ week: string; thisWeek: number; lastWeek: number }>;
}

const defaultMetrics: RealtimeMetrics = {
  today_orders: 0, today_order_value: 0, today_commission: 0,
  active_vendors: 0, available_riders: 0, pending_orders: 0,
  active_deliveries: 0, pending_shop_applications: 0, pending_rider_applications: 0,
  orders_trend: [], revenue: [], order_status: [], top_shops: [], weekly_comparison: [],
};

export function useRealtimeMetrics() {
  const [metrics, setMetrics] = useState<RealtimeMetrics>(defaultMetrics);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Initial fetch
  useEffect(() => {
    fetchMetrics();
  }, []);

  // Real-time subscriptions
  useEffect(() => {
    const supabase = createClient();
    const channel = supabase.channel('admin-metrics-realtime');

    // Subscribe to orders changes
    channel
      .on('postgres_changes', { event: '*', schema: 'public', table: 'orders' }, () => {
        fetchMetrics();
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'vendors' }, () => {
        fetchMetrics();
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'riders' }, () => {
        fetchMetrics();
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'delivery_assignments' }, () => {
        fetchMetrics();
      })
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, []);

  async function fetchMetrics() {
    try {
      setLoading(true);
      const supabase = createClient();
      
      // Check if user is admin
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        setError('Not authenticated');
        return;
      }

      // Fetch all metrics in parallel
      const [
        ordersResult,
        vendorsResult,
        ridersResult,
        assignmentsResult,
        shopAppsResult,
        riderAppsResult,
        chartsResult,
      ] = await Promise.all([
        // Today's orders
        supabase.rpc('get_dashboard_metrics'),
        // Active vendors
        supabase.from('vendors').select('id', { count: 'exact', head: true }).eq('status', 'active'),
        // Available riders
        supabase.from('riders').select('id', { count: 'exact', head: true }).eq('status', 'available'),
        // Active deliveries
        supabase.from('delivery_assignments').select('id', { count: 'exact', head: true }).in('status', ['accepted', 'picked_up']),
        // Pending shop applications
        supabase.from('vendors').select('id', { count: 'exact', head: true }).eq('status', 'pending'),
        // Pending rider applications
        supabase.from('riders').select('id', { count: 'exact', head: true }).eq('application_status', 'pending'),
        // Charts data
        supabase.rpc('get_dashboard_charts'),
      ]);

      if (ordersResult.error) throw ordersResult.error;
      if (chartsResult.error) throw chartsResult.error;

      const ordersData = ordersResult.data?.[0] || {};
      const chartsData = chartsResult.data?.[0] || {};

      setMetrics({
        today_orders: ordersData.today_orders || 0,
        today_order_value: ordersData.today_order_value || 0,
        today_commission: ordersData.today_commission || 0,
        active_vendors: vendorsResult.count || 0,
        available_riders: ridersResult.count || 0,
        pending_orders: ordersData.pending_orders || 0,
        active_deliveries: assignmentsResult.count || 0,
        pending_shop_applications: shopAppsResult.count || 0,
        pending_rider_applications: riderAppsResult.count || 0,
        orders_trend: chartsData.orders_trend || [],
        revenue: chartsData.revenue || [],
        order_status: chartsData.order_status || [],
        top_shops: chartsData.top_shops || [],
        weekly_comparison: chartsData.weekly_comparison || [],
      });
      
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to fetch metrics');
    } finally {
      setLoading(false);
    }
  }

  return { metrics, loading, error, refetch: fetchMetrics };
}
