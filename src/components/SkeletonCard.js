import { useEffect, useState } from 'react';
import { Animated, StyleSheet, View } from 'react-native';
import { useTheme, useThemedStyles } from '../theme/ThemeContext';

export default function SkeletonCard({ index = 0 }) {
  const styles = useThemedStyles(createStyles);
  const { colors } = useTheme();
  const [pulse] = useState(() => new Animated.Value(0));
  const [opacity] = useState(() => new Animated.Value(0));

  useEffect(() => {
    Animated.timing(opacity, { toValue: 1, duration: 300, delay: index * 100, useNativeDriver: true }).start();
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, { toValue: 1, duration: 1200, useNativeDriver: true }),
        Animated.timing(pulse, { toValue: 0, duration: 1200, useNativeDriver: true }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [index, opacity, pulse]);

  const shimmer = pulse.interpolate({ inputRange: [0, 1], outputRange: [0.3, 0.7] });
  const bg = colors.tint(0.08);

  return (
    <Animated.View style={[styles.card, { backgroundColor: colors.card, opacity }]}>
      <View style={styles.headerRow}>
        <Animated.View style={[styles.icon, { backgroundColor: bg, opacity: shimmer }]} />
        <Animated.View style={[styles.title, { backgroundColor: bg, opacity: shimmer }]} />
      </View>
      <Animated.View style={[styles.rate, { backgroundColor: bg, opacity: shimmer }]} />
      <Animated.View style={[styles.badge, { backgroundColor: bg, opacity: shimmer }]} />
    </Animated.View>
  );
}

const createStyles = (colors) => StyleSheet.create({
  card: { borderRadius: 20, padding: 20, marginBottom: 16 },
  headerRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 16 },
  icon: { width: 40, height: 40, borderRadius: 10, marginRight: 12 },
  title: { width: 140, height: 18, borderRadius: 8 },
  rate: { width: 200, height: 44, borderRadius: 10, marginBottom: 16 },
  badge: { width: '70%', height: 32, borderRadius: 8, marginTop: 4 },
});
