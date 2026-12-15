/**
 * Interruptor compacto "Hoy / próxima tasa".
 * Indicador verde que se desliza entre las dos opciones.
 */
import { useEffect, useState } from 'react';
import { Animated, Pressable, StyleSheet, View } from 'react-native';
import * as Haptics from 'expo-haptics';
import { Text } from './AppText';
import { useTheme, useThemedStyles } from '../theme/ThemeContext';

const SEGMENT_WIDTH = 92;
const HEIGHT = 34;
const PAD = 3;

export default function RateDaySwitch({ useNext, onChange, nextLabel }) {
  const styles = useThemedStyles(createStyles);
  const { colors } = useTheme();
  const [position] = useState(() => new Animated.Value(useNext ? 1 : 0));

  useEffect(() => {
    Animated.spring(position, {
      toValue: useNext ? 1 : 0,
      useNativeDriver: true,
      damping: 18,
      stiffness: 220,
      mass: 0.8,
    }).start();
  }, [useNext, position]);

  const select = (value) => {
    if (value === useNext) return;
    Haptics.selectionAsync();
    onChange(value);
  };

  const translateX = position.interpolate({ inputRange: [0, 1], outputRange: [0, SEGMENT_WIDTH] });

  return (
    <View style={styles.row}>
      <View style={styles.track}>
        <Animated.View style={[styles.thumb, { transform: [{ translateX }] }]} />
        {[
          { value: false, label: 'Hoy' },
          { value: true, label: nextLabel },
        ].map(({ value, label }) => {
          const active = value === useNext;
          return (
            <Pressable key={String(value)} onPress={() => select(value)} style={styles.segment} hitSlop={6}>
              <Text
                numberOfLines={1}
                style={[styles.label, { color: active ? colors.onAccent : colors.textSecondary }]}
              >
                {label}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const createStyles = (colors) =>
  StyleSheet.create({
    row: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
    },
    track: {
      flexDirection: 'row',
      height: HEIGHT,
      padding: PAD,
      borderRadius: HEIGHT / 2,
      backgroundColor: colors.tint(0.06),
    },
    thumb: {
      position: 'absolute',
      top: PAD,
      left: PAD,
      width: SEGMENT_WIDTH,
      height: HEIGHT - PAD * 2,
      borderRadius: (HEIGHT - PAD * 2) / 2,
      backgroundColor: colors.bcvGreen,
    },
    segment: { width: SEGMENT_WIDTH, alignItems: 'center', justifyContent: 'center' },
    label: { fontSize: 13, fontWeight: '600' },
  });
