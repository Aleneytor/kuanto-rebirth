import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import * as Haptics from 'expo-haptics';
import Animated, { FadeInLeft, FadeInRight, ReduceMotion, useAnimatedStyle, useSharedValue, withSequence, withSpring, withTiming } from 'react-native-reanimated';
import { ChevronLeft, ChevronRight } from 'lucide-react-native';
import { useTheme, useThemedStyles } from '../theme/ThemeContext';
import { FONTS } from '../theme/fonts';
import { SPACE } from '../theme/spacing';

/** Navegador animado compartido para periodos y meses. */
export default function PeriodNavigator({ label, canGoBack = true, canGoForward, onBack, onForward }) {
  const styles = useThemedStyles(createStyles);
  const { colors } = useTheme();
  const [direction, setDirection] = useState(0);

  const go = (dir, fn) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setDirection(dir);
    fn();
  };

  const entering = (direction < 0 ? FadeInLeft : FadeInRight)
    .springify()
    .damping(18)
    .stiffness(200)
    .reduceMotion(ReduceMotion.System);

  return (
    <View style={styles.navRow}>
      <NavArrow dir={-1} disabled={!canGoBack} onPress={() => go(-1, onBack)} label="Periodo anterior">
        <ChevronLeft size={22} color={colors.textPrimary} />
      </NavArrow>
      <View style={styles.navLabelBox}>
        <Animated.Text
          key={label}
          entering={direction === 0 ? undefined : entering}
          numberOfLines={1}
          style={[styles.navLabel, { color: colors.textPrimary, fontFamily: FONTS.medium }]}
        >
          {label}
        </Animated.Text>
      </View>
      <NavArrow dir={1} disabled={!canGoForward} onPress={() => go(1, onForward)} label="Periodo siguiente">
        <ChevronRight size={22} color={colors.textPrimary} />
      </NavArrow>
    </View>
  );
}

function NavArrow({ dir, disabled, onPress, label, children }) {
  const styles = useThemedStyles(createStyles);
  const scale = useSharedValue(1);
  const shift = useSharedValue(0);
  const dim = useSharedValue(disabled ? 0.2 : 1);

  useEffect(() => {
    dim.set(withTiming(disabled ? 0.2 : 1, { duration: 200, reduceMotion: ReduceMotion.System }));
  }, [disabled, dim]);

  const style = useAnimatedStyle(() => ({
    opacity: dim.value,
    transform: [{ translateX: shift.value }, { scale: scale.value }],
  }));

  return (
    <Pressable
      hitSlop={10}
      disabled={disabled}
      accessibilityLabel={label}
      onPressIn={() => scale.set(withSpring(0.8, { damping: 15, stiffness: 400, reduceMotion: ReduceMotion.System }))}
      onPressOut={() => scale.set(withSpring(1, { damping: 10, stiffness: 260, reduceMotion: ReduceMotion.System }))}
      onPress={() => {
        shift.set(withSequence(withTiming(dir * 6, { duration: 90, reduceMotion: ReduceMotion.System }), withSpring(0, { damping: 9, stiffness: 240, reduceMotion: ReduceMotion.System })));
        onPress();
      }}
    >
      <Animated.View style={[styles.navBtn, style]}>{children}</Animated.View>
    </Pressable>
  );
}

const createStyles = (colors) =>
  StyleSheet.create({
    navRow: { flexDirection: 'row', alignItems: 'center', marginTop: SPACE.xs, marginBottom: SPACE.lg },
    navBtn: { padding: SPACE.xs, borderRadius: 100, backgroundColor: colors.tint(0.05) },
    navLabelBox: { flex: 1, alignItems: 'center', overflow: 'hidden' },
    navLabel: { fontSize: 15, fontWeight: '500' },
  });
