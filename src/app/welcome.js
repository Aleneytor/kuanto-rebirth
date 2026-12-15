import { Pressable, StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import { Image } from 'expo-image';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ArrowRight, Bell, Calculator, TrendingUp } from 'lucide-react-native';
import { Text } from '../components/AppText';
import { useTheme, useThemedStyles } from '../theme/ThemeContext';
import { useAppStart } from '../context/AppStartContext';

function Feature({ icon, title, description, colors }) {
  const styles = useThemedStyles(createStyles);
  return (
    <View style={styles.feature}>
      <View style={[styles.featureIcon, { backgroundColor: colors.card, borderColor: colors.glassBorder }]}>{icon}</View>
      <View style={{ flex: 1 }}>
        <Text style={[styles.featureTitle, { color: colors.textPrimary }]}>{title}</Text>
        <Text style={[styles.featureDesc, { color: colors.textSecondary }]}>{description}</Text>
      </View>
    </View>
  );
}

export default function WelcomeScreen() {
  const styles = useThemedStyles(createStyles);
  const { colors } = useTheme();
  const { finishIntro } = useAppStart();

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]}>
      <View style={styles.content}>
        <View style={styles.header}>
          <Image source={require('../../assets/images/Logo-nombre-completo.png')} style={styles.logo} contentFit="contain" />
          <Text style={[styles.slogan, { color: colors.textSecondary }]}>
            No preguntes cuánto,{'\n'}revisa <Text style={{ color: colors.bcvGreen, fontWeight: '700' }}>Kuanto</Text>.
          </Text>
        </View>

        <View style={{ gap: 24 }}>
          <Feature
            colors={colors}
            icon={<TrendingUp color={colors.bcvGreen} size={24} />}
            title="Tasas en Tiempo Real"
            description="Consulta el valor oficial del BCV y el promedio paralelo USDT al instante."
          />
          <Feature
            colors={colors}
            icon={<Calculator color={colors.euroBlue} size={24} />}
            title="Calculadora Inteligente"
            description="Convierte entre USD, EUR y Bolívares de forma rápida y sencilla."
          />
          <Feature
            colors={colors}
            icon={<Bell color={colors.parallelOrange} size={24} />}
            title="Alertas Diarias"
            description="Recibe notificaciones con la tasa actualizada del dólar, sin tener que entrar a la app."
          />
        </View>

        <Pressable
          style={[styles.button, { backgroundColor: colors.bcvGreen }]}
          onPress={async () => {
            try {
              await finishIntro();
              router.replace('/');
            } catch (e) {
              console.error('Error saving welcome status', e);
            }
          }}
        >
          <Text style={styles.buttonText}>Comenzar</Text>
          <ArrowRight color={colors.onAccent} size={20} style={{ marginLeft: 8 }} />
        </Pressable>
      </View>
    </SafeAreaView>
  );
}

const createStyles = (colors) => StyleSheet.create({
  container: { flex: 1 },
  content: { flex: 1, padding: 24, justifyContent: 'space-between' },
  header: { alignItems: 'center', marginTop: 40 },
  logo: { width: 240, height: 60 },
  slogan: { fontSize: 20, textAlign: 'center', marginTop: 20, lineHeight: 30 },
  feature: { flexDirection: 'row', alignItems: 'center', gap: 16 },
  featureIcon: { width: 56, height: 56, borderRadius: 18, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  featureTitle: { fontSize: 17, fontWeight: '700' },
  featureDesc: { fontSize: 14, lineHeight: 20 },
  button: { borderRadius: 20, paddingVertical: 18, flexDirection: 'row', justifyContent: 'center', alignItems: 'center' },
  buttonText: { color: colors.onAccent, fontSize: 18, fontWeight: '700' },
});
