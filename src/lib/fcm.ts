import { notificationService } from '@/services';

const PUSH_STORAGE_KEY = 'agriflow_web_push_registered';

export interface WebPushState {
  supported: boolean;
  permission: NotificationPermission | 'unsupported';
  vapidConfigured: boolean;
  registeredToken: string | null;
}

export function getWebPushState(): WebPushState {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return {
      supported: false,
      permission: 'unsupported',
      vapidConfigured: Boolean(process.env.NEXT_PUBLIC_FCM_VAPID_KEY),
      registeredToken: null,
    };
  }
  const hasSw = 'serviceWorker' in navigator && 'PushManager' in window;
  return {
    supported: hasSw,
    permission: window.Notification.permission,
    vapidConfigured: Boolean(process.env.NEXT_PUBLIC_FCM_VAPID_KEY),
    registeredToken: localStorage.getItem(PUSH_STORAGE_KEY),
  };
}

function urlBase64ToUint8Array(base64String: string): Uint8Array {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const rawData = window.atob(base64);
  const outputArray = new Uint8Array(rawData.length);
  for (let i = 0; i < rawData.length; ++i) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

/**
 * Registers the service worker (`/firebase-messaging-sw.js`), requests browser permission,
 * subscribes via PushManager using NEXT_PUBLIC_FCM_VAPID_KEY, and posts the web push endpoint/token
 * to `/farmer/notifications/fcm-token`.
 */
export async function enableBrowserPushNotifications(): Promise<{
  ok: boolean;
  message: string;
}> {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return { ok: false, message: 'Browser notifications are not supported in this environment.' };
  }

  const permission = await window.Notification.requestPermission();
  if (permission !== 'granted') {
    return { ok: false, message: 'Notification permission was denied by the browser.' };
  }

  const vapidKey = process.env.NEXT_PUBLIC_FCM_VAPID_KEY;
  if (!vapidKey) {
    return {
      ok: true,
      message:
        'Browser notification permission granted. Configure NEXT_PUBLIC_FCM_VAPID_KEY for background FCM web push.',
    };
  }

  if (!('serviceWorker' in navigator) || !('PushManager' in window)) {
    return { ok: false, message: 'Service Worker Push API is unavailable in this browser.' };
  }

  const reg = await navigator.serviceWorker.register('/firebase-messaging-sw.js');
  const existing = await reg.pushManager.getSubscription();
  const sub =
    existing ||
    (await reg.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: urlBase64ToUint8Array(vapidKey) as unknown as BufferSource,
    }));

  const serializedToken = JSON.stringify(sub.toJSON());
  await notificationService.registerFcmToken(serializedToken, 'web');
  localStorage.setItem(PUSH_STORAGE_KEY, serializedToken);

  return { ok: true, message: 'Web push notifications registered with AgriFlow.' };
}
