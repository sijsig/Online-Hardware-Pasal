import * as Notifications from 'expo-notifications';
import * as Device from 'expo-device';
import Constants from 'expo-constants';
import { Platform } from 'react-native';
import { supabase } from '@/src/lib/supabase';

// Configure notification behavior
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldPlaySound: true,
    shouldSetBadge: true,
    shouldShowBanner: true,
    shouldShowList: true,
  }),
});

export interface PushTokenData {
  token: string;
  device_type: 'ios' | 'android' | 'web';
  app_version: string;
  device_id?: string;
}

export interface NotificationPayload {
  title: string;
  body: string;
  data?: Record<string, any>;
  sound?: string;
  badge?: number;
}

/**
 * Register for push notifications and return the Expo push token
 */
export async function registerForPushNotificationsAsync(): Promise<string | null> {
  let token: string | null = null;

  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync('default', {
      name: 'default',
      importance: Notifications.AndroidImportance.MAX,
      vibrationPattern: [0, 250, 250, 250],
      lightColor: '#f97316',
      sound: 'default',
    });
  }

  if (Device.isDevice) {
    const { status: existingStatus } = await Notifications.getPermissionsAsync();
    let finalStatus = existingStatus;
    
    if (existingStatus !== 'granted') {
      const { status } = await Notifications.requestPermissionsAsync();
      finalStatus = status;
    }
    
    if (finalStatus !== 'granted') {
      console.warn('Failed to get push token for push notification!');
      return null;
    }
    
    try {
      const projectId = Constants.expoConfig?.extra?.eas?.projectId ?? Constants.expoConfig?.extra?.projectId;
      const expoPushToken = await Notifications.getExpoPushTokenAsync({
        projectId,
      });
      token = expoPushToken.data;
      console.log('Expo push token:', token);
    } catch (e) {
      console.error('Error getting push token:', e);
    }
  } else {
    console.warn('Must use physical device for Push Notifications');
  }

  return token;
}

/**
 * Save the push token to Supabase for the current user
 */
export async function savePushToken(token: string): Promise<void> {
  try {
    const { data: { session } } = await supabase.auth.getSession();
    if (!session?.user.id) return;

    const deviceId = await getDeviceId();
    const appVersion = Constants.expoConfig?.version ?? '1.0.0';
    
    const tokenData: PushTokenData = {
      token,
      device_type: Platform.OS as 'ios' | 'android' | 'web',
      app_version: appVersion,
      device_id: deviceId,
    };

    // Upsert the push token
    const { error } = await supabase
      .from('push_tokens')
      .upsert({
        user_id: session.user.id,
        token: tokenData.token,
        device_type: tokenData.device_type,
        app_version: tokenData.app_version,
        device_id: tokenData.device_id,
        updated_at: new Date().toISOString(),
      }, {
        onConflict: 'user_id,token',
      });

    if (error) {
      console.error('Error saving push token:', error);
    } else {
      console.log('Push token saved successfully');
    }
  } catch (e) {
    console.error('Error in savePushToken:', e);
  }
}

/**
 * Remove push token from Supabase (on sign out)
 */
export async function removePushToken(token: string): Promise<void> {
  try {
    const { data: { session } } = await supabase.auth.getSession();
    if (!session?.user.id) return;

    const { error } = await supabase
      .from('push_tokens')
      .delete()
      .eq('user_id', session.user.id)
      .eq('token', token);

    if (error) {
      console.error('Error removing push token:', error);
    }
  } catch (e) {
    console.error('Error in removePushToken:', e);
  }
}

/**
 * Get device ID for deduplication
 */
async function getDeviceId(): Promise<string | undefined> {
  try {
    if (Platform.OS === 'android' || Platform.OS === 'ios') {
      const deviceId = Constants.expoConfig?.extra?.deviceId;
      if (deviceId) return deviceId;
      
      // Fallback: use a hash of installation ID
      const installationId = Constants.installationId;
      if (installationId) return installationId;
    }
  } catch (e) {
    console.warn('Could not get device ID:', e);
  }
  return undefined;
}

/**
 * Send a local notification (for testing or immediate feedback)
 */
export async function sendLocalNotification(payload: NotificationPayload): Promise<void> {
  await Notifications.scheduleNotificationAsync({
    content: {
      title: payload.title,
      body: payload.body,
      data: payload.data,
      sound: payload.sound ?? 'default',
      badge: payload.badge,
    },
    trigger: null, // Show immediately
  });
}

/**
 * Add notification listener for when app is in foreground
 */
export function addNotificationListener(
  listener: (notification: Notifications.Notification) => void
): Notifications.EventSubscription {
  return Notifications.addNotificationReceivedListener(listener);
}

/**
 * Add notification response listener (when user taps notification)
 */
export function addNotificationResponseListener(
  listener: (response: Notifications.NotificationResponse) => void
): Notifications.EventSubscription {
  return Notifications.addNotificationResponseReceivedListener(listener);
}

/**
 * Set badge count
 */
export async function setBadgeCount(count: number): Promise<void> {
  await Notifications.setBadgeCountAsync(count);
}

/**
 * Get badge count
 */
export async function getBadgeCount(): Promise<number> {
  return await Notifications.getBadgeCountAsync();
}

/**
 * Initialize push notifications (call on app startup)
 */
export async function initializePushNotifications(
  onNotification?: (notification: Notifications.Notification) => void,
  onNotificationResponse?: (response: Notifications.NotificationResponse) => void
): Promise<string | null> {
  // Request permissions and get token
  const token = await registerForPushNotificationsAsync();
  
  if (token) {
    // Save token to backend
    await savePushToken(token);
  }

  // Set up listeners
  if (onNotification) {
    addNotificationListener(onNotification);
  }
  
  if (onNotificationResponse) {
    addNotificationResponseListener(onNotificationResponse);
  }

  return token;
}

export default {
  registerForPushNotificationsAsync,
  savePushToken,
  removePushToken,
  sendLocalNotification,
  addNotificationListener,
  addNotificationResponseListener,
  setBadgeCount,
  getBadgeCount,
  initializePushNotifications,
};
