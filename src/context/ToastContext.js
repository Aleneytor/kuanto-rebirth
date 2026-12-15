import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { Animated, Dimensions, StyleSheet, View } from 'react-native';
import { AlertCircle, CheckCircle2, Info } from 'lucide-react-native';
import { Text } from '../components/AppText';
import { useTheme, useThemedStyles } from '../theme/ThemeContext';

const ToastContext = createContext(null);

export function ToastProvider({ children }) {
  const [toast, setToast] = useState(null);
  const showToast = useCallback((message, type = 'success') => {
    setToast({ message, type, key: Date.now() });
  }, []);
  const hideToast = useCallback(() => setToast(null), []);

  return (
    <ToastContext.Provider value={{ showToast }}>
      {children}
      {toast && <Toast key={toast.key} message={toast.message} type={toast.type} onHide={hideToast} />}
    </ToastContext.Provider>
  );
}

export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error('useToast must be used within a ToastProvider');
  return ctx;
}

const { width } = Dimensions.get('window');

function Toast({ message, type, onHide }) {
  const styles = useThemedStyles(createStyles);
  const { colors } = useTheme();
  const [translateY] = useState(() => new Animated.Value(100));
  const [opacity] = useState(() => new Animated.Value(0));

  useEffect(() => {
    Animated.parallel([
      Animated.spring(translateY, { toValue: -110, useNativeDriver: true, friction: 8, tension: 40 }),
      Animated.timing(opacity, { toValue: 1, duration: 300, useNativeDriver: true }),
    ]).start();
    const t = setTimeout(() => {
      Animated.parallel([
        Animated.timing(translateY, { toValue: 100, duration: 300, useNativeDriver: true }),
        Animated.timing(opacity, { toValue: 0, duration: 300, useNativeDriver: true }),
      ]).start(() => onHide && onHide());
    }, 3000);
    return () => clearTimeout(t);
  }, [onHide, opacity, translateY]);

  const icon =
    type === 'success' ? (
      <CheckCircle2 size={20} color={colors.bcvGreen} />
    ) : type === 'error' ? (
      <AlertCircle size={20} color={colors.negative} />
    ) : (
      <Info size={20} color={colors.euroBlue} />
    );

  return (
    <Animated.View pointerEvents="none" style={[styles.container, { opacity, transform: [{ translateY }] }]}>
      <View style={styles.content}>
        {icon}
        <Text style={[styles.message, { color: colors.textPrimary }]}>{message}</Text>
      </View>
    </Animated.View>
  );
}

const createStyles = (colors) => StyleSheet.create({
  container: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    zIndex: 9999,
    elevation: 20,
    alignItems: 'center',
    paddingHorizontal: 20,
  },
  content: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: 16,
    borderWidth: 1,
    gap: 10,
    maxWidth: width - 40,
    backgroundColor: colors.toast,
    borderColor: colors.tint(0.1),
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.3,
    shadowRadius: 15,
    elevation: 10,
  },
  message: { fontSize: 14, fontWeight: '600', flexShrink: 1 },
});
