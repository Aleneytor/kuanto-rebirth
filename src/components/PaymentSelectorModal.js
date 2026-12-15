/** "Compartir con..." — elegir qué datos de pago adjuntar al compartir un cálculo. */
import { Image } from 'expo-image';
import { Pressable, StyleSheet, View } from 'react-native';
import { Building2, ChevronRight, X } from 'lucide-react-native';
import BottomSheet from './BottomSheet';
import { Text } from './AppText';
import { useTheme, useThemedStyles } from '../theme/ThemeContext';
import { usePayment } from '../context/PaymentContext';
import { BANK_LOGOS, shortBankName } from '../constants/banks';

export default function PaymentSelectorModal({ isVisible, onClose, onSelect }) {
  const styles = useThemedStyles(createStyles);
  const { colors } = useTheme();
  const { paymentMethods } = usePayment();

  const choose = (method) => {
    onClose();
    // Esperar a que cierre el modal antes de abrir la hoja de compartir.
    setTimeout(() => onSelect(method), 350);
  };

  return (
    <BottomSheet visible={isVisible} onClose={onClose} title="Compartir con..." scrollable contentStyle={styles.scroll}>
        <Text style={[styles.sectionLabel, { color: colors.textSecondary }]}>Selecciona datos de pago</Text>
        {paymentMethods.map((m) => (
          <Pressable
            key={m.id}
            onPress={() => choose(m)}
            style={[styles.item, { backgroundColor: colors.card, borderColor: colors.glassBorder }]}
          >
            <View style={[styles.iconBox, BANK_LOGOS[m.bankCode] && { backgroundColor: 'transparent' }]}>
              {BANK_LOGOS[m.bankCode] ? (
                <Image source={BANK_LOGOS[m.bankCode]} style={styles.logo} contentFit="contain" />
              ) : (
                <Building2 size={24} color={colors.bcvGreen} />
              )}
            </View>
            <View style={{ flex: 1 }}>
              <Text style={[styles.bank, { color: colors.textPrimary }]}>{shortBankName(m.bankName)}</Text>
              <Text style={[styles.detail, { color: colors.textSecondary }]}>
                {m.type === 'pago_movil' ? 'Pago Móvil' : 'Transferencia'} • {m.holderName.split(' ')[0]}
              </Text>
            </View>
            <ChevronRight size={20} color={colors.textSecondary} />
          </Pressable>
        ))}
        <Pressable
          onPress={() => choose(null)}
          style={[styles.item, styles.none, { backgroundColor: colors.card, borderColor: colors.glassBorder }]}
        >
          <View style={[styles.iconBox, { backgroundColor: colors.tint(0.05) }]}>
            <X size={20} color={colors.textSecondary} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={[styles.bank, { color: colors.textPrimary }]}>Sin datos de pago</Text>
            <Text style={[styles.detail, { color: colors.textSecondary }]}>Solo compartir el cálculo de la tasa</Text>
          </View>
          <ChevronRight size={20} color={colors.textSecondary} />
        </Pressable>
    </BottomSheet>
  );
}

const createStyles = (colors) => StyleSheet.create({
  scroll: { paddingHorizontal: 20, paddingTop: 4 },
  sectionLabel: {
    fontSize: 12,
    fontWeight: '800',
    textTransform: 'uppercase',
    letterSpacing: 1,
    marginBottom: 16,
    marginLeft: 4,
  },
  item: { flexDirection: 'row', alignItems: 'center', padding: 16, borderRadius: 20, borderWidth: 1, marginBottom: 12 },
  iconBox: {
    width: 48,
    height: 48,
    borderRadius: 14,
    backgroundColor: 'rgba(2, 223, 130, 0.1)',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 16,
    overflow: 'hidden',
  },
  logo: { width: 34, height: 34 },
  bank: { fontSize: 17, fontWeight: '700', marginBottom: 2 },
  detail: { fontSize: 13, fontWeight: '500' },
  none: { marginTop: 8, opacity: 0.8, borderStyle: 'dashed' },
});
