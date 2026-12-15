import { memo, useEffect, useMemo } from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import Animated, {
  Easing, Keyframe, LinearTransition, ReduceMotion,
  cancelAnimation, useAnimatedStyle, useSharedValue, withRepeat, withSequence, withTiming,
} from 'react-native-reanimated';
import { Text } from '../AppText';
import { FINTECH_ANIMATION_CONFIG } from '../../constants/currencyAnimation';
import { localeSeparators } from '../../utils/currencyInput';
import { FONTS } from '../../theme/fonts';

function monetaryCharacters(value, decimalSeparator) {
  const text = value || '';
  const decimalAt = text.lastIndexOf(decimalSeparator);
  let integerPosition = 0;
  let separatorPosition = 0;
  const result = [];
  for (let i = text.length - 1; i >= 0; i -= 1) {
    const character = text[i];
    let key;
    if (/\d/.test(character)) {
      key = decimalAt >= 0 && i > decimalAt ? `fraction-${i - decimalAt - 1}` : `integer-${integerPosition++}`;
    } else if (i === decimalAt) {
      key = 'decimal';
    } else {
      key = `group-${separatorPosition++}`;
    }
    result.unshift({ character, key: `${key}-${character}` });
  }
  return result;
}

function BlinkingCursor({ color, height }) {
  const opacity = useSharedValue(1);
  useEffect(() => {
    opacity.value = withRepeat(
      withSequence(
        withTiming(1, { duration: 480, reduceMotion: ReduceMotion.System }),
        withTiming(0, { duration: 480, reduceMotion: ReduceMotion.System }),
      ),
      -1,
      false,
    );
    return () => cancelAnimation(opacity);
  }, [opacity]);
  const animatedStyle = useAnimatedStyle(() => ({ opacity: opacity.value }));
  return <Animated.View style={[styles.cursor, { backgroundColor: color, height }, animatedStyle]} />;
}

function AnimatedCurrencyAmount({
  value, currency, locale = 'es-VE', duration = FINTECH_ANIMATION_CONFIG.duration,
  blur = FINTECH_ANIMATION_CONFIG.blur, translateYRatio = FINTECH_ANIMATION_CONFIG.translateYRatio,
  rolling = true, fade = true, gaussianBlur = true, decimals = 3, align = 'left',
  fontFamily = FONTS.medium, color, size = 26, showCursor = false, cursorColor, animated = true, accessible = true, style,
}) {
  const displayValue = useMemo(() => typeof value === 'number'
    ? new Intl.NumberFormat(locale, { minimumFractionDigits: decimals, maximumFractionDigits: decimals }).format(value)
    : String(value ?? ''), [value, locale, decimals]);
  const decimalSeparator = useMemo(() => localeSeparators(locale).decimal, [locale]);
  const characters = useMemo(() => monetaryCharacters(displayValue, decimalSeparator), [displayValue, decimalSeparator]);
  const canBlur = gaussianBlur && Platform.OS === 'android' && Number(Platform.Version) >= 31;
  const offset = rolling ? size * 1.25 * translateYRatio : 0;
  const entrance = useMemo(() => new Keyframe({
    0: { opacity: fade ? 0 : 1, transform: [{ translateY: offset }], ...(canBlur ? { filter: [{ blur }] } : {}) },
    100: { opacity: 1, transform: [{ translateY: 0 }], ...(canBlur ? { filter: [{ blur: 0 }] } : {}), easing: Easing.bezier(0.2, 0.75, 0.3, 1) },
  }).duration(duration).reduceMotion(ReduceMotion.System), [blur, canBlur, duration, fade, offset]);
  const exit = useMemo(() => new Keyframe({
    0: { opacity: 1, transform: [{ translateY: 0 }], ...(canBlur ? { filter: [{ blur: 0 }] } : {}) },
    100: { opacity: fade ? 0 : 1, transform: [{ translateY: -offset }], ...(canBlur ? { filter: [{ blur }] } : {}), easing: Easing.bezier(0.2, 0.75, 0.3, 1) },
  }).duration(duration).reduceMotion(ReduceMotion.System), [blur, canBlur, duration, fade, offset]);
  const layout = useMemo(() => LinearTransition.duration(duration).reduceMotion(ReduceMotion.System), [duration]);
  return (
    <View style={[styles.row, { minHeight: size * 1.25, justifyContent: align === 'left' ? 'flex-start' : align === 'center' ? 'center' : 'flex-end' }, style]}
      accessible={accessible} accessibilityRole="text" accessibilityLabel={`${displayValue || 'vacío'} ${currency || ''}`}>
      {characters.map(({ character, key }) => (
        <Animated.View key={key} layout={animated ? layout : undefined}
          entering={animated ? entrance : undefined}
          exiting={animated ? exit : undefined}
          style={canBlur ? { paddingHorizontal: blur, marginHorizontal: -blur } : undefined}
          accessible={false} importantForAccessibility="no-hide-descendants">
          <Text style={[styles.digit, { color, fontSize: size, lineHeight: size * 1.25, fontFamily }]}>{character}</Text>
        </Animated.View>
      ))}
      {showCursor && (
        <Animated.View layout={animated ? layout : undefined} accessible={false}>
          <BlinkingCursor color={cursorColor || color} height={Math.round(size * 1.05)} />
        </Animated.View>
      )}
    </View>
  );
}

export default memo(AnimatedCurrencyAmount);

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', overflow: 'hidden' },
  digit: { includeFontPadding: false },
  cursor: { width: 2, borderRadius: 1, marginLeft: 1 },
});
