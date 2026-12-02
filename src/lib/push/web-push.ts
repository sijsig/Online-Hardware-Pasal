import { createClient } from '@/lib/supabase/client';

const VAPID_PUBLIC_KEY = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY || '';

export interface WebPushSubscription {
  endpoint: string;
  keys: {
    p256dh: string;
    auth: string;
  };
}

export interface PushTokenData {
  subscription: WebPushSubscription;
  user_agent?: string;
}

/**
 * Check if web push is supported
 */
export function isWebPushSupported(): boolean {
  return (
    typeof window !== 'undefined' &&
    'serviceWorker' in navigator &&
    'PushManager' in window &&
    'Notification' in window
  );
}

/**
 * Get the service worker registration
 */
export async function getServiceWorkerRegistration(): Promise<ServiceWorkerRegistration | null> {
  if (!isWebPushSupported()) return null;
  
  try {
    const registration = await navigator.serviceWorker.ready;
    return registration;
  } catch (error) {
    console.error('Service worker not ready:', error);
    return null;
  }
}

/**
 * Convert base64 string to Uint8Array for VAPID key
 */
function urlBase64ToUint8Array(base64String: string): Uint8Array<ArrayBuffer> {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const rawData = window.atob(base64);
  const outputArray = new Uint8Array(new ArrayBuffer(rawData.length));
  for (let i = 0; i < rawData.length; ++i) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

/**
 * Subscribe to push notifications
 */
export async function subscribeToPush(): Promise<WebPushSubscription | null> {
  if (!isWebPushSupported()) {
    console.warn('Web push not supported in this browser');
    return null;
  }

  if (!VAPID_PUBLIC_KEY) {
    console.warn('VAPID public key not configured');
    return null;
  }

  try {
    const registration = await getServiceWorkerRegistration();
    if (!registration) return null;

    // Check existing subscription
    let subscription = await registration.pushManager.getSubscription();
    
    if (!subscription) {
      // Create new subscription
      subscription = await registration.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(VAPID_PUBLIC_KEY),
      });
    }

    const subscriptionData: WebPushSubscription = {
      endpoint: subscription.endpoint,
      keys: {
        p256dh: btoa(String.fromCharCode(...new Uint8Array(subscription.getKey('p256dh')!))),
        auth: btoa(String.fromCharCode(...new Uint8Array(subscription.getKey('auth')!))),
      },
    };

    // Save to Supabase
    await savePushSubscription(subscriptionData);

    return subscriptionData;
  } catch (error) {
    console.error('Failed to subscribe to push:', error);
    if (error instanceof DOMException && error.name === 'NotAllowedError') {
      // User denied permission
      throw new Error('Push notification permission denied');
    }
    throw error;
  }
}

/**
 * Unsubscribe from push notifications
 */
export async function unsubscribeFromPush(): Promise<void> {
  if (!isWebPushSupported()) return;

  try {
    const registration = await getServiceWorkerRegistration();
    if (!registration) return;

    const subscription = await registration.pushManager.getSubscription();
    if (subscription) {
      await subscription.unsubscribe();
      await removePushSubscription(subscription.endpoint);
    }
  } catch (error) {
    console.error('Failed to unsubscribe from push:', error);
  }
}

/**
 * Save push subscription to Supabase
 */
async function savePushSubscription(subscription: WebPushSubscription): Promise<void> {
  try {
    const supabase = createClient();
    const { data: { session } } = await supabase.auth.getSession();
    if (!session?.user.id) return;

    const { error } = await supabase
      .from('web_push_subscriptions')
      .upsert({
        user_id: session.user.id,
        endpoint: subscription.endpoint,
        p256dh_key: subscription.keys.p256dh,
        auth_key: subscription.keys.auth,
        user_agent: navigator.userAgent,
        updated_at: new Date().toISOString(),
      }, {
        onConflict: 'user_id,endpoint',
      });

    if (error) {
      console.error('Error saving push subscription:', error);
    }
  } catch (e) {
    console.error('Error in savePushSubscription:', e);
  }
}

/**
 * Remove push subscription from Supabase
 */
async function removePushSubscription(endpoint: string): Promise<void> {
  try {
    const supabase = createClient();
    const { data: { session } } = await supabase.auth.getSession();
    if (!session?.user.id) return;

    const { error } = await supabase
      .from('web_push_subscriptions')
      .delete()
      .eq('user_id', session.user.id)
      .eq('endpoint', endpoint);

    if (error) {
      console.error('Error removing push subscription:', error);
    }
  } catch (e) {
    console.error('Error in removePushSubscription:', e);
  }
}

/**
 * Request notification permission
 */
export async function requestNotificationPermission(): Promise<NotificationPermission> {
  if (!isWebPushSupported()) return 'denied';
  
  const permission = await Notification.requestPermission();
  return permission;
}

/**
 * Get current notification permission status
 */
export function getNotificationPermission(): NotificationPermission {
  if (!isWebPushSupported()) return 'denied';
  return Notification.permission;
}

/**
 * Show a local notification (for testing)
 */
export function showLocalNotification(title: string, options?: NotificationOptions): void {
  if (!isWebPushSupported()) return;
  
  if (Notification.permission === 'granted') {
    new Notification(title, options);
  }
}

export default {
  isWebPushSupported,
  subscribeToPush,
  unsubscribeFromPush,
  requestNotificationPermission,
  getNotificationPermission,
  showLocalNotification,
};
