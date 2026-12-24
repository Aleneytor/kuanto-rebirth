import { useCallback, useEffect, useState } from 'react';
import { Platform, Pressable, Text, useColorScheme, View } from 'react-native';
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
import { NotificationProvider } from '../context/NotificationContext';
import { checkAndPromptReview } from '../services/appActions';
import { reportError } from '../services/monitoring';
import UpdateGate from '../components/UpdateGate';

SplashScreen.preventAutoHideAsync();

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
          <Stack.Screen name="privacy" options={{ animation: 'slide_from_bottom' }} />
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

/**
 * Pantalla de respaldo si un componente falla al renderizar (Expo Router la
 * usa para todas las rutas). Está fuera de los providers: no usa tema ni
 * fuentes propias, solo los colores fijos de Kuanto.
 */
export function ErrorBoundary({ error, retry }) {
  const dark = useColorScheme() === 'dark';
  useEffect(() => {
    console.error('[ErrorBoundary]', error);
    reportError('App.ErrorBoundary', error);
    SplashScreen.hideAsync().catch(() => {});
  }, [error]);

  const text = dark ? '#FFFFFF' : '#1C1C1E';
  return (
    <View
      style={{
        flex: 1,
        alignItems: 'center',
        justifyContent: 'center',
        padding: 32,
        backgroundColor: dark ? '#1c1c1e' : '#F2F2F7',
      }}
    >
      <Text style={{ color: text, fontSize: 20, fontWeight: '700', textAlign: 'center', marginBottom: 8 }}>
        Algo salió mal
      </Text>
      <Text style={{ color: text, opacity: 0.6, fontSize: 15, textAlign: 'center', marginBottom: 24 }}>
        Kuanto tuvo un problema al mostrar esta pantalla.
      </Text>
      <Pressable
        onPress={retry}
        style={({ pressed }) => ({
          backgroundColor: '#00CD5C',
          opacity: pressed ? 0.8 : 1,
          paddingVertical: 14,
          paddingHorizontal: 32,
          borderRadius: 14,
        })}
      >
        <Text style={{ color: '#013a21', fontSize: 16, fontWeight: '700' }}>Reintentar</Text>
      </Pressable>
      {__DEV__ && (
        <Text style={{ color: text, opacity: 0.5, fontSize: 12, marginTop: 24, textAlign: 'center' }}>
          {String(error?.message ?? error)}
        </Text>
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
    if (Platform.OS === 'android') return;
    const t = setTimeout(checkAndPromptReview, 1500);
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
            <NotificationProvider needsIntro={needsIntro}>
              <UpdateGate ready={!needsIntro}>
                <BottomSheetModalProvider>
                  <AppShell />
                </BottomSheetModalProvider>
              </UpdateGate>
            </NotificationProvider>
          </AppStartContext.Provider>
        </RateProvider>
      </PaymentProvider>
    </ToastProvider>
  );
}
