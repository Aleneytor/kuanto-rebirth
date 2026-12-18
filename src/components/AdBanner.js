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
import { useEffect, useState } from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import NetInfo from '@react-native-community/netinfo';
import { isRunningInExpoGo } from 'expo';
import { Text } from './AppText';
import { ADMOB_BANNER_ANDROID, ADMOB_BANNER_IOS } from '../constants/config';
import { useThemedStyles } from '../theme/ThemeContext';

let Ads = null;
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

const RETRY_BASE_MS = 60_000;
const RETRY_MAX_MS = 600_000;

export default function AdBanner() {
  const styles = useThemedStyles(createStyles);
  const [failed, setFailed] = useState(false);
  const [failures, setFailures] = useState(0);
  // Cambiar la key vuelve a montar el banner, que pide un anuncio nuevo.
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!failed) return undefined;
    const retry = () => {
      setFailed(false);
      setAttempt((n) => n + 1);
    };
    const delay = Math.min(RETRY_BASE_MS * 2 ** (failures - 1), RETRY_MAX_MS);
    const timer = setTimeout(retry, delay);
    let wasOffline = false;
    const unsubscribe = NetInfo.addEventListener((state) => {
      // El primer evento es el estado actual: solo cuenta una reconexión.
      if (state.isConnected && state.isInternetReachable !== false && wasOffline) retry();
      wasOffline = state.isConnected === false || state.isInternetReachable === false;
    });
    return () => {
      clearTimeout(timer);
      unsubscribe();
    };
  }, [failed, failures]);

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
        onAdLoaded={() => setFailures(0)}
        onAdFailedToLoad={(e) => {
          console.warn('[Ads] Banner no cargó', e);
          setFailures((n) => n + 1);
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
