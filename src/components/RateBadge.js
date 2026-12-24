/**
 * Badge de la tarjeta de tasa. Rota cada pocos segundos entre:
 *   1. % de cambio contra la tasa anterior
 *   2. Diferencia en Bs contra la tasa anterior
 *   3. "Actualizado" y, debajo, cuándo se actualizó
 * Si no hay cambio que mostrar, solo queda la hora de actualización.
 *
 * En modo ligero (theme/performance.js) el cambio es un fundido corto, sin
 * rodillos, rebote ni reacomodo animado del ancho.
 */
import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  LinearTransition,
  ReduceMotion,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { ClockCheck, TrendingDown, TrendingUp } from 'lucide-react-native';
import { Text } from './AppText';
import RollingText from './RollingText';
import { useTheme } from '../theme/ThemeContext';
import { formatCurrency, formatPercent } from '../utils/formatCurrency';
import { SPACE } from '../theme/spacing';

const CYCLE_MS = 5500;
const BADGE_LAYOUT = LinearTransition.springify().damping(20).stiffness(200).reduceMotion(ReduceMotion.System);

/**
 * variant="pill"   → badge con fondo (tarjetas EUR/USDT).
 * variant="inline" → texto oscuro sin fondo, para la cabecera de la tarjeta
 *                    rediseñada (al lado del título, tras el separador).
 */
export default function RateBadge({ color, change, changeInBs, lastUpdated, variant = 'pill' }) {
  const inline = variant === 'inline';
  const { colors, liteMode } = useTheme();
  const hasChange = change !== undefined && change !== 0;
  const modes = [...(hasChange ? ['pct', 'bs'] : []), ...(lastUpdated ? ['updated'] : [])];
  const modeCount = modes.length;

  const [step, setStep] = useState(0);
  useEffect(() => {
    if (modeCount < 2) return;
    const t = setInterval(() => setStep((s) => s + 1), CYCLE_MS);
    return () => clearInterval(t);
  }, [modeCount]);

  if (modeCount === 0) return null;

  const mode = modes[step % modeCount];
  const isUp = change > 0;
  const sign = isUp ? '+' : '−';
  const textColor = inline ? colors.textPrimary : colors.badgeText(color);
  const iconColor = inline ? colors.textPrimary : color;
  const valueStyle = [inline ? styles.inlineValueText : styles.valueText, { color: textColor }];

  let content;
  if (mode === 'updated' && inline) {
    content = (
      <View style={styles.changeRow}>
        <ClockCheck size={16} color={iconColor} strokeWidth={2.2} />
        <RollingText value={lastUpdated} textStyle={valueStyle} />
      </View>
    );
  } else if (mode === 'updated') {
    content = (
      <View style={styles.updatedCol}>
        <Text style={[styles.updatedLabel, { color: textColor }]}>Actualizado</Text>
        <RollingText value={lastUpdated} textStyle={[styles.updatedValue, { color: textColor }]} />
      </View>
    );
  } else {
    const value =
      mode === 'bs'
        ? `${sign}${formatCurrency(Math.abs(changeInBs))} Bs`
        : `${sign}${formatPercent(Math.abs(change))}`;
    content = (
      <View style={styles.changeRow}>
        {isUp ? (
          <TrendingUp size={inline ? 16 : 14} color={iconColor} />
        ) : (
          <TrendingDown size={inline ? 16 : 14} color={iconColor} />
        )}
        <RollingText value={value} textStyle={valueStyle} />
      </View>
    );
  }

  return (
    <Animated.View
      layout={liteMode ? undefined : BADGE_LAYOUT}
      style={inline ? styles.inline : [styles.badge, colors.badge(color)]}
    >
      <SlotEnter key={step} lite={liteMode}>
        {content}
      </SlotEnter>
    </Animated.View>
  );
}

/** Entrada desde abajo con un leve rebote, como un rodillo que cae. */
function SlotEnter({ children, lite }) {
  const enter = useSharedValue(0);
  const fade = useSharedValue(0);
  useEffect(() => {
    if (lite) {
      enter.value = 1;
    } else {
      enter.value = withSpring(1, { damping: 14, stiffness: 180, mass: 0.7, reduceMotion: ReduceMotion.System });
    }
    fade.value = withTiming(1, { duration: lite ? 180 : 220, reduceMotion: ReduceMotion.System });
  }, [enter, fade, lite]);
  const style = useAnimatedStyle(() => ({
    opacity: fade.value,
    transform: [{ translateY: (1 - enter.value) * 10 }],
  }));
  return <Animated.View style={style}>{children}</Animated.View>;
}

const styles = StyleSheet.create({
  badge: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 100,
    marginBottom: SPACE.xs,
    minWidth: 96,
  },
  inline: { justifyContent: 'center', alignItems: 'flex-start', minHeight: 30 },
  changeRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  valueText: { fontSize: 13, fontWeight: '500' },
  inlineValueText: { fontSize: 14, fontWeight: '500' },
  updatedCol: { alignItems: 'center' },
  updatedLabel: { fontSize: 10, fontWeight: '700', opacity: 0.7, letterSpacing: 0.3 },
  updatedValue: { fontSize: 12, fontWeight: '600' },
});
