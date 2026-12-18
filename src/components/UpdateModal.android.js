import { useCallback, useMemo, useRef, useState } from 'react';
import {
  Animated, Modal, PanResponder, Pressable, ScrollView, StyleSheet, View,
} from 'react-native';
import { ArrowRight, Check, X } from 'lucide-react-native';
import Svg, { Circle, Defs, Ellipse, LinearGradient, Path, Stop } from 'react-native-svg';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Text } from './AppText';
import { openStorePage } from '../services/appActions';
import { reportError } from '../services/monitoring';
import { useTheme } from '../theme/ThemeContext';

function UpgradeArt() {
  return (
    <Svg width={188} height={110} viewBox="0 0 188 110" accessible={false}>
      <Defs>
        <LinearGradient id="mint" x1="0" y1="0" x2="0.7" y2="1">
          <Stop offset="0" stopColor="#F0FFF4" />
          <Stop offset="1" stopColor="#02DF82" />
        </LinearGradient>
      </Defs>
      <Ellipse fill="none" cx="94" cy="56" rx="83" ry="30" rotation={-18} origin="94,56" stroke="#70FFC8" strokeOpacity={0.35} />
      <Circle cx="94" cy="55" r="50" fill="#062E23" fillOpacity={0.22} stroke="#A2FFD9" strokeOpacity={0.35} />
      <Circle cx="94" cy="55" r="42" fill="#03352B" stroke="#76F5BB" strokeOpacity={0.6} />
      <Path d="M71 66 L94 49 L117 66 V83 L94 66 L71 83 Z" fill="#00B46E" />
      <Path d="M71 47 L94 30 L117 47 V63 L94 46 L71 63 Z" fill="url(#mint)" />
      <Path d="M28 22 L30 30 L38 32 L30 34 L28 42 L26 34 L18 32 L26 30 Z M159 69 L161 76 L168 78 L161 80 L159 87 L157 80 L150 78 L157 76 Z" fill="#BCFFDD" />
      <Circle cx="170" cy="26" r="3" fill="#60F5B0" />
      <Circle cx="34" cy="89" r="2" fill="#60F5B0" />
    </Svg>
  );
}

const THUMB = 48;
const GUTTER = 5;

function SlideToUpdate({ onUpdate }) {
  const [offset] = useState(() => new Animated.Value(0));
  const [travel, setTravel] = useState(0);
  const reset = useCallback(() => {
    Animated.spring(offset, { toValue: 0, useNativeDriver: true, overshootClamping: true }).start();
  }, [offset]);
  const responder = useMemo(() => PanResponder.create({
    onStartShouldSetPanResponder: () => travel > 0,
    onPanResponderGrant: () => offset.stopAnimation(),
    onPanResponderMove: (_, { dx }) => offset.setValue(Math.min(travel, Math.max(0, dx))),
    onPanResponderTerminate: reset,
    onPanResponderRelease: (_, { dx }) => {
      if (dx < travel * 0.82) return reset();
      offset.setValue(travel);
      onUpdate().finally(reset);
    },
  }), [offset, onUpdate, reset, travel]);

  return (
    <View
      style={styles.track}
      accessible
      accessibilityRole="button"
      accessibilityLabel="Actualizar Kuanto en Google Play"
      accessibilityActions={[{ name: 'activate' }]}
      onAccessibilityAction={({ nativeEvent }) => {
        if (nativeEvent.actionName === 'activate') onUpdate();
      }}
      onLayout={({ nativeEvent }) => setTravel(nativeEvent.layout.width - THUMB - 2 * GUTTER)}
    >
      <Animated.View style={[styles.label, { opacity: offset.interpolate({
        inputRange: [0, Math.max(1, travel * 0.52)], outputRange: [1, 0], extrapolate: 'clamp',
      }) }]}>
        <Text style={styles.slideText} numberOfLines={1} adjustsFontSizeToFit>Desliza para actualizar</Text>
      </Animated.View>
      <Animated.View {...responder.panHandlers} style={[styles.thumb, { transform: [{ translateX: offset }] }]}>
        <ArrowRight size={24} strokeWidth={2.6} color="#082A20" />
      </Animated.View>
    </View>
  );
}

export default function UpdateModal({ update, onClose }) {
  const { isDark } = useTheme();
  const insets = useSafeAreaInsets();
  const [failed, setFailed] = useState(false);
  const opening = useRef(false);
  const { version, notes, mandatory } = update;
  const primary = isDark ? '#F6FFFB' : '#09291E';
  const secondary = isDark ? '#C2D8CF' : '#334E45';

  const openPlay = useCallback(async () => {
    if (opening.current) return;
    opening.current = true;
    setFailed(false);
    try {
      await openStorePage();
    } catch (error) {
      reportError('Updates.OpenPlay', error);
      setFailed(true);
    } finally {
      opening.current = false;
    }
  }, []);

  return (
    <Modal transparent animationType="fade" statusBarTranslucent navigationBarTranslucent onRequestClose={onClose}>
      <View style={[styles.overlay, { paddingTop: insets.top + 16, paddingBottom: insets.bottom + 16 }]}>
        <View style={[styles.card, {
          backgroundColor: isDark ? '#101B18' : '#F8FFFB',
          backgroundImage: isDark
            ? 'linear-gradient(180deg, #07583E 0%, #101B18 47%)'
            : 'linear-gradient(180deg, #41E79E 0%, #F8FFFB 47%)',
        }]}>
          <ScrollView bounces={false} contentContainerStyle={styles.body}>
            <UpgradeArt />
            <Text style={[styles.version, { color: isDark ? '#76F5BB' : '#045334' }]}>
              KUANTO {version}
            </Text>
            <Text accessibilityRole="header" style={[styles.title, { color: primary }]}>
              ¡Una nueva versión está disponible!
            </Text>
            <View style={styles.notes}>
              {notes.map((note, i) => (
                <View key={i} style={styles.row}>
                  <Check size={18} strokeWidth={2.7} color={isDark ? '#02DF82' : '#018B54'} />
                  <Text style={[styles.note, { color: secondary }]}>{note}</Text>
                </View>
              ))}
            </View>
          </ScrollView>
          <View style={styles.actions}>
            {mandatory && <Text style={[styles.info, { color: secondary }]}>Actualiza Kuanto para continuar.</Text>}
            {failed && (
              <Text accessibilityLiveRegion="polite" style={[styles.info, { color: primary }]}>
                No se pudo abrir Google Play. Busca Kuanto en la tienda o vuelve a intentarlo.
              </Text>
            )}
            <SlideToUpdate onUpdate={openPlay} />
          </View>
          {!mandatory && (
            <Pressable accessibilityLabel="Recordármelo en 72 horas" accessibilityRole="button" style={styles.close} onPress={onClose}>
              <View style={styles.closeCircle}><X size={18} color="white" /></View>
            </Pressable>
          )}
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: { flex: 1, justifyContent: 'center', alignItems: 'center', paddingHorizontal: 20, backgroundColor: 'rgba(0,15,11,0.57)' },
  card: { width: '100%', maxWidth: 390, maxHeight: '100%', borderRadius: 32, overflow: 'hidden', borderWidth: 1, borderColor: '#8BFBD644' },
  body: { alignItems: 'center', paddingTop: 20, paddingHorizontal: 24, paddingBottom: 12 },
  close: { position: 'absolute', top: 8, right: 8, width: 48, height: 48, alignItems: 'center', justifyContent: 'center' },
  closeCircle: { backgroundColor: '#072B2299', borderRadius: 18, padding: 7 },
  title: { fontWeight: '700', fontSize: 26, lineHeight: 30, textAlign: 'center', letterSpacing: -0.6, marginTop: 8 },
  version: { fontSize: 12, fontWeight: '700', letterSpacing: 1.6, marginTop: 12 },
  notes: { width: '100%', gap: 12, marginTop: 22 },
  row: { flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
  note: { flex: 1, fontSize: 15, fontWeight: '500', lineHeight: 20 },
  info: { fontSize: 14, textAlign: 'center', marginBottom: 12 },
  actions: { paddingHorizontal: 18, paddingTop: 12, paddingBottom: 20 },
  track: { backgroundColor: '#02DF82', height: THUMB + 2 * GUTTER, borderRadius: 40, justifyContent: 'center' },
  thumb: { marginLeft: GUTTER, width: THUMB, height: THUMB, borderRadius: THUMB / 2, backgroundColor: '#F6FFFB', alignItems: 'center', justifyContent: 'center' },
  label: { ...StyleSheet.absoluteFill, paddingLeft: THUMB + 8, paddingRight: 12, alignItems: 'center', justifyContent: 'center' },
  slideText: { color: '#052D1E', fontWeight: '700', fontSize: 16 },
});
