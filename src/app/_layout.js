import { useCallback, useEffect, useState } from 'react';
import { View } from 'react-native';
import { Stack, usePathname } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import * as SplashScreen from 'expo-splash-screen';
import { useFonts } from 'expo-font';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { BottomSheetModalProvider } from '@gorhom/bottom-sheet';
import { ThemeProvider, useTheme } from '../theme/ThemeContext';
import { FONT_ASSETS } from '../theme/fonts';
import { ToastProvider } from '../context/ToastContext';
import { PaymentProvider } from '../context/PaymentContext';
import { RateProvider } from '../context/RateContext';
import { AppStartContext } from '../context/AppStartContext';
import AdBanner, { initAds } from '../components/AdBanner';
import { STORAGE_KEYS } from '../constants/rates';
import { requestNotificationPermissions, scheduleDailyRateAlerts } from '../services/notificationService';
import { registerBackgroundFetch } from '../services/backgroundTask';
import { checkAndPromptReview } from '../services/appActions';

SplashScreen.preventAutoHideAsync();

/**
 * Configuración inicial (igual que App.js de la web + MainActivity):
 *  - Primera vez: pide permiso de notificaciones, activa las alertas
 *    en segundo plano y guarda @app_notifications = 'true'.
 *  - Siguientes veces: si las notificaciones están activas, re-registra.
 *  - Reseña in-app en la 3ra apertura.
 */
async function initialSetup() {
  try {
    const firstRunDone = await AsyncStorage.getItem(STORAGE_KEYS.firstRunDone);
    const notificationsOn = await AsyncStorage.getItem(STORAGE_KEYS.notifications);
    if (firstRunDone === null) {
      if (await requestNotificationPermissions()) {
        await scheduleDailyRateAlerts();
        await registerBackgroundFetch();
        await AsyncStorage.setItem(STORAGE_KEYS.notifications, 'true');
      }
      await AsyncStorage.setItem(STORAGE_KEYS.firstRunDone, 'true');
    } else if (notificationsOn === 'true') {
      if (await requestNotificationPermissions()) {
        await scheduleDailyRateAlerts();
        await registerBackgroundFetch();
      }
    }
  } catch (e) {
    console.warn('Error in initial setup:', e);
  }
  checkAndPromptReview();
}

function AppShell() {
  const { colors } = useTheme();
  const pathname = usePathname();
  const insets = useSafeAreaInsets();
  // Igual que la app Android: sin anuncio en la pantalla de bienvenida.
  const showAd = pathname !== '/welcome';

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <StatusBar style={colors.statusBarStyle} />
      <View style={{ flex: 1 }}>
        <Stack
          screenOptions={{
            headerShown: false,
            contentStyle: { backgroundColor: colors.background },
            animation: 'fade',
          }}
        >
          <Stack.Screen name="index" />
          <Stack.Screen name="welcome" />
          <Stack.Screen
            name="settings"
            options={{
              presentation: 'transparentModal',
              animation: 'fade',
              gestureEnabled: true,
              contentStyle: { backgroundColor: 'transparent' },
            }}
          />
          <Stack.Screen
            name="sources"
            options={{
              presentation: 'transparentModal',
              animation: 'fade',
              gestureEnabled: true,
              contentStyle: { backgroundColor: 'transparent' },
            }}
          />
          <Stack.Screen name="legal" options={{ animation: 'slide_from_bottom' }} />
        </Stack>
      </View>
      {showAd && (
        <View style={{ paddingBottom: insets.bottom, backgroundColor: colors.adBackground }}>
          <AdBanner />
        </View>
      )}
    </View>
  );
}

export default function RootLayout() {
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <ThemeProvider>
          <AppRoot />
        </ThemeProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

function AppRoot() {
  const { colors, isLoading: themeLoading } = useTheme();
  const [fontsLoaded, fontError] = useFonts(FONT_ASSETS);
  const [needsIntro, setNeedsIntro] = useState(null);

  useEffect(() => {
    AsyncStorage.getItem(STORAGE_KEYS.introShown)
      .then((v) => setNeedsIntro(v === null))
      .catch(() => setNeedsIntro(false));
    initAds();
    const t = setTimeout(initialSetup, 1500);
    return () => clearTimeout(t);
  }, []);

  const ready = (fontsLoaded || fontError) && needsIntro !== null && !themeLoading;

  useEffect(() => {
    if (ready) SplashScreen.hideAsync().catch(() => {});
  }, [ready]);

  const finishIntro = useCallback(async () => {
    await AsyncStorage.setItem(STORAGE_KEYS.introShown, 'true');
    setNeedsIntro(false);
  }, []);

  if (!ready) return <View style={{ flex: 1, backgroundColor: colors.background }} />;

  return (
    <ToastProvider>
      <PaymentProvider>
        <RateProvider>
          <AppStartContext.Provider value={{ needsIntro, finishIntro }}>
            {/* Las hojas se pintan dentro de los providers para tener sus datos */}
            <BottomSheetModalProvider>
              <AppShell />
            </BottomSheetModalProvider>
          </AppStartContext.Provider>
        </RateProvider>
      </PaymentProvider>
    </ToastProvider>
  );
}
