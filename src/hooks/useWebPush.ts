'use client';

import { useEffect, useState, useCallback } from 'react';
import {
  isWebPushSupported,
  subscribeToPush,
  unsubscribeFromPush,
  requestNotificationPermission,
  getNotificationPermission,
  showLocalNotification,
} from '@/lib/push/web-push';

interface UseWebPushReturn {
  isSupported: boolean;
  permission: NotificationPermission;
  isSubscribed: boolean;
  loading: boolean;
  error: string | null;
  subscribe: () => Promise<void>;
  unsubscribe: () => Promise<void>;
  requestPermission: () => Promise<NotificationPermission>;
  showTestNotification: () => void;
}

export function useWebPush(): UseWebPushReturn {
  const [isSupported, setIsSupported] = useState(false);
  const [permission, setPermission] = useState<NotificationPermission>('default');
  const [isSubscribed, setIsSubscribed] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Check support and permission on mount
  useEffect(() => {
    const supported = isWebPushSupported();
    setIsSupported(supported);
    
    if (supported) {
      setPermission(getNotificationPermission());
      
      // Check if already subscribed
      checkSubscription();
    }
  }, []);

  async function checkSubscription() {
    try {
      const registration = await navigator.serviceWorker.ready;
      const subscription = await registration.pushManager.getSubscription();
      setIsSubscribed(!!subscription);
    } catch (e) {
      console.warn('Could not check subscription:', e);
    }
  }

  const requestPermission = useCallback(async () => {
    if (!isSupported) return 'denied';
    
    setLoading(true);
    setError(null);
    
    try {
      const perm = await requestNotificationPermission();
      setPermission(perm);
      return perm;
    } catch (e) {
      const message = e instanceof Error ? e.message : 'Failed to request permission';
      setError(message);
      return 'denied';
    } finally {
      setLoading(false);
    }
  }, [isSupported]);

  const subscribe = useCallback(async () => {
    if (!isSupported) {
      setError('Web push not supported');
      return;
    }

    if (permission !== 'granted') {
      const perm = await requestPermission();
      if (perm !== 'granted') {
        setError('Permission denied');
        return;
      }
    }

    setLoading(true);
    setError(null);

    try {
      await subscribeToPush();
      setIsSubscribed(true);
    } catch (e) {
      const message = e instanceof Error ? e.message : 'Failed to subscribe';
      setError(message);
    } finally {
      setLoading(false);
    }
  }, [isSupported, permission, requestPermission]);

  const unsubscribe = useCallback(async () => {
    if (!isSupported) return;

    setLoading(true);
    setError(null);

    try {
      await unsubscribeFromPush();
      setIsSubscribed(false);
    } catch (e) {
      const message = e instanceof Error ? e.message : 'Failed to unsubscribe';
      setError(message);
    } finally {
      setLoading(false);
    }
  }, [isSupported]);

  const showTestNotification = useCallback(() => {
    if (permission === 'granted') {
      showLocalNotification('Test Notification', {
        body: 'Web push is working! 🎉',
        icon: '/icons/icon-192.png',
      });
    }
  }, [permission]);

  return {
    isSupported,
    permission,
    isSubscribed,
    loading,
    error,
    subscribe,
    unsubscribe,
    requestPermission,
    showTestNotification,
  };
}

export default useWebPush;
