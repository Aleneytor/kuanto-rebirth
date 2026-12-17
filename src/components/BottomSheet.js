/**
 * Hoja inferior compartida por todos los modales de la app.
 *
 * Basada en @gorhom/bottom-sheet (igual que Juntos):
 *  - Se abre y se cierra con un resorte suave, sin rebote.
 *  - Se cierra con la X de la esquina superior derecha, tocando el fondo,
 *    deslizando hacia abajo o con el botón atrás de Android.
 *  - `size="auto"` se ajusta a su contenido; `size="large"` ocupa casi toda
 *    la pantalla (para listas largas).
 *  - `scrollable` (con `size="auto"`): el contenido se desplaza si no cabe.
 *
 * Con `size="large"`, el contenido desplazable debe usar `SheetScrollView` o
 * `SheetFlatList` (no los de react-native): así el gesto de deslizar para
 * cerrar convive con el scroll.
 */
import { forwardRef, useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { BackHandler, Platform, Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import {
  BottomSheetBackdrop,
  BottomSheetFlatList,
  BottomSheetModal,
  BottomSheetScrollView,
  BottomSheetTextInput,
  BottomSheetView,
} from '@gorhom/bottom-sheet';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import { X } from 'lucide-react-native';
import { Text, TextInput, withAppFont } from './AppText';
import { useTheme, useThemedStyles } from '../theme/ThemeContext';

export const SheetScrollView = BottomSheetScrollView;
export const SheetFlatList = BottomSheetFlatList;
// Campo de texto dentro de una hoja: la hoja sube con el teclado. Usa la
// fuente de la app igual que el TextInput de AppText.
export const SheetTextInput = forwardRef(function SheetTextInput({ style, ...props }, ref) {
  // La gestión de foco de BottomSheetTextInput usa una API exclusiva de móvil.
  if (Platform.OS === 'web') return <TextInput ref={ref} {...props} style={style} />;
  return <BottomSheetTextInput ref={ref} {...props} style={withAppFont(style)} />;
});

// Resorte de Juntos: firme, sin rebote y con un final muy suave.
const SHEET_SPRING = { damping: 500, stiffness: 1000, mass: 3, overshootClamping: true, energyThreshold: 1e-5 };
// Reanimated puede dejar el índice cerrado un poco por encima de -1.
const CLOSED_BACKDROP_INDEX = -0.99;
// Si la librería pierde un cierre (abrir/cerrar muy rápido), se renueva la hoja.
const LOST_DISMISS_TIMEOUT = 1500;

export default function BottomSheet({
  visible,
  onClose,
  title,
  headerLeft,
  showHeader = true,
  children,
  size = 'auto',
  scrollable = false,
  backdrop = true,
  backgroundStyle,
  contentStyle,
  stackBehavior = 'push',
  onDismissed,
}) {
  const styles = useThemedStyles(createStyles);
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  const modalRef = useRef(null);
  const isLarge = size === 'large';

  const [contentVisible, setContentVisible] = useState(visible);
  const [sheetKey, setSheetKey] = useState(0);
  const presentedRef = useRef(false);
  const parentDismissRef = useRef(false);
  const closeNotifiedRef = useRef(false);
  const lostTimerRef = useRef(null);
  const visibleRef = useRef(visible);
  const onCloseRef = useRef(onClose);
  const onDismissedRef = useRef(onDismissed);
  useLayoutEffect(() => {
    visibleRef.current = visible;
    onCloseRef.current = onClose;
    onDismissedRef.current = onDismissed;
  });

  const clearLostTimer = useCallback(() => {
    if (lostTimerRef.current) clearTimeout(lostTimerRef.current);
    lostTimerRef.current = null;
  }, []);
  useEffect(() => clearLostTimer, [clearLostTimer]);

  // Abrir / cerrar según `visible`.
  useLayoutEffect(() => {
    if (!visible) {
      if (!presentedRef.current) return;
      parentDismissRef.current = true;
      modalRef.current?.dismiss();
      clearLostTimer();
      lostTimerRef.current = setTimeout(() => {
        lostTimerRef.current = null;
        if (!presentedRef.current) return;
        presentedRef.current = false;
        parentDismissRef.current = false;
        setContentVisible(false);
        setSheetKey((k) => k + 1);
        onDismissedRef.current?.();
      }, LOST_DISMISS_TIMEOUT);
      return;
    }
    // Presentar la hoja es un efecto imperativo, no un derivado del render.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setContentVisible(true);
    closeNotifiedRef.current = false;
    presentedRef.current = true;
    modalRef.current?.present();
  }, [visible, sheetKey, clearLostTimer]);

  // Atrás en Android cierra la hoja (la de arriba si hay varias).
  useEffect(() => {
    if (!visible) return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      onCloseRef.current?.();
      return true;
    });
    return () => sub.remove();
  }, [visible]);

  const handleChange = useCallback(
    (index) => {
      if (index < 0) return;
      if (visibleRef.current) {
        clearLostTimer();
        parentDismissRef.current = false;
        closeNotifiedRef.current = false;
        return;
      }
      parentDismissRef.current = true;
      modalRef.current?.dismiss();
    },
    [clearLostTimer]
  );

  // Cierre por gesto (deslizar o tocar el fondo): se avisa al padre en cuanto
  // empieza a cerrarse, para que la animación no espere al estado.
  const handleAnimate = useCallback((_from, to) => {
    if (to !== -1 || !visibleRef.current || parentDismissRef.current || closeNotifiedRef.current) return;
    closeNotifiedRef.current = true;
    onCloseRef.current?.();
  }, []);

  const handleDismiss = useCallback(() => {
    clearLostTimer();
    presentedRef.current = false;
    const byParent = parentDismissRef.current;
    const notified = closeNotifiedRef.current;
    parentDismissRef.current = false;
    closeNotifiedRef.current = false;
    if (byParent && visibleRef.current) {
      // Se volvió a abrir mientras se cerraba: presentar otra vez.
      setSheetKey((k) => k + 1);
      return;
    }
    setContentVisible(false);
    if (!byParent && !notified) onCloseRef.current?.();
    onDismissedRef.current?.();
  }, [clearLostTimer]);

  const backdropColor = backdrop === 'transparent' ? 'transparent' : colors.backdrop;

  const renderBackdrop = useCallback(
    (props) => (
      <BottomSheetBackdrop
        {...props}
        appearsOnIndex={0}
        disappearsOnIndex={CLOSED_BACKDROP_INDEX}
        opacity={1}
        pressBehavior="close"
        style={[props.style, { backgroundColor: backdropColor }]}
      />
    ),
    [backdropColor]
  );

  const close = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    onClose?.();
  };

  const header = (
    <View style={styles.header}>
      {headerLeft}
      <View style={styles.titleBox}>
        {typeof title === 'string' ? (
          <Text style={[styles.title, { color: colors.textPrimary }]} numberOfLines={1}>
            {title}
          </Text>
        ) : (
          title
        )}
      </View>
      <Pressable
        onPress={close}
        hitSlop={10}
        accessibilityRole="button"
        accessibilityLabel="Cerrar"
        style={({ pressed }) => [styles.closeBtn, pressed && { opacity: 0.6 }]}
      >
        <X size={18} color={colors.textPrimary} strokeWidth={2.6} />
      </Pressable>
    </View>
  );

  const bottomPad = Math.max(insets.bottom, 20);

  return (
    <BottomSheetModal
      key={sheetKey}
      ref={modalRef}
      index={0}
      snapPoints={isLarge ? ['92%'] : undefined}
      enableDynamicSizing={!isLarge}
      maxDynamicContentSize={height * 0.88}
      enablePanDownToClose
      animationConfigs={Platform.OS === 'android' ? undefined : SHEET_SPRING}
      backdropComponent={backdrop ? renderBackdrop : undefined}
      backgroundStyle={[styles.background, { backgroundColor: colors.background }, backgroundStyle]}
      handleIndicatorStyle={styles.handle}
      keyboardBehavior="interactive"
      keyboardBlurBehavior="restore"
      android_keyboardInputMode="adjustResize"
      stackBehavior={stackBehavior}
      topInset={insets.top}
      onAnimate={handleAnimate}
      onChange={handleChange}
      onDismiss={handleDismiss}
    >
      {contentVisible ? (
        isLarge ? (
          <View style={[styles.large, { paddingBottom: bottomPad }]}>
            {showHeader ? header : null}
            {children}
          </View>
        ) : scrollable ? (
          <BottomSheetScrollView
            stickyHeaderIndices={showHeader ? [0] : undefined}
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={{ paddingBottom: bottomPad }}
          >
            {showHeader ? <View style={{ backgroundColor: colors.background }}>{header}</View> : null}
            <View style={contentStyle}>{children}</View>
          </BottomSheetScrollView>
        ) : (
          <BottomSheetView style={{ paddingBottom: bottomPad }}>
            {showHeader ? header : null}
            <View style={contentStyle}>{children}</View>
          </BottomSheetView>
        )
      ) : null}
    </BottomSheetModal>
  );
}

const createStyles = (colors) =>
  StyleSheet.create({
    background: { borderTopLeftRadius: 32, borderTopRightRadius: 32 },
    handle: { width: 40, height: 5, borderRadius: 2.5, backgroundColor: colors.tint(0.15) },
    large: { flex: 1 },
    header: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
      paddingLeft: 20,
      paddingRight: 16,
      paddingTop: 4,
      paddingBottom: 12,
    },
    titleBox: { flex: 1 },
    title: { fontSize: 20, fontWeight: '800', letterSpacing: -0.3 },
    closeBtn: {
      width: 34,
      height: 34,
      borderRadius: 17,
      alignItems: 'center',
      justifyContent: 'center',
    },
  });
