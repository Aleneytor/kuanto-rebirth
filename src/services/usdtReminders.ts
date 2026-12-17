import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Notifications from 'expo-notifications';
import { usdtReminderPlan } from '../utils/usdtReminderPlan';

const PLAN_KEY = '@kuanto/usdt_reminder_minutes';
const PREFIX = 'kuanto-usdt-';
const messages = [
  'Revisa el promedio USDT de hoy.',
  'Dale un vistazo rápido a la tasa de hoy.',
  'Kuanto tiene lista la referencia del día.',
  'Consulta el promedio antes de calcular.',
  'Ten la tasa a mano antes de cobrar.',
  'Mira el USDT de hoy en segundos.',
  'Actualiza tus cuentas con la tasa del día.',
  'Revisa el promedio antes de mover bolívares.',
  'Consulta la referencia más reciente.',
  'Abre Kuanto y confirma el promedio actual.',
  'Consulta BCV y USDT en un solo lugar.',
  'Revisa la referencia antes de vender.',
  'Calcula con la tasa más reciente.',
  'Dale una mirada al mercado de hoy.',
  'Tu referencia diaria está lista.',
  'Revisa el paralelo antes de hacer cuentas.',
  'Ten claro el cambio antes de decidir.',
  'Consulta la tasa antes de compartir montos.',
  'Abre Kuanto y revisa el promedio.',
  'La referencia del día ya está disponible.',
  'Mira cómo va el USDT hoy.',
  'Actualiza tus cálculos con Kuanto.',
  'Revisa la brecha entre BCV y USDT.',
  'Confirma la tasa antes de pagar o cobrar.',
  'Un vistazo rápido puede ahorrarte cuentas.',
  'Consulta la tasa del día.',
  'El promedio USDT está listo para revisar.',
  'Ten tu calculadora de tasa al día.',
  'Revisa si el mercado se movió.',
  'Kuanto tiene la referencia actualizada.',
];

async function sync(enabled: boolean, channelId?: string) {
  const pending = await Notifications.getAllScheduledNotificationsAsync();
  const ours = pending.filter(({ identifier }) =>
    identifier.startsWith(PREFIX) || identifier === 'kuanto-daily' || identifier === 'kuanto-bcv'
  );
  const existing = new Set(ours.map(({ identifier }) => identifier));
  const desired = new Map<string, Date>();
  const oldSlots = ours.some(({ identifier }) => /^kuanto-usdt-(am|pm)\b/.test(identifier));
  if (enabled || oldSlots) {
    const raw = await AsyncStorage.getItem(PLAN_KEY);
    const now = new Date();
    const lastDay = await AsyncStorage.getItem('last_daily_notify_day');
    const vetToday = new Date(now.getTime() - 4 * 3600000).toISOString().slice(0, 10);
    // Al migrar después de las 9, evitar un segundo aviso el mismo día.
    const skipToday = (oldSlots && now.getHours() >= 9) || lastDay === vetToday;
    let previous = {};
    try {
      if (raw) previous = JSON.parse(raw) ?? {};
    } catch {
      // Reconstruir el calendario si la copia local se dañó.
    }
    const plan = usdtReminderPlan(now, previous, skipToday);
    await AsyncStorage.setItem(PLAN_KEY, JSON.stringify(plan.minutes));
    if (enabled) {
      for (const date of plan.dates) desired.set(PREFIX + date.getTime(), date);
    }
  }

  for (const id of existing) {
    if (!desired.has(id)) await Notifications.cancelScheduledNotificationAsync(id);
  }
  for (const [identifier, date] of desired) {
    if (existing.has(identifier) || date.getTime() <= Date.now()) continue;
    await Notifications.scheduleNotificationAsync({
      identifier,
      content: {
        title: 'Promedio USDT',
        body: messages[Math.floor(date.getTime() / 86400000) % messages.length],
        data: { type: 'usdt' },
        sound: 'default',
      },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date, channelId },
    });
  }
}

// Un cambio de preferencias durante el arranque se aplica al terminar la sincronización.
let queue = Promise.resolve();
export function syncUsdtReminders(enabled: boolean, channelId?: string) {
  const task = queue.then(() => sync(enabled, channelId));
  queue = task.catch(() => {});
  return task;
}
