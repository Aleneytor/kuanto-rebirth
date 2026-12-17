import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';
import { isRunningInExpoGo } from 'expo';
import Constants from 'expo-constants';
import * as Notifications from 'expo-notifications';
import { STORAGE_KEYS } from '../constants/rates';
import { updateBcvSubscription } from '../lib/supabase';
import { syncUsdtReminders } from './usdtReminders';

const keys = { bcv: '@notif_bcv', usdt: '@notif_usdt' };
const TOKEN = '@notif_push_token';
const OLD_PROMPT = '@kuanto/notif_prompt_v1';
const USDT_CHANNEL = 'usdt-reminders';
export const supportsLocal = Platform.OS !== 'web';
const supportsPush = supportsLocal && !isRunningInExpoGo();
const customChannels = supportsPush && Platform.OS === 'android' && Platform.Version >= 26;

if (supportsLocal) {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: true,
      shouldSetBadge: false,
    }),
  });
}

export function watchBcvNotifications(refresh) {
  if (!supportsPush) return;
  const handle = (notification) => {
    if (notification.request.content.data?.type === 'bcv') refresh();
  };
  const received = Notifications.addNotificationReceivedListener(handle);
  const opened = Notifications.addNotificationResponseReceivedListener(({ notification }) => handle(notification));
  return () => {
    received.remove();
    opened.remove();
  };
}

async function permission(ask) {
  // Android 13 necesita un canal antes de solicitar permisos. Expo Go usa el predeterminado.
  if (customChannels) {
    await Notifications.setNotificationChannelAsync('bcv-alerts', {
      name: 'Nueva tasa BCV',
      // eslint-disable-next-line import/namespace
      importance: Notifications.AndroidImportance.HIGH,
    });
    await Notifications.setNotificationChannelAsync(USDT_CHANNEL, {
      name: 'Recordatorios USDT',
      // eslint-disable-next-line import/namespace
      importance: Notifications.AndroidImportance.DEFAULT,
    });
  }
  let current = await Notifications.getPermissionsAsync();
  if (ask && !current.granted && current.canAskAgain) {
    current = await Notifications.requestPermissionsAsync({
      ios: { allowAlert: true, allowSound: true, allowBadge: false },
    });
  }
  return current.granted;
}

async function getToken() {
  const projectId = Constants.expoConfig?.extra?.eas?.projectId ?? Constants.easConfig?.projectId;
  if (!projectId) throw new Error('Falta la configuración de EAS');
  let timer;
  try {
    const result = await Promise.race([
      Notifications.getExpoPushTokenAsync({ projectId }),
      new Promise((_, reject) => {
        timer = setTimeout(() => reject(new Error('Expo no respondió')), 12000);
      }),
    ]);
    if (!result.data) throw new Error('No se obtuvo el registro de Expo');
    return result.data;
  } finally {
    clearTimeout(timer);
  }
}

// Renovar una vez por arranque. Una baja o un error invalidan la confirmación.
let confirmedToken;
async function syncBcv(enabled) {
  if (!supportsPush) return;
  const previous = await AsyncStorage.getItem(TOKEN);
  if (enabled && previous && previous === confirmedToken) return;
  confirmedToken = undefined;
  const token = enabled ? await getToken() : null;
  if (previous && previous !== token) {
    await updateBcvSubscription(previous, Platform.OS, false);
    await AsyncStorage.removeItem(TOKEN);
  }
  if (token) {
    // Guardarlo antes del alta permite darlo de baja incluso si se pierde la respuesta.
    if (token !== previous) await AsyncStorage.setItem(TOKEN, token);
    await updateBcvSubscription(token, Platform.OS, true);
    confirmedToken = token;
  }
}

// Las preferencias de la versión publicada tienen prioridad sobre el interruptor único.
export async function syncNotifications(change, needsIntro = false) {
  if (!supportsLocal) return {};
  const { notifications, firstRunDone } = STORAGE_KEYS;
  const saved = Object.fromEntries(await AsyncStorage.multiGet([
    keys.bcv, keys.usdt, notifications, firstRunDone, OLD_PROMPT,
  ]));
  const separate = saved[keys.bcv] != null || saved[keys.usdt] != null;
  const first = !separate && saved[notifications] == null && !saved[firstRunDone] && !saved[OLD_PROMPT];
  if (first && needsIntro) return { busy: true };
  const granted = await permission(first || change?.enabled);
  const defaultOn = first ? granted : !separate && saved[notifications] === 'true';
  const desired = {
    usdt: separate ? saved[keys.usdt] === 'true' : defaultOn,
    bcv: supportsPush && (separate ? saved[keys.bcv] === 'true' : defaultOn),
  };
  const denied = change?.enabled && !granted;
  // Conservar la selección previa hasta que se use el interruptor único.
  if (change && !denied) {
    desired.usdt = change.enabled;
    desired.bcv = supportsPush && change.enabled;
  }
  // Persistir la intención antes de usar la red para poder reintentar también las bajas.
  if (!separate || change) {
    await AsyncStorage.multiSet([
      [keys.usdt, String(desired.usdt)], [keys.bcv, String(desired.bcv)],
      [notifications, String(desired.usdt || desired.bcv)], [firstRunDone, 'true'],
    ]);
  }

  const usdt = desired.usdt && granted;
  const bcv = desired.bcv && granted;
  const [local, remote] = await Promise.allSettled([
    syncUsdtReminders(usdt, customChannels ? USDT_CHANNEL : undefined),
    syncBcv(bcv),
  ]);
  return {
    enabled: usdt || bcv,
    denied,
    pending: local.status === 'rejected' || remote.status === 'rejected',
  };
}
