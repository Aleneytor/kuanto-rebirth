import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ArrowLeft } from 'lucide-react-native';
import { Text } from './AppText';
import { useTheme, useThemedStyles } from '../theme/ThemeContext';

export function B({ children }) {
  const { colors } = useTheme();
  return <Text style={{ fontWeight: '700', color: colors.textPrimary }}>{children}</Text>;
}

export function P({ children }) {
  const { colors } = useTheme();
  return <Text style={{ fontSize: 15, lineHeight: 24, color: colors.textSecondary }}>{children}</Text>;
}

/** Pantalla de texto con botón de volver (aviso legal y política de privacidad). */
export default function LegalPage({ title, children }) {
  const styles = useThemedStyles(createStyles);
  const { colors } = useTheme();
  // Si se abrió desde un enlace no hay pantalla anterior.
  const back = () => (router.canGoBack() ? router.back() : router.replace('/'));
  return (
    <SafeAreaView edges={['top']} style={styles.container}>
      <View style={styles.header}>
        <Pressable onPress={back} accessibilityRole="button" accessibilityLabel="Volver" style={styles.backBtn}>
          <ArrowLeft size={24} color={colors.textPrimary} />
        </Pressable>
        <Text style={styles.headerTitle}>{title}</Text>
      </View>
      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        <View style={styles.card}>{children}</View>
      </ScrollView>
    </SafeAreaView>
  );
}

const createStyles = (colors) => StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  header: { flexDirection: 'row', alignItems: 'center', gap: 16, paddingHorizontal: 20, paddingVertical: 16 },
  backBtn: { padding: 10, borderRadius: 14, backgroundColor: colors.card },
  headerTitle: { flex: 1, fontSize: 24, fontWeight: '800', color: colors.textPrimary },
  scroll: { padding: 20, paddingBottom: 40 },
  card: { borderRadius: 24, padding: 24, gap: 16, backgroundColor: colors.card },
});
