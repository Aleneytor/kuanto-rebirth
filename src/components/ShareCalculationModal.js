import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Check, ChevronRight, Copy, CreditCard, Phone, Plus } from 'lucide-react-native';
import { usePayment } from '../context/PaymentContext';
import { shortBankName } from '../constants/banks';
import useShareClipboard from '../hooks/useShareClipboard';
import { useTheme } from '../theme/ThemeContext';
import { formatCurrency } from '../utils/formatCurrency';
import { buildRateShareText, shareDate } from '../utils/shareTexts';
import { Text } from './AppText';
import BottomSheet from './BottomSheet';
import PaymentMethodsModal from './PaymentMethodsModal';
import PrimaryButton from './PrimaryButton';
import WhatsAppButton from './WhatsAppButton';

export default function ShareCalculationModal({ visible, onClose, calculation }) {
  return (
    <BottomSheet visible={visible} onClose={onClose} title={calculation.isExpanded ? 'Compartir cálculo' : 'Compartir tasa'} scrollable>
      <ShareOptions calculation={calculation} />
    </BottomSheet>
  );
}

function ShareOptions({ calculation }) {
  const { colors } = useTheme();
  const { paymentMethods, loading, refreshPaymentMethods } = usePayment();
  useEffect(() => {
    refreshPaymentMethods();
  }, [refreshPaymentMethods]);
  const [showPayment, setShowPayment] = useState(false);
  const { copied, copy } = useShareClipboard();
  const { id, title, isExpanded, foreignAmount, currency, bsAmount, rate } = calculation;
  const message = buildRateShareText(calculation);
  const mobileMethods = paymentMethods.filter((m) => m.type === 'pago_movil');
  const [first] = mobileMethods;
  const PaymentIcon = first || loading ? Phone : Plus;
  const CopyIcon = copied === 'summary' ? Check : Copy;
  const copyLabel = isExpanded ? 'Copiar cálculo de Kuanto' : 'Copiar tasa de Kuanto';

  return (
    <View style={styles.content}>
      <View style={[styles.preview, { backgroundColor: colors.card, borderColor: colors.glassBorder }]}>
        <Text style={[styles.caption, { color: colors.textSecondary }]}>
          {isExpanded ? `${foreignAmount} ${currency}` : title}
        </Text>
        <Text style={[styles.amount, { color: colors.textPrimary }]}>
          Bs. {isExpanded ? bsAmount : formatCurrency(rate)}
        </Text>
        <Text style={[styles.detail, { color: colors.textSecondary }]}>
          {isExpanded && `${title} · Bs. ${formatCurrency(rate)}\n`}{shareDate(calculation)}
        </Text>
      </View>
      <PrimaryButton
        label={copied === 'summary' ? 'Copiado' : copyLabel}
        icon={<CopyIcon size={17} color={colors.cta(id).text} />}
        accent={id}
        onPress={() => copy('summary', message)}
      />
      <WhatsAppButton message={message} />
      <View style={[styles.options, { borderColor: colors.glassBorder }]}>
        <Pressable accessibilityRole="button" disabled={loading} onPress={() => setShowPayment(true)} style={styles.option}>
          <PaymentIcon size={18} color={colors.textPrimary} />
          <View style={styles.paymentInfo}>
            <Text style={[styles.optionLabel, { color: colors.textPrimary }]}>
              {first || loading ? 'Pago Móvil' : 'Agregar Pago Móvil'}
            </Text>
            {first && (
              <Text style={[styles.detail, { color: colors.textSecondary }]}>
                {mobileMethods.length > 1
                  ? `${mobileMethods.length} guardados`
                  : `${shortBankName(first.bankName)} · •••• ${first.phoneNumber?.slice(-4)}`}
              </Text>
            )}
          </View>
          <ChevronRight size={18} color={colors.textSecondary} />
        </Pressable>
        {isExpanded && paymentMethods.filter((m) => m.type !== 'pago_movil').map((m) => (
          <Pressable
            key={m.id}
            accessibilityRole="button"
            style={styles.option}
            onPress={() => copy(m.id, buildRateShareText({ ...calculation, paymentMethod: m }))}
          >
            <CreditCard size={18} color={colors.textPrimary} />
            <Text style={[styles.optionLabel, { flex: 1, color: colors.textPrimary }]}>
              {copied === m.id ? 'Copiado' : 'Copiar transferencia'} · {m.bankName} · {m.accountNumber?.slice(-4)}
            </Text>
          </Pressable>
        ))}
      </View>
      <PaymentMethodsModal visible={showPayment} onClose={() => setShowPayment(false)} calculation={calculation} />
    </View>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: 20, paddingTop: 4 },
  preview: { borderRadius: 20, borderWidth: 1, padding: 18, gap: 4, marginBottom: 18 },
  caption: { fontSize: 16, fontWeight: '600' },
  amount: { fontSize: 28, fontWeight: '800', letterSpacing: -0.5 },
  detail: { fontSize: 14, lineHeight: 20, marginTop: 4 },
  options: { marginTop: 12, paddingTop: 8, borderTopWidth: 1 },
  option: { flexDirection: 'row', gap: 10, alignItems: 'center', minHeight: 48, paddingHorizontal: 6 },
  paymentInfo: { flex: 1, paddingVertical: 6 },
  optionLabel: { fontSize: 15, fontWeight: '600' },
});
