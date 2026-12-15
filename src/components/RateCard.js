/**
 * Tarjeta de tasa + calculadora (portada de components/RateCard de la web).
 *
 * LÓGICA DE CONVERSIÓN:
 *  - Los dígitos forman la parte entera; la coma inicia los decimales.
 *  - Divisa → Bs: monto * tasa.   Bs → Divisa: monto / tasa.
 *  - Si el usuario elige "próxima tasa" (globalUseTomorrow), las tarjetas
 *    USD/EUR calculan con la tasa siguiente publicada por el BCV.
 *  - Copiar un monto lo guarda en el "portapapeles interno" para pegarlo en
 *    otra tarjeta (y también en el portapapeles del sistema).
 *  - Compartir: si hay datos de pago guardados, primero se pregunta cuáles
 *    adjuntar.
 *
 * Diseño: cabecera (ícono · título | badge · compartir) + píldora con la
 * tasa y el botón "Calcular" del color de cada tasa (ver colors.cta).
 */
import { useEffect, useRef, useState } from 'react';
import { Animated, Pressable, StyleSheet, View } from 'react-native';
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
import FloatingNumericKeyboard from './keyboard/FloatingNumericKeyboard';
import useCurrencyInput from '../hooks/useCurrencyInput';
import PaymentSelectorModal from './PaymentSelectorModal';
import RateBadge from './RateBadge';
import PrimaryButton from './PrimaryButton';
import { useTheme, useThemedStyles } from '../theme/ThemeContext';
import { useToast } from '../context/ToastContext';
import { useRates } from '../context/RateContext';
import { usePayment } from '../context/PaymentContext';
import { formatCurrency } from '../utils/formatCurrency';
import { getVenezuelaTomorrow, weekdayName } from '../utils/dates';
import { buildRateShareText } from '../utils/shareTexts';
import { shareText } from '../services/appActions';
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

const ICON_ENTER = new Keyframe({
  0: { opacity: 0 },
  100: { opacity: 1 },
}).duration(240).reduceMotion(ReduceMotion.System);
const ICON_EXIT = new Keyframe({
  0: { opacity: 1 },
  100: { opacity: 0 },
}).duration(210).reduceMotion(ReduceMotion.System);
async function shareOrCopy(text, showToast) {
  const ok = await shareText(text);
  if (!ok) {
    await Clipboard.setStringAsync(text);
    showToast('Tasa Copiada al Portapapeles', 'success');
  }
}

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
}) {
  const styles = useThemedStyles(createStyles);
  const { colors } = useTheme();
  const { showToast } = useToast();
  const [pillPressed, setPillPressed] = useState(false);

  const hasNext = !!nextRate && (id === 'usd' || id === 'eur');
  const usingNext = globalUseTomorrow && hasNext;
  const activeRate = usingNext ? nextRate : rate;
  // Diferencia en Bs contra la tasa anterior. Si viene de una caché vieja
  // (sin changeBs) se deduce del %: anterior = tasa / (1 + %/100).
  const changeInBs =
    typeof changeBs === 'number' && changeBs !== 0 ? changeBs : rate - rate / (1 + (change || 0) / 100);

  // Compartir con la tarjeta cerrada: solo la tasa.
  const shareCollapsed = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    shareOrCopy(
      buildRateShareText({ id, title, rate: activeRate, change, nextRate, isExpanded: false }),
      showToast
    );
  };

  // La animación de apertura/cierre la configuran las transiciones de
  // Reanimated (CARD_LAYOUT en la pantalla + entrada/salida de la calculadora).
  const toggle = () => onPress && onPress();

  const hasBadge = (change !== undefined && change !== 0) || !!lastUpdated;

  // Cabecera: ícono · título | badge (cambio ↔ actualizado) · compartir.
  // Debajo, una píldora con la tasa y el botón "Calcular" (CTA del color de
  // la tasa), que pasa a "Cerrar" mientras la calculadora está abierta.
  return (
    <View style={styles.row}>
      {/* Separador difuminado hacia los lados (no en la primera tarjeta). */}
      {showDivider && <View style={[styles.cardSeparator, { backgroundImage: colors.fadeLine }]} />}
      <View style={styles.header}>
        <View style={styles.headerLeft}>
          <View style={styles.iconContainer}>{icon}</View>
          <Text style={[styles.title, { color: colors.textPrimary }]}>{CARD_TITLES[id] ?? title}</Text>
          {hasBadge && <View style={[styles.titleSeparator, { backgroundColor: colors.tint(0.2) }]} />}
          <RateBadge variant="inline" color={color} change={change} changeInBs={changeInBs} lastUpdated={lastUpdated} />
        </View>
        <Pressable onPress={shareCollapsed} hitSlop={10} style={styles.headerBtn} accessibilityLabel="Compartir tasa">
          <Share2 size={15} color={colors.textPrimary} strokeWidth={2.2} />
        </Pressable>
      </View>

      {/* Monto + botón sin fondo. Toda la fila es el botón "Calcular": al
          tocar cualquier parte, el botón se hunde como si lo tocaras directamente. */}
      <Pressable
        onPress={toggle}
        onPressIn={() => setPillPressed(true)}
        onPressOut={() => setPillPressed(false)}
        accessibilityRole="button"
        accessibilityLabel={isExpanded ? 'Cerrar calculadora' : 'Abrir calculadora'}
        style={styles.ratePill}
      >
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
      </Pressable>

      {/* Se monta al expandir → empieza siempre en 1,00 */}
      {isExpanded && (
        <Calculator
          id={id}
          title={title}
          color={color}
          activeRate={activeRate}
          change={change}
          nextRate={nextRate}
          usingNext={usingNext}
          nextRawDate={nextRawDate}
          onInputFocus={onCalculatorFocus}
          onInputBlur={onCalculatorBlur}
        />
      )}
    </View>
  );
}

function Calculator({ id, title, color, activeRate, change, nextRate, usingNext, nextRawDate, onInputFocus, onInputBlur }) {
  const styles = useThemedStyles(createStyles);
  const { colors } = useTheme();
  const { showToast } = useToast();
  const { clipboardValue, setClipboardValue, clipboardSource, setClipboardSource } = useRates();
  const { paymentMethods } = usePayment();

  const input = useCurrencyInput(activeRate);
  const { foreignAmount, bsAmount } = input;
  const [editingType, setEditingType] = useState(null);
  const [keyboardVisible, setKeyboardVisible] = useState(false);
  const keyboardOpenRef = useRef(false);
  const keyboardCurrencyRef = useRef(null);
  const hasStartedEditing = useRef(false);
  const [swapped, setSwapped] = useState(false);
  const [copiedForeign, setCopiedForeign] = useState(false);
  const [copiedBs, setCopiedBs] = useState(false);
  const [showSelector, setShowSelector] = useState(false);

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
    keyboardCurrencyRef.current = nextCurrency;
    setEditingType(nextCurrency);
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

  const currencyCode = id === 'parallel' ? 'USDT' : id.toUpperCase();

  const onForeignChange = (text, preferDecimalPoint = false) => {
    hasStartedEditing.current = true;
    input.setRawValue('foreign', text, preferDecimalPoint);
  };
  const onBsChange = (text, preferDecimalPoint = false) => {
    hasStartedEditing.current = true;
    input.setRawValue('bs', text, preferDecimalPoint);
  };
  const beginTyping = (type) => {
    if (keyboardOpenRef.current && keyboardCurrencyRef.current === type) return;
    keyboardOpenRef.current = true;
    keyboardCurrencyRef.current = type;
    onInputFocus?.();
    if (!hasStartedEditing.current) {
      hasStartedEditing.current = true;
      input.setRawValue(type, '');
    } else {
      input.selectCurrency(type);
    }
    setEditingType(type);
    setKeyboardVisible(true);
  };
  const pressKey = (key) => {
    hasStartedEditing.current = true;
    input.pressKey(key);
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
    setEditingType(type);
    if (type === 'foreign') onForeignChange(clipboardValue);
    else onBsChange(clipboardValue);
    setClipboardValue(null);
    setClipboardSource(null);
    showToast('Monto pegado', 'success');
  };

  const reset = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    hasStartedEditing.current = false;
    setEditingType(null);
    setKeyboardVisible(false);
    keyboardOpenRef.current = false;
    keyboardCurrencyRef.current = null;
    if (swapped) {
      setSwapped(false);
      animateSwap(false);
    }
    onInputBlur?.();
    input.reset();
  };

  // ── Compartir ──────────────────────────────────────────────────────
  const doShare = (paymentMethod = null) =>
    shareOrCopy(
      buildRateShareText({
        id,
        title,
        rate: activeRate,
        change,
        nextRate,
        isExpanded: true,
        foreignAmount,
        bsAmount,
        usingNextRate: usingNext,
        nextDayLabel: nextDayLabel(nextRawDate),
        nextRawDate,
        paymentMethod,
      }),
      showToast
    );

  const onShare = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    if (paymentMethods.length > 0) setShowSelector(true);
    else doShare(null);
  };

  const canPaste = (type) => clipboardValue && clipboardSource !== `${id}-${type}`;

  const inputRow = (type) => {
    const isForeign = type === 'foreign';
    const copied = isForeign ? copiedForeign : copiedBs;
    const amount = isForeign ? foreignAmount : bsAmount;
    const isActive = (editingType ?? 'foreign') === type;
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
    // onStartShouldSetResponder evita que tocar la calculadora cierre la tarjeta
    <Reanimated.View exiting={CALC_EXIT} onStartShouldSetResponder={() => true}>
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

      <FloatingNumericKeyboard visible={keyboardVisible} accent={id}
        onKey={pressKey} onClose={() => { keyboardOpenRef.current = false; keyboardCurrencyRef.current = null; setKeyboardVisible(false); onInputBlur?.(); }} />

      <PaymentSelectorModal isVisible={showSelector} onClose={() => setShowSelector(false)} onSelect={doShare} />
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
