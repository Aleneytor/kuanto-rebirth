/**
 * Banner de AdMob fijo abajo (igual que la app Android original).
 *
 * - En Expo Go el módulo nativo de anuncios NO existe, así que aquí se
 *   muestra un espacio reservado y la app sigue funcionando.
 * - En una development build / producción se carga el banner real.
 * - En desarrollo (__DEV__) se usan los IDs de prueba de Google para no
 *   generar impresiones inválidas en la cuenta de AdMob.
 * - Si una carga falla (sin red, sin anuncio), el banner se oculta y vuelve a
 *   intentarlo más tarde (1, 2, 4… hasta 10 min) o al recuperar la conexión.
 */
import { useCallback, useState } from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import { isRunningInExpoGo } from 'expo';
import { Text } from './AppText';
import { ADMOB_BANNER_ANDROID, ADMOB_BANNER_IOS } from '../constants/config';
import useAdRetry from '../hooks/useAdRetry';
import { useThemedStyles } from '../theme/ThemeContext';

// Módulo de anuncios (null si no existe). También lo usa NativeAdCard.
export let Ads = null;
if (!isRunningInExpoGo() && Platform.OS !== 'web') {
  try {
    Ads = require('react-native-google-mobile-ads');
  } catch (e) {
    console.warn('[Ads] Módulo de anuncios no disponible', e);
  }
}

let initialized = false;
export function initAds() {
  if (!Ads || initialized) return;
  initialized = true;
  Ads.default()
    .initialize()
    .then((status) => console.log('[Ads] AdMob SDK inicializado', status))
    .catch((e) => console.warn('[Ads] Error inicializando AdMob', e));
}

function getUnitId() {
  if (!Ads) return null;
  if (__DEV__) return Ads.TestIds.BANNER;
  if (Platform.OS === 'android') return ADMOB_BANNER_ANDROID;
  return ADMOB_BANNER_IOS || Ads.TestIds.BANNER;
}

export default function AdBanner() {
  const styles = useThemedStyles(createStyles);
  const [failed, setFailed] = useState(false);
  // Cambiar la key vuelve a montar el banner, que pide un anuncio nuevo.
  const [attempt, setAttempt] = useState(0);

  const retry = useCallback(() => {
    setFailed(false);
    setAttempt((n) => n + 1);
  }, []);
  const resetRetry = useAdRetry(failed, retry);

  if (!Ads) {
    // Solo visible en desarrollo con Expo Go, para saber dónde irá el anuncio.
    if (!__DEV__) return null;
    return (
      <View style={[styles.container, styles.placeholder]}>
        <Text style={styles.placeholderText}>Espacio del anuncio (no disponible en Expo Go)</Text>
      </View>
    );
  }

  if (failed) return null;

  const { BannerAd, BannerAdSize } = Ads;
  return (
    <View style={styles.container}>
      <BannerAd
        key={attempt}
        unitId={getUnitId()}
        size={BannerAdSize.BANNER}
        onAdLoaded={resetRetry}
        onAdFailedToLoad={(e) => {
          console.warn('[Ads] Banner no cargó', e);
          setFailed(true);
        }}
      />
    </View>
  );
}

const createStyles = (colors) => StyleSheet.create({
  container: { alignItems: 'center', justifyContent: 'center', backgroundColor: colors.adBackground, minHeight: 50 },
  placeholder: { borderTopWidth: 1, borderTopColor: colors.tint(0.08) },
  placeholderText: { color: colors.tint(0.35), fontSize: 11 },
});
