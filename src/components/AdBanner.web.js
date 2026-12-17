import { StyleSheet, View } from 'react-native';
import { Text } from './AppText';
import { useThemedStyles } from '../theme/ThemeContext';

export function initAds() {}

export default function AdBanner() {
  const styles = useThemedStyles(createStyles);
  if (!__DEV__) return null;
  return (
    <View style={[styles.container, styles.placeholder]}>
      <Text style={styles.placeholderText}>Espacio del anuncio (no disponible en Web)</Text>
    </View>
  );
}

const createStyles = (colors) => StyleSheet.create({
  container: { alignItems: 'center', justifyContent: 'center', backgroundColor: colors.adBackground, minHeight: 50 },
  placeholder: { borderTopWidth: 1, borderTopColor: colors.tint(0.08) },
  placeholderText: { color: colors.tint(0.35), fontSize: 11 },
});
