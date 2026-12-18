/**
 * Tema claro / oscuro.
 *
 * Preferencia del usuario: 'system' (sigue al teléfono), 'light' o 'dark'.
 * Se guarda en AsyncStorage ('@app_theme'). Por defecto: 'system'.
 *
 * También guarda el modo ligero (theme/performance.js) en '@app_lite_mode'
 * ('on' / 'off'). Sin elección guardada se usa la recomendación del teléfono.
 */
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { StyleSheet, useColorScheme } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as SystemUI from 'expo-system-ui';
import { DARK_COLORS, LIGHT_COLORS } from './colors';
import { FONTS } from './fonts';
import { LITE_MODE_AVAILABLE, LITE_MODE_RECOMMENDED } from './performance';

export const THEME_STORAGE_KEY = '@app_theme';
export const LITE_MODE_STORAGE_KEY = '@app_lite_mode';
const ThemeContext = createContext(null);

export function ThemeProvider({ children }) {
  const systemScheme = useColorScheme();
  const [themePreference, setPreference] = useState('system');
  const [liteChoice, setLiteChoice] = useState(null); // null: sin elección del usuario
  const [isLoading, setLoading] = useState(true);

  useEffect(() => {
    AsyncStorage.multiGet([THEME_STORAGE_KEY, LITE_MODE_STORAGE_KEY])
      .then(([[, saved], [, lite]]) => {
        if (saved === 'light' || saved === 'dark' || saved === 'system') setPreference(saved);
        if (lite === 'on' || lite === 'off') setLiteChoice(lite === 'on');
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  const setLiteMode = useCallback(async (enabled) => {
    setLiteChoice(enabled);
    try {
      await AsyncStorage.setItem(LITE_MODE_STORAGE_KEY, enabled ? 'on' : 'off');
    } catch (e) {
      console.warn('No se pudo guardar el modo ligero', e);
    }
  }, []);

  const liteMode = LITE_MODE_AVAILABLE && (liteChoice ?? LITE_MODE_RECOMMENDED);

  const setTheme = useCallback(async (pref) => {
    setPreference(pref);
    try {
      await AsyncStorage.setItem(THEME_STORAGE_KEY, pref);
    } catch (e) {
      console.warn('No se pudo guardar el tema', e);
    }
  }, []);

  const scheme = themePreference === 'system' ? (systemScheme === 'light' ? 'light' : 'dark') : themePreference;
  const isDark = scheme === 'dark';
  const colors = isDark ? DARK_COLORS : LIGHT_COLORS;

  // Fondo de la ventana nativa (evita destellos al navegar / rotar).
  useEffect(() => {
    SystemUI.setBackgroundColorAsync(colors.background).catch(() => {});
  }, [colors.background]);

  const value = useMemo(
    () => ({ themePreference, setTheme, isDark, colors, fonts: FONTS, isLoading, liteMode, setLiteMode }),
    [themePreference, setTheme, isDark, colors, isLoading, liteMode, setLiteMode]
  );
  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme() {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error('useTheme must be used within a ThemeProvider');
  return ctx;
}

/**
 * Estilos que dependen del tema:
 *   const createStyles = (c) => StyleSheet.create({ card: { backgroundColor: c.card } });
 *   const styles = useThemedStyles(createStyles);
 */
export function useThemedStyles(factory) {
  const { colors } = useTheme();
  return useMemo(() => factory(colors, StyleSheet), [factory, colors]);
}
