/**
 * Acciones que en la app Android vivían en el "puente" nativo (AndroidBridge):
 * compartir la app, calificarla, y pedir reseña en la 3ra apertura.
 */
import { Linking, Platform, Share } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as StoreReview from 'expo-store-review';
import { APP_STORE_URL, PLAY_STORE_MARKET_URL, PLAY_STORE_URL } from '../constants/config';
import { STORAGE_KEYS } from '../constants/rates';
import { SHARE_APP_TEXT } from '../utils/shareTexts';

/** Comparte texto con la hoja nativa. Devuelve false si falló. */
export async function shareText(message, title = 'Kuanto App') {
  try {
    await Share.share(Platform.OS === 'ios' ? { message } : { message, title }, { dialogTitle: 'Compartir vía' });
    return true;
  } catch (e) {
    console.error('Error sharing', e);
    return false;
  }
}

/** "Compartir App". */
export function shareApp() {
  return shareText(SHARE_APP_TEXT, 'Kuanto - Tasas en Tiempo Real');
}

export async function openStorePage() {
  if (Platform.OS === 'android') {
    try {
      await Linking.openURL(PLAY_STORE_MARKET_URL);
    } catch {
      await Linking.openURL(PLAY_STORE_URL);
    }
  } else if (APP_STORE_URL) {
    await Linking.openURL(`${APP_STORE_URL}?action=write-review`);
  }
}

/**
 * "Califica la App". En Android abre la ficha de Play: la reseña in-app no sirve
 * para un botón, porque Google puede no mostrar nada (cuota o ya calificada) y no avisa.
 */
export async function rateApp() {
  if (Platform.OS === 'android') return openStorePage();
  try {
    if (await StoreReview.isAvailableAsync()) {
      await StoreReview.requestReview();
      return;
    }
  } catch (e) {
    console.warn('In-app review failed', e);
  }
  await openStorePage();
}

/** Pide la reseña in-app automáticamente en la 3ra apertura (solo una vez). */
export async function checkAndPromptReview() {
  try {
    const count = parseInt((await AsyncStorage.getItem(STORAGE_KEYS.openCount)) || '0', 10) + 1;
    await AsyncStorage.setItem(STORAGE_KEYS.openCount, String(count));
    const shown = await AsyncStorage.getItem(STORAGE_KEYS.reviewShown);
    if (count === 3 && shown !== 'true') {
      await AsyncStorage.setItem(STORAGE_KEYS.reviewShown, 'true');
      if (await StoreReview.isAvailableAsync()) await StoreReview.requestReview();
    }
  } catch (e) {
    console.warn('Review prompt failed', e);
  }
}
