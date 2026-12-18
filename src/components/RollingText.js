/**
 * Texto que aparece como los rodillos de una máquina tragaperras (portado de
 * RollingAmount de Juntos): cada dígito gira desde 0, los rodillos se
 * detienen de izquierda a derecha y cada uno se pasa un poco y rebota hasta
 * asentarse. Si cambia el valor sin cambiar `spinKey`, cada dígito avanza
 * hasta el nuevo como un cuentakilómetros. Los caracteres que no son dígitos
 * se muestran fijos. Con movimiento reducido o en modo ligero (gama baja: cada
 * dígito son 11 textos animados) se muestra el texto directamente.
 */
import { useEffect, useMemo, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  ReduceMotion,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { Text } from './AppText';
import { ROLLING } from '../theme/motion';
import { useTheme } from '../theme/ThemeContext';

/** Tira de cada rodillo: 0–9 y un 0 final para cerrar la vuelta sin salto. */
const REEL_DIGITS = ['0', '1', '2', '3', '4', '5', '6', '7', '8', '9', '0'];
/** Margen lateral para que un dígito ancho no se recorte al pasar. */
const REEL_BLEED = 8;

const isDigit = (c) => c >= '0' && c <= '9';
const wrapDigit = (v) => ((v % 10) + 10) % 10;

export default function RollingText({ value, spinKey = 0, textStyle, style }) {
  const reduceMotion = useReducedMotion();
  const { liteMode } = useTheme();
  const characters = useMemo(() => Array.from(value || ''), [value]);
  const digitCount = characters.filter(isDigit).length;

  if (reduceMotion || liteMode) {
    return (
      <Text numberOfLines={1} style={[textStyle, style]}>
        {value}
      </Text>
    );
  }

  let digitOrder = 0;
  return (
    <View style={[styles.row, style]} accessible accessibilityLabel={value}>
      {characters.map((character, index) => {
        // Se identifican desde la derecha: las unidades siguen siendo el mismo
        // rodillo aunque el texto gane o pierda caracteres.
        const slot = characters.length - 1 - index;
        if (!isDigit(character)) {
          return (
            <Text key={`static-${slot}`} style={textStyle}>
              {character}
            </Text>
          );
        }
        const order = digitOrder;
        digitOrder += 1;
        return (
          <DigitReel
            key={`digit-${slot}`}
            digit={Number(character)}
            digitCount={digitCount}
            order={order}
            spinKey={spinKey}
            textStyle={textStyle}
          />
        );
      })}
    </View>
  );
}

function DigitReel({ digit, digitCount, order, spinKey, textStyle }) {
  const [digitHeight, setDigitHeight] = useState(0);
  /** Posición del rodillo en dígitos; crece sin límite y se pliega a 0–9. */
  const position = useSharedValue(0);
  const spinFrom = useSharedValue(0);
  const spinTo = useSharedValue(0);
  const lastSpinKey = useRef(null);

  useEffect(() => {
    const isFullSpin = lastSpinKey.current !== spinKey;
    lastSpinKey.current = spinKey;

    const start = isFullSpin ? 0 : wrapDigit(position.value);
    const stepsToDigit = wrapDigit(digit - start);
    if (!isFullSpin && stepsToDigit < 0.01) return;

    // Los rodillos de la derecha dan más vueltas y paran después.
    const spins = isFullSpin ? Math.min(ROLLING.minSpins + order, ROLLING.maxSpins) : 0;
    const target = start + stepsToDigit + spins * 10;

    position.value = start;
    spinFrom.value = start;
    spinTo.value = target;

    const settle = withSpring(target, { ...ROLLING.settleSpring, reduceMotion: ReduceMotion.System });

    position.value = isFullSpin
      ? withSequence(
          withTiming(target + ROLLING.overshoot, {
            duration: ROLLING.spinDuration + order * ROLLING.spinStagger,
            easing: ROLLING.spinEasing,
            reduceMotion: ReduceMotion.System,
          }),
          settle
        )
      : withDelay(
          // En un cambio, el dígito de menor peso se mueve primero.
          (digitCount - 1 - order) * ROLLING.updateStagger,
          withTiming(target, {
            duration: ROLLING.updateDuration,
            easing: ROLLING.updateEasing,
            reduceMotion: ReduceMotion.System,
          }),
          ReduceMotion.System
        );
  }, [digit, digitCount, order, position, spinFrom, spinKey, spinTo]);

  const stripStyle = useAnimatedStyle(() => {
    const distance = spinTo.value - spinFrom.value;
    const progress =
      distance > 0 ? Math.min(Math.max((position.value - spinFrom.value) / distance, 0), 1) : 1;
    // Intensidad aproximada de la velocidad: atenúa el dígito como un
    // desenfoque de movimiento.
    const speed = Math.min(progress * 4, 1) * (1 - progress) ** 2;
    const wrapped = ((position.value % 10) + 10) % 10;
    return {
      opacity: 1 - 0.55 * speed,
      transform: [{ translateY: -wrapped * digitHeight }],
    };
  }, [digitHeight]);

  return (
    <View onLayout={(e) => setDigitHeight(e.nativeEvent.layout.height)} style={styles.reel}>
      {/* Reserva el ancho y alto del dígito final. */}
      <Text style={[textStyle, styles.reelSizer]}>{String(digit)}</Text>
      <View style={styles.reelWindow}>
        <Animated.View style={[styles.strip, stripStyle]}>
          {REEL_DIGITS.map((d, i) => (
            <Text key={i} style={[textStyle, styles.reelDigit, { height: digitHeight }]}>
              {d}
            </Text>
          ))}
        </Animated.View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center' },
  reel: { flexShrink: 0 },
  reelSizer: { opacity: 0 },
  reelWindow: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    left: -REEL_BLEED,
    right: -REEL_BLEED,
    overflow: 'hidden',
  },
  strip: { position: 'absolute', top: 0, left: 0, right: 0 },
  reelDigit: { textAlign: 'center' },
});
