/**
 * "Brecha de Hoy" — diferencia entre tasas.
 * Cálculo (igual que la web):
 *   diferencia = |a - b|
 *   %          = diferencia / min(a, b) * 100
 *
 * Mismo diseño que las tasas de la portada (RateCard): cabecera
 * ícono · título | badge, monto grande con "Bs." del color de la tasa y
 * filas separadas por una línea difuminada. El badge alterna % ↔ Bs.
 */
import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { DollarSign, Euro, RotateCcw, TrendingUp } from 'lucide-react-native';
import { Text } from './AppText';
import RollingText from './RollingText';
import PrimaryButton from './PrimaryButton';
import UsdtIcon from './icons/UsdtIcon';
import { useTheme, useThemedStyles } from '../theme/ThemeContext';
import { MONTHS_SHORT } from '../utils/dates';
import { formatCurrency, formatPercent } from '../utils/formatCurrency';
import { SPACE } from '../theme/spacing';

export function calculateGap(a, b) {
  const diff = Math.abs(a - b);
  const percent = (diff / Math.min(a, b)) * 100;
  return { diff, percent };
}

function AssetIcon({ id, color }) {
  if (id === 'eur') return <Euro color={color} size={18} strokeWidth={2.2} />;
  if (id === 'parallel') return <UsdtIcon color={color} size={18} />;
  return <DollarSign color={color} size={18} strokeWidth={2.2} />;
}

function GapRow({ icon, label, value1, value2, color, showDivider, showBs }) {
  const styles = useThemedStyles(createStyles);
  const { colors } = useTheme();
  const { diff, percent } = calculateGap(value1, value2);
  return (
    <View style={styles.row}>
      {showDivider && <View style={[styles.cardSeparator, { backgroundImage: colors.fadeLine }]} />}
      <View style={styles.header}>
        <View style={styles.iconContainer}>
          <AssetIcon id={icon} color={color} />
        </View>
        <Text style={[styles.title, { color: colors.textPrimary }]}>{label}</Text>
        <View style={[styles.titleSeparator, { backgroundColor: colors.tint(0.2) }]} />
        <View style={styles.badge}>
          <TrendingUp size={16} color={colors.textPrimary} />
          <RollingText
            value={showBs ? `+${formatCurrency(diff)} Bs` : `+${formatPercent(percent)}`}
            textStyle={[styles.badgeText, { color: colors.textPrimary }]}
          />
        </View>
      </View>
      <View style={styles.amountRow}>
        <Text
          style={[styles.amount, { color: colors.textPrimary }]}
          numberOfLines={1}
          adjustsFontSizeToFit
          minimumFontScale={0.6}
        >
          {formatCurrency(diff)}
        </Text>
        <Text style={[styles.suffix, { color }]}>Bs.</Text>
      </View>
    </View>
  );
}

export default function GapCard({ rates, isHistorical, selectedDate, onReset }) {
  const styles = useThemedStyles(createStyles);
  const { colors } = useTheme();
  const [showBs, setShowBs] = useState(false);

  // Igual que en las tasas: el badge alterna "% de brecha" y "Bs de diferencia".
  useEffect(() => {
    const t = setInterval(() => setShowBs((v) => !v), 3500);
    return () => clearInterval(t);
  }, []);

  if (!(rates?.bcv > 0 && rates?.euro > 0 && rates?.parallel > 0)) {
    return (
      <Text style={[styles.subtitle, { color: colors.textSecondary }]}>
        Faltan cotizaciones para calcular la brecha de esta fecha.
      </Text>
    );
  }

  const dateText = selectedDate
    ? `${selectedDate.getDate()} ${MONTHS_SHORT[selectedDate.getMonth()]} ${selectedDate.getFullYear()}`
    : '';

  return (
    <View>
      <Text style={[styles.subtitle, { color: colors.textSecondary }]}>
        {isHistorical ? dateText : 'Diferencia entre las tasas BCV, EUR y USDT'}
      </Text>
      <GapRow icon="usd" label="BCV ↔ EUR" value1={rates.bcv} value2={rates.euro} color={colors.bcvGreen} showBs={showBs} />
      <GapRow
        icon="eur"
        label="EUR ↔ USDT"
        value1={rates.euro}
        value2={rates.parallel}
        color={colors.euroBlue}
        showBs={showBs}
        showDivider
      />
      <GapRow
        icon="parallel"
        label="USDT ↔ BCV"
        value1={rates.parallel}
        value2={rates.bcv}
        color={colors.parallelOrange}
        showBs={showBs}
        showDivider
      />
      {isHistorical && onReset && (
        <PrimaryButton
          variant="secondary"
          label="Ver hoy"
          icon={<RotateCcw size={16} color={colors.textPrimary} />}
          onPress={onReset}
          style={styles.resetBtn}
        />
      )}
    </View>
  );
}

const createStyles = (colors) => StyleSheet.create({
  subtitle: { fontSize: 14, fontWeight: '500', marginBottom: SPACE.xxs },
  // Mismo ritmo y tipografía que RateCard.
  row: { paddingHorizontal: SPACE.xxs, paddingVertical: SPACE.lg },
  cardSeparator: { position: 'absolute', top: 0, left: 0, right: 0, height: 1 },
  header: { flexDirection: 'row', alignItems: 'center', marginBottom: SPACE.sm },
  iconContainer: { marginRight: SPACE.xs },
  title: { fontSize: 13, fontWeight: '500', textTransform: 'uppercase', letterSpacing: 1.2 },
  titleSeparator: { width: 1, height: 18, marginHorizontal: SPACE.sm },
  badge: { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 30 },
  badgeText: { fontSize: 14, fontWeight: '500' },
  amountRow: { flexDirection: 'row', alignItems: 'flex-end', paddingVertical: SPACE.xxs },
  amount: { flexShrink: 1, fontSize: 38, fontWeight: '500', letterSpacing: -1, lineHeight: 46 },
  suffix: { fontSize: 18, fontWeight: '500', marginLeft: 4, marginBottom: 7 },
  resetBtn: { marginTop: SPACE.sm },
});
