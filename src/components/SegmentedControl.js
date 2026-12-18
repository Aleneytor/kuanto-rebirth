import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, {
  interpolateColor,
  Easing,
  ReduceMotion,
  useAnimatedStyle,
  useSharedValue,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { useTheme, useThemedStyles } from '../theme/ThemeContext';
import { fontFamilyForWeight } from '../theme/fonts';
import { softShadow } from '../theme/performance';

const PILL_SHADOW = '0px 1px 3px rgba(0, 0, 0, 0.12)';

const TAB_SPRING = { damping: 16, stiffness: 180, mass: 0.8, reduceMotion: ReduceMotion.System };

function SegmentItem({ label, active, activeColor, idleColor, onPress, motion, fontWeight }) {
  const styles = useThemedStyles(createStyles);
  const progress = useSharedValue(active ? 1 : 0);

  useEffect(() => {
    progress.set(withTiming(active ? 1 : 0, { duration: motion === 'quick' ? 140 : 240, reduceMotion: ReduceMotion.System }));
  }, [active, motion, progress]);

  const textStyle = useAnimatedStyle(() => ({
    color: interpolateColor(progress.value, [0, 1], [idleColor, activeColor]),
    transform: [{ scale: 0.94 + progress.value * 0.06 }],
  }));

  return (
    <Pressable onPress={onPress} style={styles.item}>
      <Animated.Text style={[styles.text, { fontFamily: fontFamilyForWeight(fontWeight), fontWeight }, textStyle]}>{label}</Animated.Text>
    </Pressable>
  );
}

/** El selector animado que se usa en los filtros de la gráfica y sus vistas relacionadas. */
export default function SegmentedControl({ options, value, onChange, motion = 'spring', fontWeight = '600' }) {
  const styles = useThemedStyles(createStyles);
  const { colors, liteMode } = useTheme();
  const [rowWidth, setRowWidth] = useState(0);
  const index = Math.max(0, options.findIndex((option) => option.id === value));
  const position = useSharedValue(index);
  const squash = useSharedValue(1);

  useEffect(() => {
    if (motion === 'quick') {
      position.set(
        withTiming(index, {
          duration: 160,
          easing: Easing.out(Easing.cubic),
          reduceMotion: ReduceMotion.System,
        })
      );
      squash.set(withTiming(1, { duration: 120, reduceMotion: ReduceMotion.System }));
      return;
    }
    if (motion === 'gentle') {
      position.set(
        withTiming(index, {
          duration: 260,
          easing: Easing.inOut(Easing.cubic),
          reduceMotion: ReduceMotion.System,
        })
      );
      squash.set(withTiming(1, { duration: 180, reduceMotion: ReduceMotion.System }));
      return;
    }
    position.set(withSpring(index, TAB_SPRING));
    squash.set(
      withSequence(
        withTiming(1.12, { duration: 110, reduceMotion: ReduceMotion.System }),
        withSpring(1, { damping: 10, stiffness: 220, reduceMotion: ReduceMotion.System })
      )
    );
  }, [index, motion, position, squash]);

  const itemWidth = (rowWidth - 10) / options.length;
  const pillStyle = useAnimatedStyle(() => ({
    width: itemWidth,
    transform: [{ translateX: 5 + position.value * itemWidth }, { scaleX: squash.value }],
  }));

  return (
    <View style={styles.container} onLayout={(event) => setRowWidth(event.nativeEvent.layout.width)}>
      {rowWidth > 0 && <Animated.View style={[styles.pill, softShadow(PILL_SHADOW, liteMode), pillStyle]} />}
      {options.map((option, optionIndex) => (
        <SegmentItem
          key={option.id}
          label={option.label}
          active={optionIndex === index}
          activeColor={colors.textPrimary}
          idleColor={colors.textSecondary}
          onPress={() => optionIndex !== index && onChange(option.id)}
          motion={motion}
          fontWeight={fontWeight}
        />
      ))}
    </View>
  );
}

const createStyles = (colors) =>
  StyleSheet.create({
    container: {
      flexDirection: 'row',
      backgroundColor: colors.scheme === 'dark' ? colors.tint(0.1) : colors.tint(0.05),
      borderRadius: 100,
      padding: 5,
    },
    item: { flex: 1, paddingVertical: 12, alignItems: 'center', borderRadius: 100 },
    pill: {
      position: 'absolute',
      top: 5,
      bottom: 5,
      left: 0,
      borderRadius: 100,
      backgroundColor: colors.scheme === 'dark' ? colors.tint(0.18) : colors.card,
    },
    text: { fontSize: 14, fontWeight: '600' },
  });
