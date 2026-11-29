import { supabase } from '@/src/lib/supabase';

export interface SendPushParams {
  user_ids: string[];
  title: string;
  body: string;
  data?: Record<string, any>;
  sound?: string;
  badge?: number;
}

/**
 * Send push notification to one or more users via Supabase Edge Function
 */
export async function sendPushNotification(params: SendPushParams): Promise<{
  sent: number;
  failed: number;
  details?: any[];
}> {
  const { data: { session } } = await supabase.auth.getSession();
  
  if (!session?.access_token) {
    throw new Error('No active session');
  }

  const response = await fetch(`${process.env.EXPO_PUBLIC_SUPABASE_URL}/functions/v1/send-push-notification`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${session.access_token}`,
    },
    body: JSON.stringify(params),
  });

  if (!response.ok) {
    const error = await response.json().catch(() => ({ error: 'Failed to send push notification' }));
    throw new Error(error.error || 'Failed to send push notification');
  }

  return response.json();
}

/**
 * Send order status update notification
 */
export async function sendOrderStatusNotification(
  userId: string,
  orderId: string,
  status: string,
  shopName: string
) {
  const statusMessages: Record<string, { title: string; body: string }> = {
    confirmed: {
      title: 'Order Confirmed ✅',
      body: `${shopName} has confirmed your order. They'll start preparing it soon.`,
    },
    preparing: {
      title: 'Order Being Prepared 📦',
      body: `${shopName} is now preparing your order.`,
    },
    ready_for_pickup: {
      title: 'Ready for Pickup 🛵',
      body: `Your order from ${shopName} is ready. A rider will pick it up soon.`,
    },
    picked_up: {
      title: 'Order Picked Up 🚚',
      body: `Your order has been picked up and is on the way!`,
    },
    out_for_delivery: {
      title: 'Out for Delivery 🛵',
      body: `Your rider is on the way with your order from ${shopName}.`,
    },
    delivered: {
      title: 'Order Delivered 🎉',
      body: `Your order from ${shopName} has been delivered. Enjoy your hardware!`,
    },
    cancelled: {
      title: 'Order Cancelled ❌',
      body: `Your order from ${shopName} has been cancelled.`,
    },
    rejected: {
      title: 'Order Rejected ❌',
      body: `${shopName} couldn't accept your order. Please try another shop.`,
    },
  };

  const message = statusMessages[status] || {
    title: 'Order Update',
    body: `Your order status changed to: ${status.replace(/_/g, ' ')}`,
  };

  return sendPushNotification({
    user_ids: [userId],
    title: message.title,
    body: message.body,
    data: {
      type: 'order_status',
      order_id: orderId,
      status,
    },
    sound: 'default',
  });
}

/**
 * Send new order notification to vendor
 */
export async function sendNewOrderNotification(
  vendorOwnerId: string,
  orderId: string,
  orderTotal: number,
  itemCount: number
) {
  return sendPushNotification({
    user_ids: [vendorOwnerId],
    title: 'New Order Received 📦',
    body: `You have a new order for Rs. ${orderTotal.toLocaleString('en-NP')} (${itemCount} items)`,
    data: {
      type: 'new_order',
      order_id: orderId,
    },
    sound: 'default',
  });
}

/**
 * Send delivery assignment notification to rider
 */
export async function sendDeliveryAssignmentNotification(
  riderId: string,
  assignmentId: string,
  shopName: string,
  distanceKm: number
) {
  return sendPushNotification({
    user_ids: [riderId],
    title: 'New Delivery Offer 🛵',
    body: `Delivery from ${shopName} · ${distanceKm.toFixed(1)} km away`,
    data: {
      type: 'delivery_assignment',
      assignment_id: assignmentId,
    },
    sound: 'default',
    badge: 1,
  });
}

/**
 * Send low stock alert to vendor
 */
export async function sendLowStockAlert(
  vendorOwnerId: string,
  productName: string,
  currentStock: number
) {
  return sendPushNotification({
    user_ids: [vendorOwnerId],
    title: 'Low Stock Alert ⚠️',
    body: `${productName} is running low (${currentStock} units left)`,
    data: {
      type: 'low_stock',
      product_name: productName,
    },
    sound: 'default',
  });
}

/**
 * Send payment received notification
 */
export async function sendPaymentReceivedNotification(
  userId: string,
  orderId: string,
  amount: number
) {
  return sendPushNotification({
    user_ids: [userId],
    title: 'Payment Received 💰',
    body: `Rs. ${amount.toLocaleString('en-NP')} received for your order`,
    data: {
      type: 'payment_received',
      order_id: orderId,
    },
    sound: 'default',
  });
}

export default {
  sendPushNotification,
  sendOrderStatusNotification,
  sendNewOrderNotification,
  sendDeliveryAssignmentNotification,
  sendLowStockAlert,
  sendPaymentReceivedNotification,
};
