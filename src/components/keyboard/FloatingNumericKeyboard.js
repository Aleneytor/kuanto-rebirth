import { memo, useEffect, useRef } from 'react';
import { BackHandler, Pressable, StyleSheet, View } from 'react-native';
import Animated, { ReduceMotion, SlideInDown, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import * as Haptics from 'expo-haptics';
import { Delete } from 'lucide-react-native';
import PrimaryButton from '../PrimaryButton';
import { Text } from '../AppText';
import { useTheme } from '../../theme/ThemeContext';

const KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', 'clear', '0', 'delete'];
const KEYBOARD_ENTER = SlideInDown.duration(180).reduceMotion(ReduceMotion.System);

const NumericKey = memo(function NumericKey({ value, onKey }) {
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
  const motion = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }], opacity: 1 - pressed.value * 0.08 }));
  const label = value === 'delete' ? 'Borrar' : value === 'clear' ? 'Borrar todo' : value;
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
          <Text style={[styles.keyText, { color: colors.textPrimary }]}>{value === 'clear' ? 'C' : value}</Text>}
      </Pressable>
    </Animated.View>
  );
});

export default function FloatingNumericKeyboard({ accent = 'usd', onKey, onClose }) {
  const { colors } = useTheme();
  const dragStart = useRef(0);
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      onClose();
      return true;
    });
    return () => sub.remove();
  }, [onClose]);

  return (
    <Animated.View
      entering={KEYBOARD_ENTER}
      onStartShouldSetResponder={() => true}
      style={[styles.floatingSheet, { backgroundColor: colors.background, borderColor: colors.tint(0.12) }]}
    >
      <View
        style={styles.handleArea}
        onStartShouldSetResponder={() => true}
        onResponderGrant={(event) => { dragStart.current = event.nativeEvent.pageY; }}
        onResponderRelease={(event) => {
          if (event.nativeEvent.pageY - dragStart.current > 30) onClose();
        }}
      >
        <View style={[styles.handle, { backgroundColor: colors.tint(0.15) }]} />
      </View>
      <View style={styles.grid}>
        {KEYS.map((value) => <NumericKey key={value} value={value} onKey={onKey} />)}
      </View>
      <PrimaryButton accent={accent} label="Listo" onPress={onClose} style={styles.doneBtn} />
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  floatingSheet: {
    borderTopLeftRadius: 32,
    borderTopRightRadius: 32,
    paddingHorizontal: 16,
    paddingBottom: 12,
    borderWidth: StyleSheet.hairlineWidth,
    borderBottomWidth: 0,
    boxShadow: '0px -6px 24px rgba(0, 0, 0, 0.22)',
  },
  handleArea: { height: 32, alignItems: 'center', justifyContent: 'center' },
  handle: { width: 40, height: 5, borderRadius: 2.5 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 8 },
  keyShell: { width: '31.8%', height: 50 },
  key: { flex: 1, borderRadius: 16, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  keyText: { fontSize: 24, fontWeight: '500' },
  doneBtn: { marginTop: 12 },
});
