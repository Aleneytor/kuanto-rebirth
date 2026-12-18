/**
 * Aviso que ocupa el lugar de las tarjetas de tasas cuando no hay nada fiable
 * que mostrar (sin conexión en el primer uso, servicio caído, fecha sin
 * datos). Sustituye a las tarjetas de carga, que si no girarían para siempre.
 */
import { StyleSheet, View } from 'react-native';
import { Text } from './AppText';
import PrimaryButton from './PrimaryButton';
import { useTheme } from '../theme/ThemeContext';
import { SPACE } from '../theme/spacing';

export default function StatusCard({ Icon, title, message, actionLabel, onAction, accent = 'usd' }) {
  const { colors } = useTheme();
  const tint = accent === 'parallel' ? colors.parallelOrange : colors.bcvGreen;
  return (
    <View style={styles.container} accessibilityRole="summary">
      <View style={[styles.iconCircle, { backgroundColor: `${tint}1A` }]}>
        <Icon size={28} color={tint} strokeWidth={2} />
      </View>
      <Text style={[styles.title, { color: colors.textPrimary }]}>{title}</Text>
      <Text style={[styles.message, { color: colors.textSecondary }]}>{message}</Text>
      {actionLabel && <PrimaryButton label={actionLabel} onPress={onAction} accent={accent} style={styles.action} />}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { alignItems: 'center', paddingVertical: SPACE.xl, paddingHorizontal: SPACE.lg },
  iconCircle: {
    width: 64,
    height: 64,
    borderRadius: 32,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: SPACE.md,
  },
  title: { fontSize: 19, fontWeight: '600', textAlign: 'center', marginBottom: SPACE.xs },
  message: { fontSize: 15, lineHeight: 21, textAlign: 'center', maxWidth: 300 },
  action: { marginTop: SPACE.lg },
});
