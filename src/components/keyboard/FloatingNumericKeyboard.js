import { memo, useEffect, useRef } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, { ReduceMotion, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import * as Haptics from 'expo-haptics';
import { Delete } from 'lucide-react-native';
import BottomSheet from '../BottomSheet';
import PrimaryButton from '../PrimaryButton';
import { Text } from '../AppText';
import { useTheme } from '../../theme/ThemeContext';

const KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', 'decimal', '0', 'delete'];

const NumericKey = memo(function NumericKey({ value, onKey, visible }) {
  const { colors } = useTheme();
  const scale = useSharedValue(1);
  const pressed = useSharedValue(0);
  const repeat = useRef(null);
  const held = useRef(false);
  const stop = () => {
    if (repeat.current) clearInterval(repeat.current);
    repeat.current = null;
    scale.value = withTiming(1, { duration: 105, reduceMotion: ReduceMotion.System });
    pressed.value = withTiming(0, { duration: 105, reduceMotion: ReduceMotion.System });
  };
  useEffect(() => () => { if (repeat.current) clearInterval(repeat.current); }, []);
  useEffect(() => {
    if (!visible && repeat.current) {
      clearInterval(repeat.current);
      repeat.current = null;
      held.current = false;
    }
  }, [visible]);
  const motion = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }], opacity: 1 - pressed.value * 0.08 }));
  const label = value === 'delete' ? 'Borrar' : value === 'decimal' ? 'Separador decimal' : value;
  return (
    <Animated.View style={[styles.keyShell, motion]}>
      <Pressable
        style={[styles.key, { backgroundColor: colors.card, borderColor: colors.glassBorder }]}
        accessibilityRole="button" accessibilityLabel={label}
        onPressIn={() => {
          held.current = false;
          Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
          // Reanimated shared values are mutable event state.
          // eslint-disable-next-line react-hooks/immutability
          scale.value = withTiming(0.94, { duration: 90, reduceMotion: ReduceMotion.System });
          // eslint-disable-next-line react-hooks/immutability
          pressed.value = withTiming(1, { duration: 90, reduceMotion: ReduceMotion.System });
        }}
        onPressOut={stop}
        onPress={() => {
          if (held.current) { held.current = false; return; }
          onKey(value);
        }}
        onLongPress={value === 'delete' ? () => {
          held.current = true;
          Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
          onKey('delete');
          repeat.current = setInterval(() => {
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
            onKey('delete');
          }, 85);
        } : undefined}
        delayLongPress={350}
      >
        {value === 'delete' ? <Delete size={23} color={colors.textPrimary} /> :
          <Text style={[styles.keyText, { color: colors.textPrimary }]}>{value === 'decimal' ? ',' : value}</Text>}
      </Pressable>
    </Animated.View>
  );
});

export default function FloatingNumericKeyboard({ visible, accent = 'usd', onKey, onClose }) {
  const { colors } = useTheme();
  return (
    <BottomSheet
      visible={visible}
      onClose={onClose}
      showHeader={false}
      backdrop="transparent"
      stackBehavior="replace"
      backgroundStyle={[styles.floatingSheet, { borderColor: colors.tint(0.12) }]}
      contentStyle={styles.content}>
      <View style={styles.grid}>
        {KEYS.map((value) => <NumericKey key={value} value={value} onKey={onKey} visible={visible} />)}
      </View>
      <PrimaryButton accent={accent} label="Listo" onPress={onClose} style={styles.doneBtn} />
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  floatingSheet: {
    borderWidth: StyleSheet.hairlineWidth,
    borderBottomWidth: 0,
    boxShadow: '0px -6px 24px rgba(0, 0, 0, 0.22)',
  },
  content: { paddingHorizontal: 16, paddingTop: 6 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 8 },
  keyShell: { width: '31.8%', height: 50 },
  key: { flex: 1, borderRadius: 16, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  keyText: { fontSize: 24, fontWeight: '500' },
  doneBtn: { marginTop: 12 },
});
