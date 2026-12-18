import AsyncStorage from '@react-native-async-storage/async-storage';
import { applicationId, nativeBuildVersion } from 'expo-application';
import { ANDROID_PACKAGE } from '../constants/config';
import { query } from '../lib/supabase';
import { availableUpdate, DISMISS_KEY } from '../utils/androidUpdate';

export async function checkAndroidUpdate() {
  if (applicationId !== ANDROID_PACKAGE) return null;
  const installed = Number(nativeBuildVersion);
  if (!Number.isSafeInteger(installed) || installed < 1) return null;
  const { data, error } = await query('kuanto_android_updates', {
    select: 'version_code,version_name,mandatory,notes,enabled',
    filters: [['enabled', 'eq', 'true'], ['version_code', 'gt', installed]],
    order: 'version_code.desc',
    limit: 1,
  });
  if (error) throw new Error('No se pudo consultar la versión de Android');
  if (!data?.length) return null;
  const dismissed = await AsyncStorage.getItem(DISMISS_KEY).then(JSON.parse).catch(() => null);
  return availableUpdate(data[0], installed, dismissed);
}

export async function dismissAndroidUpdate(code) {
  await AsyncStorage.setItem(DISMISS_KEY, JSON.stringify({ code, at: Date.now() }));
}
