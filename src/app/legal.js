import { Linking, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ArrowLeft, ExternalLink } from 'lucide-react-native';
import { Text } from '../components/AppText';
import { useTheme, useThemedStyles } from '../theme/ThemeContext';
import { BCV_URL } from '../constants/config';

function B({ children }) {
  const { colors } = useTheme();
  return <Text style={{ fontWeight: '700', color: colors.textPrimary }}>{children}</Text>;
}

export default function LegalScreen() {
  const styles = useThemedStyles(createStyles);
  const { colors } = useTheme();
  const p = [styles.paragraph, { color: colors.textSecondary }];

  return (
    <SafeAreaView edges={['top']} style={[styles.container, { backgroundColor: colors.background }]}>
      <View style={styles.header}>
        <Pressable onPress={() => router.back()} style={[styles.backBtn, { backgroundColor: colors.card }]}>
          <ArrowLeft size={24} color={colors.textPrimary} />
        </Pressable>
        <Text style={[styles.headerTitle, { color: colors.textPrimary }]}>Aviso Legal</Text>
      </View>
      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        <View style={[styles.card, { backgroundColor: colors.card }]}>
          <Text style={p}>
            La información mostrada en esta aplicación tiene un carácter <B>exclusivamente informativo</B>. Kuanto no
            representa ni está afiliado a ninguna entidad gubernamental y no establece ninguna de las tasas aquí
            publicadas. La única tasa oficial en Venezuela es la publicada por el <B>Banco Central de Venezuela (BCV)</B>,
            disponible en su sitio web oficial.
          </Text>
          <Pressable onPress={() => Linking.openURL(BCV_URL)} style={styles.link}>
            <Text style={{ color: colors.bcvGreen, fontWeight: '700' }}>Visitar bcv.org.ve</Text>
            <ExternalLink size={14} color={colors.bcvGreen} />
          </Pressable>
          <Text style={p}>
            En la aplicación, la tasa oficial del BCV se actualiza tras su publicación oficial en los días hábiles. Esta
            tasa solo se refleja en la calculadora cuando entra en vigencia según lo indicado oficialmente por el BCV.
          </Text>
          <Text style={p}>
            Se muestra asimismo una referencia del valor del <B>USDT (Tether)</B> frente al bolívar, calculada a partir de un
            promedio estadístico de anuncios en mercados P2P. El USDT es una stablecoin, pero no es dinero fiduciario ni
            debe interpretarse como una tasa oficial del dólar estadounidense. (1 USDT ≈ 1 USD, pero puede variar).
          </Text>
          <Text style={p}>
            La Tasa USDT mostrada se debe entender únicamente como una <B>referencia estadística</B>. En los mercados
            digitales P2P no existe un precio único, sino rangos de valores dinámicos. Por lo tanto, la cifra mostrada no
            equivale a un precio garantizado ni constituye una recomendación financiera.
          </Text>
          <Text style={p}>
            Esta aplicación no intermedia operaciones, no fija precios y no mantiene afiliación ni respaldo con ninguna
            plataforma de intercambio. El uso de esta información queda bajo la responsabilidad exclusiva del usuario.
          </Text>
          {Platform.OS === 'android' && (
            <Text style={p}>
              Para detectar y corregir fallos, Kuanto utiliza Firebase Crashlytics. Los informes de diagnóstico
              incluyen información técnica del dispositivo, la versión de la app, un identificador de instalación
              y detalles del error.
            </Text>
          )}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const createStyles = (colors) => StyleSheet.create({
  container: { flex: 1 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 16, paddingHorizontal: 20, paddingVertical: 16 },
  backBtn: { padding: 10, borderRadius: 14 },
  headerTitle: { fontSize: 24, fontWeight: '800' },
  scroll: { padding: 20, paddingBottom: 40 },
  card: { borderRadius: 24, padding: 24, gap: 16 },
  paragraph: { fontSize: 15, lineHeight: 24 },
  link: { flexDirection: 'row', alignItems: 'center', gap: 6 },
});
