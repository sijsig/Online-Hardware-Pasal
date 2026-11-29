'use client';

import { useEffect } from 'react';
import { useWebPush } from '@/hooks/useWebPush';

export function WebPushInitializer() {
  const { isSupported, isSubscribed, subscribe, permission } = useWebPush();

  useEffect(() => {
    // Register service worker
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.register('/sw.js')
        .then((registration) => {
          console.log('Service Worker registered:', registration.scope);
        })
        .catch((error) => {
          console.error('Service Worker registration failed:', error);
        });
    }

    // Auto-subscribe if permission already granted and not subscribed
    if (isSupported && permission === 'granted' && !isSubscribed) {
      // Small delay to let SW register first
      const timer = setTimeout(() => {
        subscribe().catch(console.error);
      }, 2000);
      return () => clearTimeout(timer);
    }
  }, [isSupported, isSubscribed, permission, subscribe]);

  // This component doesn't render anything visible
  return null;
}

export default WebPushInitializer;
