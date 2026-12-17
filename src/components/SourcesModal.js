/** Modal de fuentes: BCV oficial + referencias P2P de Binance y Bybit. */
import { Linking, Pressable, StyleSheet, View } from 'react-native';
import { Image } from 'expo-image';
import { ExternalLink } from 'lucide-react-native';
import { Text } from './AppText';
import BottomSheet from './BottomSheet';
import { useTheme, useThemedStyles } from '../theme/ThemeContext';
import { useRates } from '../context/RateContext';
import { formatCurrency } from '../utils/formatCurrency';
import { BCV_URL } from '../constants/config';

function SourceRow({ name, logo, tint, firstLabel, firstValue, secondLabel, secondValue, url, detail, styles, colors }) {
  return (
    <View style={styles.source}>
      <View style={styles.sourceHeader}>
        <View style={styles.logoBox}>
          <Image source={logo} style={styles.logo} contentFit="contain" tintColor={tint} />
        </View>
        <View style={styles.sourceTitle}>
          <Text style={[styles.sourceName, { color: colors.textPrimary }]}>{name}</Text>
          <Text style={[styles.sourceDetail, { color: colors.textSecondary }]}>{detail}</Text>
        </View>
        {url && (
          <Pressable
            onPress={() => Linking.openURL(url)}
            hitSlop={10}
            accessibilityRole="link"
            accessibilityLabel={`Abrir ${name}`}
            style={({ pressed }) => pressed && { opacity: 0.6 }}
          >
            <ExternalLink size={17} color={colors.textSecondary} />
          </Pressable>
        )}
      </View>
      <View style={styles.rates}>
        <RateValue label={firstLabel} value={firstValue} styles={styles} colors={colors} />
        <View style={[styles.rateDivider, { backgroundColor: colors.divider }]} />
        <RateValue label={secondLabel} value={secondValue} styles={styles} colors={colors} />
      </View>
    </View>
  );
}

function RateValue({ label, value, styles, colors }) {
  return (
    <View style={styles.rateValue}>
      <Text style={[styles.rateLabel, { color: colors.textSecondary }]}>{label}</Text>
      <Text style={[styles.rateAmount, { color: colors.textPrimary }]}>{value || '--'}</Text>
    </View>
  );
}

export default function SourcesModal({ visible, onClose }) {
  const styles = useThemedStyles(createStyles);
  const { rates } = useRates();
  const { colors } = useTheme();
  const bs = (value) => (value ? `Bs. ${formatCurrency(value)}` : null);
  const p2pDetail = rates.parallelUpdate ? `Cada 5 min · ${rates.parallelUpdate}` : 'Referencia P2P cada 5 min';

  return (
    <BottomSheet visible={visible} onClose={onClose} title="Fuentes de datos" scrollable contentStyle={styles.content}>
      <View style={styles.sources}>
        <SourceRow
          name="BCV"
          logo={require('../../assets/images/bcv-logo.svg')}
          tint={colors.textPrimary}
          firstLabel="USD oficial"
          firstValue={bs(rates.bcv)}
          secondLabel="EUR oficial"
          secondValue={bs(rates.euro)}
          url={BCV_URL}
          detail={rates.lastUpdate || 'Última publicación oficial'}
          styles={styles}
          colors={colors}
        />
        <View style={[styles.divider, { backgroundColor: colors.divider }]} />
        <SourceRow
          name="Binance P2P"
          logo={require('../../assets/images/Binance_Logo.svg')}
          firstLabel="Compra"
          firstValue={bs(rates.p2p?.binance?.sell)}
          secondLabel="Venta"
          secondValue={bs(rates.p2p?.binance?.buy)}
          detail={p2pDetail}
          styles={styles}
          colors={colors}
        />
        <View style={[styles.divider, { backgroundColor: colors.divider }]} />
        <SourceRow
          name="Bybit P2P"
          logo={require('../../assets/images/bybit-logo.png')}
          firstLabel="Compra"
          firstValue={bs(rates.p2p?.bybit?.sell)}
          secondLabel="Venta"
          secondValue={bs(rates.p2p?.bybit?.buy)}
          detail={p2pDetail}
          styles={styles}
          colors={colors}
        />
      </View>
      <Text style={[styles.note, { color: colors.textSecondary }]}>
        Datos oficiales del BCV y referencias P2P de Binance y Bybit.
      </Text>
    </BottomSheet>
  );
}

const createStyles = () =>
  StyleSheet.create({
    content: { paddingHorizontal: 20, paddingTop: 2, paddingBottom: 8 },
    sources: { gap: 18 },
    source: { gap: 13 },
    sourceHeader: { flexDirection: 'row', alignItems: 'center', gap: 11 },
    logoBox: { width: 34, height: 34, alignItems: 'center', justifyContent: 'center' },
    logo: { width: 31, height: 31 },
    sourceTitle: { flex: 1, gap: 1 },
    sourceName: { fontSize: 16, fontWeight: '700' },
    sourceDetail: { fontSize: 12, lineHeight: 16 },
    rates: { flexDirection: 'row', alignItems: 'stretch', paddingLeft: 45 },
    rateValue: { flex: 1, gap: 3 },
    rateLabel: { fontSize: 12, fontWeight: '500' },
    rateAmount: { fontSize: 17, fontWeight: '600', letterSpacing: -0.2 },
    rateDivider: { width: StyleSheet.hairlineWidth, marginHorizontal: 14 },
    divider: { height: StyleSheet.hairlineWidth },
    note: { fontSize: 12, lineHeight: 18, textAlign: 'center', marginTop: 25, paddingHorizontal: 12 },
  });
