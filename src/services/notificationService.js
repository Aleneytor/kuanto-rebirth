import { Platform } from 'react-native';
import * as Notifications from 'expo-notifications';

// Mismo canal que la app Android original (NotificationHelper.kt).
export const CHANNEL_ID = 'kuanto_rates';

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

export async function ensureNotificationChannel() {
  if (Platform.OS !== 'android') return;
  await Notifications.setNotificationChannelAsync(CHANNEL_ID, {
    name: 'Tasas Kuanto',
    description: 'Notificaciones de cambios en las tasas del dólar',
    // eslint-disable-next-line import/namespace -- se re-exporta vía `export *` desde un .d.ts
    importance: Notifications.AndroidImportance.HIGH,
  });
}

export async function requestNotificationPermissions() {
  await ensureNotificationChannel();
  const { status: existing } = await Notifications.getPermissionsAsync();
  let status = existing;
  if (existing !== 'granted') {
    const res = await Notifications.requestPermissionsAsync({
      ios: { allowAlert: true, allowSound: true, allowBadge: false },
    });
    status = res.status;
  }
  return status === 'granted';
}

/** Muestra una notificación local inmediata. */
export async function showNotification(title, body, identifier) {
  await ensureNotificationChannel();
  await Notifications.scheduleNotificationAsync({
    identifier, // mismo id = reemplaza la anterior (como NOTIFICATION_ID_DAILY / _BCV)
    content: { title, body, ...(Platform.OS === 'android' ? { channelId: CHANNEL_ID } : {}) },
    trigger: null,
  });
}

// En la web estas alertas fijas estaban desactivadas en favor de las
// alertas "inteligentes" en segundo plano (ver backgroundTask.js).
export async function scheduleDailyRateAlerts() {
  console.log('Static alerts disabled in favor of Smart Background alerts');
}

export async function cancelAllNotifications() {
  await Notifications.cancelAllScheduledNotificationsAsync();
}
