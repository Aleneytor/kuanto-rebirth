/**
 * Botón de Kuanto en forma de píldora.
 *
 * variant="primary" (CTA): degradado del color de la tasa (`accent`), sombra
 *   paralela suave y sombra interna blanca arriba.
 * variant="secondary": píldora del color de tarjeta, sin sombras.
 *
 * Solo mientras el dedo está encima, la sombra interna pasa a oscura y se
 * quita la paralela, y el botón se encoge con un resorte suave, para que se
 * sienta hundido. Al soltar vuelve todo a su estado normal. Usa
 * backgroundImage/boxShadow nativos (Nueva Arquitectura), sin librerías de
 * degradado.
 *
 * Modo controlado (`pressed`): un contenedor más grande recibe el toque (p.
 * ej. toda la píldora de la tasa) y el botón solo refleja el estado
 * presionado; en ese modo no captura toques propios.
 */
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, { ReduceMotion, useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import * as Haptics from 'expo-haptics';
import { Text } from './AppText';
import { useTheme } from '../theme/ThemeContext';
import { ctaShadow } from '../theme/performance';

const PRESS_SCALE = 0.95;
const PRESS_SPRING = { damping: 16, stiffness: 320, mass: 0.6, reduceMotion: ReduceMotion.System };
const RELEASE_SPRING = { damping: 12, stiffness: 260, mass: 0.6, reduceMotion: ReduceMotion.System };

export default function PrimaryButton({
  label,
  icon,
  onPress,
  variant = 'primary',
  // Tasa cuyo color usa el CTA: 'usd' (verde), 'eur' (azul), 'parallel' (amarillo).
  accent = 'usd',
  style,
  textStyle,
  haptic = true,
  pressed: pressedProp,
}) {
  const { colors, liteMode } = useTheme();
  const controlled = pressedProp !== undefined;
  const [ownPressed, setOwnPressed] = useState(false);
  const pressed = controlled ? pressedProp : ownPressed;
  const scale = useSharedValue(1);
  const scaleStyle = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));

  // Encoge/rebota cada vez que cambia el estado presionado (propio o externo).
  useEffect(() => {
    scale.set(pressed ? withSpring(PRESS_SCALE, PRESS_SPRING) : withSpring(1, RELEASE_SPRING));
  }, [pressed, scale]);

  const primary = variant === 'primary';
  const cta = colors.cta(accent);
  let surface;
  if (primary) {
    surface = {
      backgroundColor: cta.fill, // respaldo por si el degradado no se pinta
      backgroundImage: cta.gradient,
      ...ctaShadow(cta, pressed, liteMode),
    };
  } else {
    surface = { backgroundColor: colors.card, ...(liteMode || !pressed ? null : { boxShadow: colors.secondaryShadowPressed }) };
  }

  const content = (
    <View style={styles.content}>
      {icon}
      <Text style={[styles.label, { color: primary ? cta.text : colors.textPrimary }, textStyle]}>{label}</Text>
    </View>
  );
  if (controlled) {
    return (
      <Animated.View style={[styles.button, surface, scaleStyle, style]} pointerEvents="none">
        {content}
      </Animated.View>
    );
  }
  return (
    <Animated.View style={[scaleStyle, style]}>
      <Pressable
        accessibilityRole="button"
        onPressIn={() => setOwnPressed(true)}
        onPressOut={() => setOwnPressed(false)}
        onPress={(e) => {
          if (haptic) Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
          onPress && onPress(e);
        }}
        style={[styles.button, surface]}
      >
        {content}
      </Pressable>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  button: {
    height: 42,
    paddingHorizontal: 20,
    borderRadius: 100,
    alignItems: 'center',
    justifyContent: 'center',
  },
  content: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  label: { fontSize: 15, fontWeight: '500' },
});
