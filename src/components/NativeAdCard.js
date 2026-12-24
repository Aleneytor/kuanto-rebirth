/**
 * Anuncio nativo avanzado de AdMob con el diseño de Kuanto. Va debajo de las
 * tasas, al final de la portada, para no interrumpir la consulta.
 *
 * - En desarrollo (__DEV__) usa el ID de prueba de Google, como AdBanner.
 * - Mientras no hay anuncio no ocupa espacio; si falla, reintenta (useAdRetry).
 * - Google da por caducado un anuncio nativo a la hora: al volver a la app se
 *   pide otro si ya pasó ese tiempo.
 *
 * Reglas de AdMob que cumple el diseño (no quitar):
 *   etiqueta "Anuncio" visible; título, ícono y botón siempre presentes; cada
 *   asset como hijo directo de NativeAsset; sin Pressable propios; relleno de
 *   la tarjeta FUERA de NativeAdView para que tocar el fondo no cuente; y
 *   vídeo/imagen de al menos 120x120 dp, sin recortar.
 *   La esquina superior derecha queda libre para el ícono de AdChoices.
 */
import { useEffect, useRef } from 'react';
import { AppState, Image, Platform, StyleSheet, View } from 'react-native';
import { Ads } from './AdBanner';
import { Text } from './AppText';
import { ADMOB_NATIVE_ANDROID, ADMOB_NATIVE_IOS } from '../constants/config';
import useAdRetry from '../hooks/useAdRetry';
import { SPACE } from '../theme/spacing';
import { useThemedStyles } from '../theme/ThemeContext';

const AD_MAX_AGE_MS = 60 * 60_000;
const MEDIA_SIZE = 120;

function getUnitId() {
  if (__DEV__) return Ads.TestIds.NATIVE;
  return Platform.OS === 'android' ? ADMOB_NATIVE_ANDROID : ADMOB_NATIVE_IOS;
}

export default function NativeAdCard() {
  // En Expo Go no existe el módulo nativo (Ads es fijo durante toda la sesión).
  return Ads ? <LoadedNativeAd /> : null;
}

function LoadedNativeAd() {
  const styles = useThemedStyles(createStyles);
  const { status, nativeAd, error, retry } = Ads.useNativeAd({
    adUnitId: getUnitId(),
    requestOptions: { aspectRatio: Ads.NativeMediaAspectRatio.SQUARE },
  });
  const resetRetry = useAdRetry(status === 'error' || status === 'no-fill', retry);
  const loadedAt = useRef(0);

  useEffect(() => {
    if (error) console.warn('[Ads] Anuncio nativo no cargó', error);
  }, [error]);

  useEffect(() => {
    if (!nativeAd) return undefined;
    resetRetry();
    loadedAt.current = Date.now();
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active' && Date.now() - loadedAt.current > AD_MAX_AGE_MS) retry();
    });
    return () => subscription.remove();
  }, [nativeAd, resetRetry, retry]);

  if (!nativeAd) return null;

  const { NativeAdView, NativeAsset, NativeAssetType, NativeMediaView } = Ads;
  return (
    <View style={styles.card}>
      <NativeAdView nativeAd={nativeAd} style={styles.ad}>
        <NativeMediaView resizeMode="contain" style={styles.media} />
        <View style={styles.info}>
          <Text style={styles.badge}>Anuncio</Text>
          <View style={styles.titleRow}>
            {nativeAd.icon?.url ? (
              <NativeAsset assetType={NativeAssetType.ICON}>
                <Image source={{ uri: nativeAd.icon.url }} style={styles.icon} />
              </NativeAsset>
            ) : null}
            <NativeAsset assetType={NativeAssetType.HEADLINE}>
              <Text style={styles.headline} numberOfLines={2}>{nativeAd.headline}</Text>
            </NativeAsset>
          </View>
          {nativeAd.body ? (
            <NativeAsset assetType={NativeAssetType.BODY}>
              <Text style={styles.body} numberOfLines={2}>{nativeAd.body}</Text>
            </NativeAsset>
          ) : null}
          {nativeAd.callToAction ? (
            <NativeAsset assetType={NativeAssetType.CALL_TO_ACTION}>
              <Text style={styles.cta} numberOfLines={1}>{nativeAd.callToAction}</Text>
            </NativeAsset>
          ) : null}
        </View>
      </NativeAdView>
    </View>
  );
}

const createStyles = (colors) => StyleSheet.create({
  // Margen amplio: separa el anuncio del botón Compartir de la última tasa.
  card: { backgroundColor: colors.card, borderRadius: 20, padding: SPACE.sm, marginTop: SPACE.lg },
  ad: { flexDirection: 'row', alignItems: 'center', gap: SPACE.sm },
  media: { width: MEDIA_SIZE, height: MEDIA_SIZE, aspectRatio: undefined },
  info: { flex: 1, minHeight: MEDIA_SIZE, justifyContent: 'space-between', gap: 6 },
  badge: {
    alignSelf: 'flex-start',
    fontSize: 11,
    lineHeight: 16,
    fontWeight: '600',
    color: colors.textSecondary,
    backgroundColor: colors.tint(0.08),
    borderRadius: 6,
    overflow: 'hidden',
    paddingHorizontal: 6,
    paddingVertical: 1,
  },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: SPACE.xs },
  icon: { width: 32, height: 32, borderRadius: 8 },
  headline: { flex: 1, fontSize: 14, lineHeight: 18, fontWeight: '600', color: colors.textPrimary },
  body: { fontSize: 12, lineHeight: 16, color: colors.textSecondary },
  cta: {
    fontSize: 13,
    lineHeight: 18,
    fontWeight: '600',
    textAlign: 'center',
    color: colors.textPrimary,
    backgroundColor: colors.tint(0.1),
    borderRadius: 100,
    overflow: 'hidden',
    paddingVertical: 7,
    paddingHorizontal: SPACE.sm,
  },
});
