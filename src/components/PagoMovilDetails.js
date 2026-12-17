import { Pressable, StyleSheet, View } from 'react-native';
import useShareClipboard from '../hooks/useShareClipboard';
import { Check, Copy } from 'lucide-react-native';
import { useTheme } from '../theme/ThemeContext';
import { pagoMovilError, pagoMovilFields, pagoMovilText } from '../utils/pagoMovil';
import { Text } from './AppText';
import PrimaryButton from './PrimaryButton';
import WhatsAppButton from './WhatsAppButton';

export default function PagoMovilDetails({ method, calculation, onEdit }) {
  const { colors } = useTheme();
  const { copied, copy } = useShareClipboard();
  const fields = pagoMovilFields(method, calculation?.bsAmount);
  if (!fields) {
    const error = pagoMovilError(method);
    return (
      <View style={{ gap: 12, marginTop: 12 }}>
        <Text style={{ color: colors.textSecondary }}>{method.bankName} · {method.phoneNumber}</Text>
        <Text style={{ color: colors.textSecondary }}>{error || 'Introduce un monto mayor que cero en la calculadora.'}</Text>
        {error && <PrimaryButton label="Completar datos" onPress={onEdit} />}
      </View>
    );
  }

  const row = (key, label, display) => (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Copiar ${label}: ${display}`}
      style={[styles.row, { borderColor: colors.divider }]}
      onPress={() => copy(key, fields[key])}
    >
      <View style={{ flex: 1 }}>
        <Text style={[styles.label, { color: colors.textPrimary }]}>{label}</Text>
        <Text style={[styles.value, { color: colors.textSecondary }]}>{display}</Text>
      </View>
      <Text style={[styles.link, { color: colors.textPrimary }]}>{copied === key ? 'Copiado' : 'Copiar'}</Text>
    </Pressable>
  );

  const Icon = copied === 'all' ? Check : Copy;
  const message = pagoMovilText(fields);
  return (
    <View>
      {row('bank', 'Destino', `${method.bankName} · ${fields.bank}`)}
      {row('document', /^[JG]/.test(fields.document) ? 'RIF' : fields.document.startsWith('P') ? 'Pasaporte' : 'Cédula',
        `${fields.document[0]}-${fields.document.slice(1)}`)}
      {row('phone', 'Teléfono', fields.phone.replace(/^(\d{4})(\d{3})(\d{4})$/, '$1-$2-$3'))}
      {calculation && row('amount', 'Monto', `Bs. ${calculation.bsAmount} / ${calculation.foreignAmount} ${calculation.currency}`)}
      <PrimaryButton
        style={styles.copyAll}
        label={copied === 'all' ? 'Datos copiados' : 'Copiar todos'}
        icon={<Icon size={17} color={colors.cta('usd').text} />}
        onPress={() => copy('all', message)}
      />
      <WhatsAppButton message={message} />
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 12, borderBottomWidth: 1 },
  label: { fontSize: 15, fontWeight: '700' },
  value: { marginTop: 3, fontSize: 15 },
  link: { fontSize: 14, fontWeight: '700', textDecorationLine: 'underline' },
  copyAll: { marginTop: 16 },
});
