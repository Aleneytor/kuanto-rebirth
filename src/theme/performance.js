/**
 * Modo ligero para teléfonos Android de gama baja.
 *
 * En un Honor con 3 GB, las sombras con desenfoque y los rodillos animados de
 * las etiquetas dejaban la interfaz a ~15 fps (medido con `dumpsys gfxinfo`).
 * En modo ligero se usan versiones baratas que se ven casi igual:
 *  - sombras de los botones con `elevation` en vez de varias boxShadow con blur;
 *  - etiquetas que rotan con un fundido en vez de rodillos de tragaperras.
 *
 * El interruptor está en Ajustes (solo Android) y lo guarda ThemeContext. Si el
 * usuario no lo ha tocado, se activa solo en teléfonos con poca RAM.
 *
 * Para probar la recomendación: EXPO_PUBLIC_FORCE_LITE=1 npx expo start
 * (o =0 para lo contrario).
 */
import { Platform } from 'react-native';

/** El interruptor solo tiene efecto (y solo se muestra) en Android. */
export const LITE_MODE_AVAILABLE = Platform.OS === 'android';

/** 4 GB nominales se reportan como ~3,6–3,8 GiB; el límite cubre 2, 3 y 4 GB. */
const LOW_RAM_BYTES = 4.5 * 1024 ** 3;

function readTotalMemory() {
  try {
    return require('expo-device').totalMemory ?? null;
  } catch {
    // Binario sin el módulo nativo (build anterior a añadir expo-device).
    return null;
  }
}

function detectRecommended() {
  if (!LITE_MODE_AVAILABLE) return false;
  const forced = process.env.EXPO_PUBLIC_FORCE_LITE;
  if (forced === '1') return true;
  if (forced === '0') return false;
  const totalMemory = readTotalMemory();
  return totalMemory != null && totalMemory < LOW_RAM_BYTES;
}

/** Si este teléfono debería usar el modo ligero mientras el usuario no elija. */
export const LITE_MODE_RECOMMENDED = detectRecommended();

/**
 * Sombra de un botón CTA (`colors.cta(...)`). En modo ligero, la sombra nativa
 * de Android (la dibuja la GPU sin desenfoques) teñida con el color del botón;
 * al presionar baja casi a cero y el encogido del botón da la respuesta.
 */
export function ctaShadow(cta, pressed, lite) {
  if (!lite) return { boxShadow: pressed ? cta.shadowPressed : cta.shadow };
  return { elevation: pressed ? 1 : 5, shadowColor: cta.liteShadowColor };
}

/** Sombra suave de superficies pequeñas (p. ej. la píldora del selector). */
export function softShadow(boxShadow, lite) {
  return lite ? { elevation: 1 } : { boxShadow };
}
