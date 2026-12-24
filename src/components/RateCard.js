/**
 * Tarjeta de tasa + calculadora (portada de components/RateCard de la web).
 *
 * LÓGICA DE CONVERSIÓN:
 *  - Los dígitos se ingresan en céntimos con dos decimales fijos.
 *  - Divisa → Bs: monto * tasa.   Bs → Divisa: monto / tasa.
 *  - Si el usuario elige "próxima tasa" (globalUseTomorrow), las tarjetas
 *    USD/EUR calculan con la tasa siguiente publicada por el BCV.
 *  - Copiar un monto lo guarda en el "portapapeles interno" para pegarlo en
 *    otra tarjeta (y también en el portapapeles del sistema).
 *  - Compartir abre el resumen de la tasa o del cálculo actual.
 *
 * Diseño: cabecera (ícono · título | badge · compartir) + píldora con la
 * tasa y el botón "Calcular" del color de cada tasa (ver colors.cta).
 */
import { useEffect, useImperativeHandle, useRef, useState } from 'react';
import { Animated, Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import * as Clipboard from 'expo-clipboard';
import * as Haptics from 'expo-haptics';
import {
  ArrowLeftRight,
  Check,
  Clipboard as ClipboardIcon,
  Copy,
  RotateCcw,
  Share2,
} from 'lucide-react-native';
import { Text } from './AppText';
import CurrencyAmountInput from './currency/CurrencyAmountInput';
import useCurrencyInput from '../hooks/useCurrencyInput';
import RateBadge from './RateBadge';
import PrimaryButton from './PrimaryButton';
import { useTheme, useThemedStyles } from '../theme/ThemeContext';
import { useToast } from '../context/ToastContext';
import { useRates } from '../context/RateContext';
import { formatCurrency } from '../utils/formatCurrency';
import { getVenezuelaTomorrow, weekdayName } from '../utils/dates';
import { SPACE } from '../theme/spacing';
import Reanimated, { Keyframe, ReduceMotion } from 'react-native-reanimated';
import { CALC_EXIT, EASE_OUT } from '../theme/motion';

/** "Mañana" si la próxima tasa es de mañana; si no, el nombre del día. */
function nextDayLabel(nextRawDate) {
  if (!nextRawDate) return '';
  if (nextRawDate === getVenezuelaTomorrow()) return 'Mañana';
  return weekdayName(nextRawDate);
}

/** Títulos de la cabecera: primero la moneda, luego la fuente. */
const CARD_TITLES = { usd: 'Dólar BCV', eur: 'Euro BCV', parallel: 'USDT Promedio' };

/**
 * Ancho (con letra normal) de la cabecera más larga, "USDT PROMEDIO | Ayer 12:35 pm",
 * y espacio de esa línea que no crece con la letra: íconos, márgenes y compartir.
 */
const HEADER_TEXT_WIDTH = 205;
const HEADER_FIXED_WIDTH = 155;

const ICON_ENTER = new Keyframe({
  0: { opacity: 0 },
  100: { opacity: 1 },
}).duration(240).reduceMotion(ReduceMotion.System);
const ICON_EXIT = new Keyframe({
  0: { opacity: 1 },
  100: { opacity: 0 },
}).duration(210).reduceMotion(ReduceMotion.System);

export default function RateCard({
  id,
  title,
  rate,
  color,
  icon,
  nextRate,
  nextRawDate,
  lastUpdated,
  change,
  changeBs,
  onPress,
  showDivider = false,
  isExpanded = false,
  globalUseTomorrow = false,
  onCalculatorFocus,
  onCalculatorBlur,
  keyboardRef,
  onShare,
}) {
  const styles = useThemedStyles(createStyles);
  const { colors } = useTheme();
  const { showToast } = useToast();
  const { width, fontScale } = useWindowDimensions();
  // Con letra grande o pantalla estrecha, el cambio va debajo del título.
  const stacked = HEADER_FIXED_WIDTH + HEADER_TEXT_WIDTH * fontScale > width;
  const [pillPressed, setPillPressed] = useState(false);

  const hasNext = !!nextRate && (id === 'usd' || id === 'eur');
  const usingNext = globalUseTomorrow && hasNext;
  const activeRate = usingNext ? nextRate : rate;
  // Sin cotización (p. ej. USDT antes de 2026 o sin datos ese día): nunca
  // mostrar 0,00 como si fuera una tasa ni dejar calcular con ella.
  const unavailable = !(activeRate > 0);
  // Diferencia en Bs contra la tasa anterior. Si viene de una caché vieja
  // (sin changeBs) se deduce del %: anterior = tasa / (1 + %/100).
  const changeInBs =
    typeof changeBs === 'number' && changeBs !== 0 ? changeBs : rate - rate / (1 + (change || 0) / 100);

  const input = useCurrencyInput(activeRate, !!keyboardRef);
  // Solo la tarjeta activa recibe las teclas, con su moneda y tasa actuales.
  useImperativeHandle(keyboardRef, () => input.pressKey, [input.pressKey]);
  const currency = id === 'parallel' ? 'USDT' : id.toUpperCase();
  const openShare = () => {
    const { bsAmount, foreignAmount } = input;
    if (!bsAmount || bsAmount === '0,00') return showToast('Introduce un monto mayor que cero', 'info');
    onCalculatorBlur();
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    onShare({
      id, title, rate: activeRate, change, nextRate, isExpanded,
      currency, bsAmount, foreignAmount,
      usingNextRate: usingNext, nextRawDate,
    });
  };

  // La animación de apertura/cierre la configuran las transiciones de
  // Reanimated (CARD_LAYOUT en la pantalla + entrada/salida de la calculadora).
  const toggle = () => {
    if (isExpanded) input.reset();
    onPress?.();
  };

  const hasBadge = (change !== undefined && change !== 0) || !!lastUpdated;

  // Cabecera: ícono · título | badge (cambio ↔ actualizado) · compartir.
  // Debajo, una píldora con la tasa y el botón "Calcular" (CTA del color de
  // la tasa), que pasa a "Cerrar" mientras la calculadora está abierta.
  return (
    <View style={styles.row}>
      {/* Separador difuminado hacia los lados (no en la primera tarjeta). */}
      {showDivider && <View style={[styles.cardSeparator, { backgroundImage: colors.fadeLine }]} />}
      <View style={styles.header}>
        <View style={[styles.headerLeft, stacked && styles.headerStacked]}>
          <View style={styles.titleRow}>
            <View style={styles.iconContainer}>{icon}</View>
            <Text style={[styles.title, { color: colors.textPrimary }]}>{CARD_TITLES[id] ?? title}</Text>
          </View>
          {hasBadge && !stacked && <View style={[styles.titleSeparator, { backgroundColor: colors.tint(0.2) }]} />}
          <RateBadge variant="inline" color={color} change={change} changeInBs={changeInBs} lastUpdated={lastUpdated} />
        </View>
        {!unavailable && (
          <Pressable onPress={openShare} hitSlop={10} style={styles.headerBtn} accessibilityLabel={isExpanded ? 'Compartir cálculo' : 'Compartir tasa'}>
            <Share2 size={15} color={colors.textPrimary} strokeWidth={2.2} />
          </Pressable>
        )}
      </View>

      {/* Monto + botón sin fondo. Toda la fila es el botón "Calcular": al
          tocar cualquier parte, el botón se hunde como si lo tocaras directamente. */}
      <Pressable
        onPress={toggle}
        disabled={unavailable}
        onPressIn={() => setPillPressed(true)}
        onPressOut={() => setPillPressed(false)}
        accessibilityRole="button"
        accessibilityLabel={
          unavailable ? 'Sin cotización disponible' : isExpanded ? 'Cerrar calculadora' : 'Abrir calculadora'
        }
        accessibilityState={{ disabled: unavailable }}
        style={styles.ratePill}
      >
        {unavailable ? (
          <View style={styles.pillRate}>
            <Text style={[styles.unavailableText, { color: colors.textSecondary }]}>Sin cotización</Text>
          </View>
        ) : (
          <>
            <View style={styles.pillRate}>
              <Text
                style={[styles.pillRateText, { color: colors.textPrimary }]}
                numberOfLines={1}
                adjustsFontSizeToFit
                minimumFontScale={0.6}
              >
                {formatCurrency(activeRate)}
              </Text>
              <View style={styles.pillSuffixCol}>
                {usingNext && <Text style={[styles.pillTomorrow, { color }]}>{nextDayLabel(nextRawDate)}</Text>}
                <Text style={[styles.pillSuffix, { color }]}>Bs.</Text>
              </View>
            </View>
            <PrimaryButton accent={id} label={isExpanded ? 'Cerrar' : 'Calcular'} pressed={pillPressed} haptic={false} />
          </>
        )}
      </Pressable>

      {isExpanded && !unavailable && (
        <Calculator
          id={id}
          color={color}
          input={input}
          keyboardVisible={!!keyboardRef}
          currencyCode={currency}
          onInputFocus={onCalculatorFocus}
          onInputBlur={onCalculatorBlur}
          onShare={openShare}
        />
      )}
    </View>
  );
}

function Calculator({ id, color, input, currencyCode, keyboardVisible, onInputFocus, onInputBlur, onShare }) {
  const styles = useThemedStyles(createStyles);
  const { colors } = useTheme();
  const { showToast } = useToast();
  const { clipboardValue, setClipboardValue, clipboardSource, setClipboardSource } = useRates();
  const { foreignAmount, bsAmount } = input;
  const [swapped, setSwapped] = useState(false);
  const [copiedForeign, setCopiedForeign] = useState(false);
  const [copiedBs, setCopiedBs] = useState(false);

  const [swapPos] = useState(() => new Animated.Value(0));
  const rowOffsetsRef = useRef({ foreign: null, bs: null });
  const [swapDistance, setSwapDistance] = useState(0);
  const measureRowOffset = (type, y) => {
    rowOffsetsRef.current[type] = y;
    const { foreign, bs } = rowOffsetsRef.current;
    if (foreign !== null && bs !== null) {
      const distance = Math.abs(bs - foreign);
      if (distance > 0 && distance !== swapDistance) setSwapDistance(distance);
    }
  };
  const animateSwap = (next) => {
    Animated.spring(swapPos, {
      toValue: next ? 1 : 0,
      useNativeDriver: true,
      damping: 20,
      stiffness: 190,
      mass: 0.9,
    }).start();
  };
  const toggleSwap = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    const nextCurrency = input.activeCurrency === 'foreign' ? 'bs' : 'foreign';
    input.selectCurrency(nextCurrency);
    const next = !swapped;
    setSwapped(next);
    animateSwap(next);
  };
  const swapIconRotate = swapPos.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '180deg'] });
  const foreignTranslateY = swapPos.interpolate({ inputRange: [0, 1], outputRange: [0, swapDistance] });
  const bsTranslateY = swapPos.interpolate({ inputRange: [0, 1], outputRange: [0, -swapDistance] });

  // Entrada escalonada: primero el panel de montos, luego los botones.
  const [enterPanel] = useState(() => new Animated.Value(0));
  const [enterActions] = useState(() => new Animated.Value(0));
  useEffect(() => {
    Animated.stagger(140, [
      Animated.timing(enterPanel, { toValue: 1, duration: 720, easing: EASE_OUT, useNativeDriver: true }),
      Animated.timing(enterActions, { toValue: 1, duration: 660, easing: EASE_OUT, useNativeDriver: true }),
    ]).start();
  }, [enterPanel, enterActions]);
  const enterStyle = (v, distance) => ({
    opacity: v,
    transform: [
      { translateY: v.interpolate({ inputRange: [0, 1], outputRange: [distance, 0] }) },
      { scale: v.interpolate({ inputRange: [0, 1], outputRange: [0.97, 1] }) },
    ],
  });

  const beginTyping = (type) => {
    // Volver a tocar el campo que ya se está escribiendo no reinicia el monto.
    if (!keyboardVisible || input.activeCurrency !== type) input.selectCurrency(type);
    onInputFocus?.();
  };

  // ── Copiar / pegar ─────────────────────────────────────────────────
  const copy = async (value, type) => {
    if (!value) return;
    await Clipboard.setStringAsync(value);
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    if (type === 'foreign') {
      setCopiedForeign(true);
      setTimeout(() => setCopiedForeign(false), 2000);
    } else {
      setCopiedBs(true);
      setTimeout(() => setCopiedBs(false), 2000);
    }
    setClipboardValue(value);
    setClipboardSource(`${id}-${type}`);
  };

  const paste = (type) => {
    if (!clipboardValue) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    input.setRawValue(type, clipboardValue);
    setClipboardValue(null);
    setClipboardSource(null);
    showToast('Monto pegado', 'success');
  };

  const reset = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    onInputBlur();
    if (swapped) {
      setSwapped(false);
      animateSwap(false);
    }
    input.reset();
  };

  const canPaste = (type) => clipboardValue && clipboardSource !== `${id}-${type}`;

  const inputRow = (type) => {
    const isForeign = type === 'foreign';
    const copied = isForeign ? copiedForeign : copiedBs;
    const amount = isForeign ? foreignAmount : bsAmount;
    const isActive = input.activeCurrency === type;
    return (
      <View style={styles.inputRow}>
        <Text style={[styles.currencyLabel, { color: colors.textSecondary }]}>{isForeign ? currencyCode : 'VES'}</Text>
        <CurrencyAmountInput
          value={amount}
          currency={isForeign ? currencyCode : 'VES'}
          color={colors.textPrimary}
          inactiveColor={color}
          active={isActive}
          showCursor={keyboardVisible && isActive}
          cursorColor={color}
          style={styles.inputContainer}
          onPress={() => beginTyping(type)}
        />
        {/* Íconos sueltos sin fondo; si está "pegar" al lado de "copiar",
            los separa una línea fina del mismo gris. */}
        <View style={styles.iconGroup}>
          {canPaste(type) && (
            <Reanimated.View entering={ICON_ENTER} exiting={ICON_EXIT} style={styles.iconGroup}>
              <Pressable
                style={({ pressed }) => [styles.iconBtn, pressed && styles.iconPressed]}
                onPress={() => paste(type)}
                hitSlop={6}
                accessibilityLabel="Pegar monto"
              >
                <ClipboardIcon size={18} color={colors.iconMuted} />
              </Pressable>
              <View style={[styles.iconSeparator, { backgroundColor: colors.iconMuted }]} />
            </Reanimated.View>
          )}
          <Pressable
            style={({ pressed }) => [styles.iconBtn, pressed && styles.iconPressed]}
            onPress={() => copy(isForeign ? foreignAmount : bsAmount, type)}
            hitSlop={6}
            accessibilityLabel="Copiar monto"
          >
            {copied ? (
              <Reanimated.View key="copied" entering={ICON_ENTER} exiting={ICON_EXIT}>
                <Check size={18} color={color} />
              </Reanimated.View>
            ) : (
              <Reanimated.View key="copy" entering={ICON_ENTER} exiting={ICON_EXIT}>
                <Copy size={18} color={colors.iconMuted} />
              </Reanimated.View>
            )}
          </Pressable>
        </View>
      </View>
    );
  };

  return (
    <Reanimated.View exiting={CALC_EXIT}>
      <Animated.View style={[styles.converterBox, { backgroundColor: colors.card }, enterStyle(enterPanel, 18)]}>
        <Animated.View
          onLayout={(e) => measureRowOffset('foreign', e.nativeEvent.layout.y)}
          style={{ zIndex: 1, transform: [{ translateY: foreignTranslateY }] }}
        >
          {inputRow('foreign')}
        </Animated.View>
        {/* El botón cambia la moneda fuente de la conversión. */}
        <View style={[styles.divider, { zIndex: 2 }]}>
          <Pressable
            onPress={toggleSwap}
            accessibilityRole="button"
            accessibilityLabel="Intercambiar monedas"
            style={[styles.swapBtn, { backgroundColor: colors.background, borderColor: colors.card }]}
          >
            <Animated.View style={{ transform: [{ rotate: swapIconRotate }] }}>
              <ArrowLeftRight color={colors.textPrimary} size={16} />
            </Animated.View>
          </Pressable>
        </View>
        <Animated.View
          onLayout={(e) => measureRowOffset('bs', e.nativeEvent.layout.y)}
          style={{ zIndex: 1, transform: [{ translateY: bsTranslateY }] }}
        >
          {inputRow('bs')}
        </Animated.View>
      </Animated.View>

      {/* Reiniciar (secundario, píldora blanca) + Compartir (CTA del color de la tasa). */}
      <Animated.View style={[styles.actionRow, enterStyle(enterActions, 12)]}>
        <PrimaryButton
          variant="secondary"
          label="Reiniciar"
          icon={<RotateCcw size={16} color={colors.textPrimary} />}
          onPress={reset}
          haptic={false}
        />
        <PrimaryButton
          accent={id}
          label="Compartir"
          icon={<Share2 size={16} color={colors.cta(id).text} />}
          onPress={onShare}
          haptic={false}
          style={styles.flex1}
        />
      </Animated.View>
    </Reanimated.View>
  );
}

const createStyles = (colors) => StyleSheet.create({
  // Fila dentro del bloque de tasas (sin fondo propio; lo pone el contenedor).
  // Fila suelta sobre el fondo (el padding lateral lo pone la pantalla).
  row: {
    paddingHorizontal: SPACE.xxs,
    paddingVertical: SPACE.lg,
  },
  header: { flexDirection: 'row', alignItems: 'center', marginBottom: SPACE.sm },
  headerLeft: { flexDirection: 'row', alignItems: 'center', flex: 1 },
  headerStacked: { flexDirection: 'column', alignItems: 'flex-start' },
  titleRow: { flexDirection: 'row', alignItems: 'center' },
  headerBtn: { width: 34, height: 34, alignItems: 'center', justifyContent: 'center' },
  iconContainer: { marginRight: SPACE.xs },
  title: { fontSize: 13, fontWeight: '500', textTransform: 'uppercase', letterSpacing: 1.2 },
  titleSeparator: { width: 1, height: 18, marginHorizontal: SPACE.sm },
  cardSeparator: { position: 'absolute', top: 0, left: 0, right: 0, height: 1 },
  // Fila con la tasa + botón Calcular (sin fondo).
  ratePill: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: SPACE.xxs,
    gap: SPACE.sm,
  },
  pillRate: { flex: 1, flexDirection: 'row', alignItems: 'flex-end' },
  pillRateText: { flexShrink: 1, fontSize: 38, fontWeight: '500', letterSpacing: -1, lineHeight: 46 },
  pillSuffixCol: { marginLeft: 4, marginBottom: 7 },
  pillSuffix: { fontSize: 18, fontWeight: '500' },
  pillTomorrow: { fontSize: 10, fontWeight: '700', letterSpacing: 0.4, textTransform: 'uppercase' },
  // Mismo alto que la fila con monto (lineHeight 46 + botón de 42) para que no salte.
  unavailableText: { fontSize: 22, fontWeight: '500', lineHeight: 46 },
  // Calculadora.
  converterBox: { borderRadius: 28, padding: SPACE.md, marginTop: SPACE.sm },
  inputRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: SPACE.xs, gap: SPACE.xs },
  currencyLabel: { fontSize: 14, fontWeight: '800', letterSpacing: 0.5, width: 48 },
  inputContainer: { flex: 1 },
  iconGroup: { flexDirection: 'row', alignItems: 'center' },
  iconBtn: { padding: 8 },
  iconPressed: { opacity: 0.5 },
  iconSeparator: { width: 1, height: 20, marginHorizontal: 4, opacity: 0.5 },
  divider: {
    height: 1,
    backgroundColor: colors.tint(0.05),
    marginVertical: SPACE.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  swapBtn: { padding: 8, borderRadius: 20, borderWidth: 1 },
  actionRow: { flexDirection: 'row', alignItems: 'center', marginTop: SPACE.sm, gap: SPACE.sm },
  flex1: { flex: 1 },
});
