import { useCallback, useMemo, useRef, useState } from 'react';
import {
  Animated, Modal, PanResponder, Pressable, ScrollView, StyleSheet, View,
} from 'react-native';
import { Image } from 'expo-image';
import { ArrowRight, X } from 'lucide-react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Text } from './AppText';
import { openStorePage } from '../services/appActions';
import { reportError } from '../services/monitoring';
import { useTheme } from '../theme/ThemeContext';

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
            <Image source={require('../../assets/images/update-art.webp')} style={styles.art} contentFit="contain" accessible={false} />
            <Text style={[styles.version, { color: isDark ? '#76F5BB' : '#045334' }]}>
              KUANTO {version}
            </Text>
            <Text accessibilityRole="header" style={[styles.title, { color: primary }]}>
              ¡Una nueva versión está disponible!
            </Text>
            <View style={styles.notes}>
              {notes.map((note, i) => (
                <Text key={i} style={[styles.note, { color: secondary }]}>{note}</Text>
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
  art: { width: 144, height: 150 },
  close: { position: 'absolute', top: 8, right: 8, width: 48, height: 48, alignItems: 'center', justifyContent: 'center' },
  closeCircle: { backgroundColor: '#072B2299', borderRadius: 18, padding: 7 },
  title: { fontWeight: '700', fontSize: 26, lineHeight: 30, textAlign: 'center', letterSpacing: -0.6, marginTop: 8 },
  version: { fontSize: 12, fontWeight: '700', letterSpacing: 1.6, marginTop: 12 },
  notes: { width: '100%', gap: 10, marginTop: 14 },
  note: { fontSize: 16, fontWeight: '500', lineHeight: 23, textAlign: 'center' },
  info: { fontSize: 14, textAlign: 'center', marginBottom: 12 },
  actions: { paddingHorizontal: 18, paddingTop: 12, paddingBottom: 20 },
  track: { backgroundColor: '#02DF82', height: THUMB + 2 * GUTTER, borderRadius: 40, justifyContent: 'center' },
  thumb: { marginLeft: GUTTER, width: THUMB, height: THUMB, borderRadius: THUMB / 2, backgroundColor: '#F6FFFB', alignItems: 'center', justifyContent: 'center' },
  label: { ...StyleSheet.absoluteFill, paddingLeft: THUMB + 8, paddingRight: 12, alignItems: 'center', justifyContent: 'center' },
  slideText: { color: '#052D1E', fontWeight: '700', fontSize: 16 },
});
