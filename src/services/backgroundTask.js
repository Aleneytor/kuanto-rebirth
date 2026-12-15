/**
 * Tarea en segundo plano para notificaciones de tasas.
 *
 * Portada de RateUpdateWorker.kt (app Android original, WorkManager cada 30 min):
 *  1. A la 1:00 PM (hora de Venezuela), una vez al día:
 *     "Promedio USDT hoy" → "El promedio actual es de Bs. X".
 *  2. Lunes a viernes entre 5:00 PM y 7:59 PM: si apareció una tasa BCV
 *     con fecha nueva (normalmente la del día hábil siguiente):
 *     "Nueva Tasa BCV Detectada" → "El dólar oficial se ubicó en Bs. X (Fecha: AAAA-MM-DD)".
 *
 * Diferencia: la app vieja leía las tablas bcv_rates_history / p2p_rate_history
 * de otro proyecto de Supabase; aquí se usa `daily_rates`, que es la misma
 * fuente que muestra la app (así la notificación coincide con lo que ve el usuario).
 *
 * IMPORTANTE: este archivo se importa en index.js para que defineTask quede
 * registrado en el scope global.
 */
import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as BackgroundTask from 'expo-background-task';
import * as TaskManager from 'expo-task-manager';
import { query } from '../lib/supabase';
import { STORAGE_KEYS } from '../constants/rates';
import { formatCurrency } from '../utils/formatCurrency';
import { VET_OFFSET_MS } from '../utils/dates';
import { showNotification } from './notificationService';

export const RATE_CHECK_TASK = 'kuanto-rate-check';
const INTERVAL_MINUTES = 30;

async function fetchLatestUsdt() {
  const { data } = await query('daily_rates', {
    select: 'rate_date, p2p_average, p2p_daily_average',
    filters: [['p2p_average', 'gt', '0']],
    order: 'rate_date.desc',
    limit: 1,
  });
  return data && data[0] ? parseFloat(data[0].p2p_average) : null;
}

async function fetchLatestBcv() {
  const { data } = await query('daily_rates', {
    select: 'rate_date, bcv_usd',
    filters: [['bcv_usd', 'not.is', 'null']],
    order: 'rate_date.desc',
    limit: 1,
  });
  return data && data[0] ? { usd: parseFloat(data[0].bcv_usd), date: data[0].rate_date } : null;
}

export async function runRateCheck() {
  // Hora de Venezuela (UTC-4): usamos getUTC* sobre el timestamp desplazado.
  const vet = new Date(Date.now() - VET_OFFSET_MS);
  const hour = vet.getUTCHours();
  const dayOfWeek = vet.getUTCDay(); // 0 = domingo
  const todayStr = vet.toISOString().split('T')[0];

  // 1. Promedio USDT diario (1 PM)
  if (hour === 13) {
    const lastDay = await AsyncStorage.getItem(STORAGE_KEYS.lastDailyNotifyDay);
    if (lastDay !== todayStr) {
      const price = await fetchLatestUsdt();
      if (price && price > 0) {
        await showNotification(
          'Promedio USDT hoy',
          `El promedio actual es de Bs. ${formatCurrency(price)}`,
          'kuanto-daily'
        );
        await AsyncStorage.setItem(STORAGE_KEYS.lastDailyNotifyDay, todayStr);
      }
    }
  }

  // 2. Nueva tasa BCV (lun–vie, 5 PM – 7 PM)
  if (dayOfWeek >= 1 && dayOfWeek <= 5 && hour >= 17 && hour <= 19) {
    const bcv = await fetchLatestBcv();
    if (bcv && bcv.date) {
      const lastSaved = await AsyncStorage.getItem(STORAGE_KEYS.lastBcvDate);
      if (bcv.date !== lastSaved) {
        await showNotification(
          'Nueva Tasa BCV Detectada',
          `El dólar oficial se ubicó en Bs. ${formatCurrency(bcv.usd)} (Fecha: ${bcv.date})`,
          'kuanto-bcv'
        );
        await AsyncStorage.setItem(STORAGE_KEYS.lastBcvDate, bcv.date);
      }
    }
  }
}

if (Platform.OS !== 'web') {
  TaskManager.defineTask(RATE_CHECK_TASK, async () => {
    try {
      const enabled = await AsyncStorage.getItem(STORAGE_KEYS.notifications);
      if (enabled === 'false') return BackgroundTask.BackgroundTaskResult.Success;
      await runRateCheck();
      return BackgroundTask.BackgroundTaskResult.Success;
    } catch (e) {
      console.warn('[BackgroundTask] Error:', e);
      return BackgroundTask.BackgroundTaskResult.Failed;
    }
  });
}

export async function registerBackgroundFetch() {
  if (Platform.OS === 'web') return;
  try {
    const status = await BackgroundTask.getStatusAsync();
    if (status === BackgroundTask.BackgroundTaskStatus.Restricted) {
      console.log('[BackgroundTask] Restringido por el sistema');
      return;
    }
    const registered = await TaskManager.isTaskRegisteredAsync(RATE_CHECK_TASK);
    if (!registered) {
      await BackgroundTask.registerTaskAsync(RATE_CHECK_TASK, { minimumInterval: INTERVAL_MINUTES });
    }
  } catch (e) {
    console.warn('[BackgroundTask] No se pudo registrar:', e);
  }
}

export async function unregisterBackgroundFetch() {
  if (Platform.OS === 'web') return;
  try {
    if (await TaskManager.isTaskRegisteredAsync(RATE_CHECK_TASK)) {
      await BackgroundTask.unregisterTaskAsync(RATE_CHECK_TASK);
    }
  } catch (e) {
    console.warn('[BackgroundTask] No se pudo cancelar:', e);
  }
}
