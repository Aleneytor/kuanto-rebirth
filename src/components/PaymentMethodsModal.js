/**
 * "Tus Datos de Pago" — CRUD de Pago Móvil / cuentas, y compartirlos.
 * Portado de components/PaymentMethodsModal de la web. Todo se guarda
 * localmente en el dispositivo.
 */
import { useState } from 'react';
import { Alert, Pressable, StyleSheet, View } from 'react-native';
import { Image } from 'expo-image';
import * as Clipboard from 'expo-clipboard';
import * as Haptics from 'expo-haptics';
import {
  ArrowLeft,
  Building2,
  CheckCircle,
  ChevronDown,
  CreditCard,
  Edit2,
  FileText,
  Phone,
  Plus,
  Search,
  Share2,
  ShieldCheck,
  Trash2,
  User,
} from 'lucide-react-native';
import { Text } from './AppText';
import BottomSheet, { SheetFlatList, SheetScrollView, SheetTextInput } from './BottomSheet';
import PrimaryButton from './PrimaryButton';
import { useTheme, useThemedStyles } from '../theme/ThemeContext';
import { usePayment } from '../context/PaymentContext';
import { useToast } from '../context/ToastContext';
import { ACCOUNT_TYPES, BANK_LOGOS, VENEZUELAN_BANKS } from '../constants/banks';
import { buildPaymentShareText } from '../utils/shareTexts';
import { shareText } from '../services/appActions';

const EMPTY_FORM = {
  type: '',
  bankCode: '',
  bankName: '',
  accountNumber: '',
  phoneNumber: '',
  holderName: '',
  holderId: '',
};

function BankLogo({ code, size, colors }) {
  if (BANK_LOGOS[code]) {
    return <Image source={BANK_LOGOS[code]} style={{ width: size, height: size, borderRadius: 8 }} contentFit="contain" />;
  }
  return <Building2 size={size * 0.7} color={colors.bcvGreen} />;
}

function BankPicker({ selectedCode, selectedName, onSelect, colors }) {
  const styles = useThemedStyles(createStyles);
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState('');
  const filtered = VENEZUELAN_BANKS.filter(
    (b) => b.name.toLowerCase().includes(search.toLowerCase()) || b.code.includes(search)
  );
  return (
    <>
      <Pressable
        onPress={() => {
          setOpen(true);
          Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
        }}
        style={[styles.input, styles.bankPickerBtn, { backgroundColor: colors.card, borderColor: colors.glassBorder }]}
      >
        <Text style={{ color: selectedName ? colors.textPrimary : colors.textSecondary, fontSize: 16 }}>
          {selectedName || 'Seleccionar banco'}
        </Text>
        <ChevronDown size={20} color={colors.textSecondary} />
      </Pressable>
      <BottomSheet
        visible={open}
        onClose={() => setOpen(false)}
        onDismissed={() => setSearch('')}
        size="large"
        title="Seleccionar banco"
      >
            <View style={[styles.bankSearch, { backgroundColor: colors.card, borderColor: colors.glassBorder }]}>
              <Search size={18} color={colors.textSecondary} />
              <SheetTextInput
                value={search}
                onChangeText={setSearch}
                placeholder="Buscar banco..."
                placeholderTextColor={colors.textSecondary}
                style={[styles.bankSearchInput, { color: colors.textPrimary }]}
              />
            </View>
            <SheetFlatList
            style={{ flex: 1 }}
              data={filtered}
              keyExtractor={(b) => b.code}
              keyboardShouldPersistTaps="handled"
              renderItem={({ item }) => (
                <Pressable
                  onPress={() => {
                    onSelect(item);
                    setOpen(false);
                  }}
                  style={[
                    styles.bankItem,
                    { borderBottomColor: colors.divider },
                    selectedCode === item.code && { backgroundColor: `${colors.bcvGreen}15` },
                  ]}
                >
                  <View style={styles.bankItemIcon}>
                    <BankLogo code={item.code} size={36} colors={colors} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.bankItemName, { color: colors.textPrimary }]}>{item.name}</Text>
                    <Text style={{ color: colors.textSecondary, fontSize: 12 }}>{item.code}</Text>
                  </View>
                  {selectedCode === item.code && <CheckCircle size={20} color={colors.bcvGreen} />}
                </Pressable>
              )}
            />
      </BottomSheet>
    </>
  );
}

export default function PaymentMethodsModal({ visible, onClose }) {
  const styles = useThemedStyles(createStyles);
  const { colors } = useTheme();
  const { showToast } = useToast();
  const { paymentMethods, loading, savePaymentMethod, updatePaymentMethod, deletePaymentMethod } = usePayment();
  const [view, setView] = useState('list');
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [isTransfer, setIsTransfer] = useState(false);
  const isFirstMethod = visible && !loading && paymentMethods.length === 0;
  // El primer uso va directo al formulario; con métodos guardados se conserva
  // la lista para poder compartir, editar o añadir otro.
  const currentView = isFirstMethod && view === 'list' ? 'form' : view;

  const resetForm = () => {
    setForm(EMPTY_FORM);
    setIsTransfer(false);
    setEditingId(null);
    setView('list');
  };

  const startEdit = (m) => {
    setForm({ ...m, holderId: m.holderId || '' });
    setEditingId(m.id);
    setIsTransfer(m.type !== 'pago_movil');
    setView('form');
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
  };

  const share = async (m) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    const text = buildPaymentShareText(m);
    const ok = await shareText(text, 'Mis Datos de Pago');
    if (!ok) {
      await Clipboard.setStringAsync(text);
      showToast('Datos Copiado Exitosamente', 'success');
    }
  };

  const confirmDelete = (id) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    Alert.alert('¿Eliminar Datos?', '¿Realmente quieres eliminar tus datos?', [
      { text: 'NO', style: 'cancel' },
      {
        text: 'SI',
        style: 'destructive',
        onPress: async () => {
          try {
            Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
            await deletePaymentMethod(id);
          } catch {
            Alert.alert('Error', 'No se pudo eliminar el método de pago');
          }
        },
      },
    ]);
  };

  // Validación igual a la web.
  const save = async () => {
    if (!form.bankCode && !form.bankName) return Alert.alert('Falta información', 'Por favor ingresa el nombre del banco');
    if (!form.holderName || !form.holderId) return Alert.alert('Falta información', 'Por favor completa Nombre y Cédula/RIF');
    if (form.type === 'pago_movil') {
      if (!form.phoneNumber) return Alert.alert('Falta información', 'El número de teléfono es obligatorio para Pago Móvil');
    } else if (!form.accountNumber) {
      return Alert.alert('Falta información', 'El número de cuenta es obligatorio para transferencias');
    }
    try {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      if (editingId) await updatePaymentMethod(editingId, form);
      else await savePaymentMethod(form);
      resetForm();
    } catch (e) {
      console.error('Error saving payment method:', e);
      Alert.alert('Error', 'No se pudo guardar el método de pago');
    }
  };

  const typeButton = (selected, onPress, Icon, label) => (
    <Pressable
      onPress={onPress}
      style={[
        styles.typeBtn,
        { borderColor: colors.glassBorder, backgroundColor: colors.card },
        selected && { backgroundColor: colors.selectedFill, borderColor: colors.tint(0.15) },
      ]}
    >
      <Icon size={24} color={colors.textSecondary} />
      <Text style={[styles.typeBtnText, { color: selected ? colors.textPrimary : colors.textSecondary }]}>{label}</Text>
    </Pressable>
  );

  const subType = (value, label) => (
    <Pressable
      onPress={() => {
        Haptics.selectionAsync();
        setForm({ ...form, type: value });
      }}
      style={[
        styles.subTypeBtn,
        { backgroundColor: colors.card, borderColor: colors.glassBorder },
        form.type === value && { backgroundColor: colors.selectedFill, borderColor: colors.tint(0.15), borderWidth: 2 },
      ]}
    >
      <Text style={{ color: form.type === value ? colors.textPrimary : colors.textSecondary, fontWeight: '600' }}>{label}</Text>
    </Pressable>
  );

  const field = (label, key, props = {}) => (
    <>
      <Text style={[styles.label, { color: colors.textPrimary }]}>{label}</Text>
      <SheetTextInput
        value={form[key]}
        placeholderTextColor={colors.textSecondary}
        style={[styles.input, { backgroundColor: colors.card, color: colors.textPrimary, borderColor: colors.glassBorder }]}
        {...props}
      />
    </>
  );

  const onlyDigits = (key) => (v) => setForm({ ...form, [key]: v.replace(/[^0-9]/g, '') });

  return (
    <BottomSheet
      visible={visible}
      onClose={onClose}
      size="large"
      // Al cerrar se descarta el formulario a medias: la próxima vez abre la lista.
      onDismissed={resetForm}
      title={currentView === 'form' ? (editingId ? 'Editar método' : 'Agregar método') : 'Tus datos de pago'}
      headerLeft={
        currentView === 'form' ? (
          <Pressable onPress={isFirstMethod ? onClose : resetForm} hitSlop={10} style={{ marginLeft: -4 }}>
            <ArrowLeft size={24} color={colors.textPrimary} />
          </Pressable>
        ) : null
      }
    >

        {currentView === 'list' ? (
          <SheetScrollView style={{ flex: 1 }} contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
            {paymentMethods.length === 0 ? (
              <View style={styles.empty}>
                <ShieldCheck size={64} color={colors.bcvGreen} />
                <Text style={[styles.emptyText, { color: colors.textPrimary }]}>Guarda y luego comparte tus metodos de pago.</Text>
                <Text style={[styles.emptySub, { color: colors.textSecondary }]}>
                  La información se guarda de forma segura unicamente en tu dispositivo
                </Text>
              </View>
            ) : (
              paymentMethods.map((m) => (
                <View key={m.id} style={[styles.card, { backgroundColor: colors.card, borderColor: colors.glassBorder }]}>
                  <View style={styles.cardHeader}>
                    <View style={styles.cardIcon}>
                      <BankLogo code={m.bankCode} size={48} colors={colors} />
                    </View>
                    <View style={styles.cardActions}>
                      <Pressable onPress={() => share(m)} style={[styles.actionBtn, { backgroundColor: `${colors.bcvGreen}20` }]}>
                        <Share2 size={20} color={colors.bcvGreen} />
                      </Pressable>
                      <Pressable onPress={() => startEdit(m)} style={[styles.actionBtn, { backgroundColor: `${colors.euroBlue}15` }]}>
                        <Edit2 size={20} color={colors.euroBlue} />
                      </Pressable>
                      <Pressable onPress={() => confirmDelete(m.id)} style={[styles.actionBtn, { backgroundColor: colors.dangerSoft }]}>
                        <Trash2 size={20} color={colors.danger} />
                      </Pressable>
                    </View>
                  </View>
                  <Text style={[styles.bankName, { color: colors.textPrimary }]}>
                    {VENEZUELAN_BANKS.find((b) => b.code === m.bankCode)?.name || m.bankName}
                  </Text>
                  <Text style={[styles.accountType, { color: colors.textSecondary }]}>
                    {ACCOUNT_TYPES.find((t) => t.value === m.type)?.label}
                  </Text>
                  <View style={{ gap: 6, marginTop: 10 }}>
                    {m.type !== 'pago_movil' && (
                      <View style={styles.detailRow}>
                        <CreditCard size={14} color={colors.textSecondary} />
                        <Text style={[styles.detailText, { color: colors.textSecondary }]}>{m.accountNumber}</Text>
                      </View>
                    )}
                    {!!m.phoneNumber && (
                      <View style={styles.detailRow}>
                        <Phone size={14} color={colors.textSecondary} />
                        <Text style={[styles.detailText, { color: colors.textSecondary }]}>{m.phoneNumber}</Text>
                      </View>
                    )}
                    <View style={styles.detailRow}>
                      <User size={14} color={colors.textSecondary} />
                      <Text style={[styles.detailText, { color: colors.textSecondary }]}>{m.holderName}</Text>
                    </View>
                    {!!m.holderId && (
                      <View style={styles.detailRow}>
                        <FileText size={14} color={colors.textSecondary} />
                        <Text style={[styles.detailText, { color: colors.textSecondary }]}>{m.holderId}</Text>
                      </View>
                    )}
                  </View>
                </View>
              ))
            )}
            <PrimaryButton
              onPress={() => {
                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
                setForm(EMPTY_FORM);
                setIsTransfer(false);
                setEditingId(null);
                setView('form');
              }}
              accent="usd"
              icon={<Plus size={18} color={colors.cta('usd').text} />}
              label="Agregar método de pago"
              style={styles.addBtn}
            />
          </SheetScrollView>
        ) : (
          <>
            <SheetScrollView
              style={{ flex: 1 }}
              contentContainerStyle={styles.scroll}
              keyboardShouldPersistTaps="handled"
              showsVerticalScrollIndicator={false}
            >
              <Text style={[styles.label, { color: colors.textPrimary, marginTop: 0 }]}>¿Qué desea agregar?</Text>
              <View style={{ gap: 12 }}>
                {typeButton(
                  form.type === 'pago_movil' && !isTransfer,
                  () => {
                    Haptics.selectionAsync();
                    if (form.type === 'pago_movil' && !isTransfer) setForm({ ...form, type: '' });
                    else {
                      setForm({ ...form, type: 'pago_movil' });
                      setIsTransfer(false);
                    }
                  },
                  Phone,
                  'Pago Móvil'
                )}
                {typeButton(
                  isTransfer,
                  () => {
                    Haptics.selectionAsync();
                    if (isTransfer) {
                      setIsTransfer(false);
                      setForm({ ...form, type: '' });
                    } else {
                      setIsTransfer(true);
                      if (form.type === 'pago_movil') setForm({ ...form, type: '' });
                    }
                  },
                  Building2,
                  'Transferencia Bancaria'
                )}
                {isTransfer && (
                  <View>
                    <Text style={[styles.subLabel, { color: colors.textSecondary }]}>Seleccione el tipo de cuenta:</Text>
                    <View style={{ flexDirection: 'row', gap: 12 }}>
                      {subType('cuenta_corriente', 'Corriente')}
                      {subType('cuenta_ahorro', 'Ahorro')}
                    </View>
                  </View>
                )}
              </View>

              {!!form.type && (
                <View>
                  <View style={styles.separator} />
                  <Text style={[styles.label, { color: colors.textPrimary }]}>Banco</Text>
                  <BankPicker
                    selectedCode={form.bankCode}
                    selectedName={form.bankName}
                    colors={colors}
                    onSelect={(b) => {
                      setForm({ ...form, bankCode: b.code, bankName: b.name });
                      Haptics.selectionAsync();
                    }}
                  />
                  {field('Nombre y Apellido', 'holderName', {
                    placeholder: 'Ej: Juan Pérez',
                    onChangeText: (v) => setForm({ ...form, holderName: v }),
                  })}
                  {field('Cédula o RIF', 'holderId', {
                    placeholder: 'Ej: 12345678',
                    keyboardType: 'numeric',
                    onChangeText: onlyDigits('holderId'),
                  })}
                  {form.type === 'pago_movil'
                    ? field('Teléfono Celular *', 'phoneNumber', {
                        placeholder: '04121234567',
                        keyboardType: 'phone-pad',
                        maxLength: 11,
                        onChangeText: onlyDigits('phoneNumber'),
                      })
                    : field('Número de Cuenta *', 'accountNumber', {
                        placeholder: '0102...',
                        keyboardType: 'numeric',
                        maxLength: 20,
                        onChangeText: onlyDigits('accountNumber'),
                      })}
                </View>
              )}
            </SheetScrollView>
            <View style={styles.navButtons}>
              <PrimaryButton
                variant="secondary"
                label="Cancelar"
                onPress={isFirstMethod ? onClose : resetForm}
                style={styles.flex1}
              />
              <PrimaryButton
                onPress={form.type ? save : undefined}
                accent="usd"
                label={editingId ? 'Actualizar' : 'Guardar'}
                style={[styles.flex1, !form.type && styles.saveDisabled]}
              />
            </View>
          </>
        )}
    </BottomSheet>
  );
}

const createStyles = (colors) => StyleSheet.create({
  scroll: { paddingHorizontal: 20, paddingTop: 4, paddingBottom: 40 },
  empty: { alignItems: 'center', paddingVertical: 40, gap: 12 },
  emptyText: { fontSize: 18, fontWeight: '700', textAlign: 'center' },
  emptySub: { fontSize: 14, textAlign: 'center' },
  card: { borderRadius: 20, padding: 20, borderWidth: 1, marginBottom: 16 },
  cardHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 },
  cardIcon: { width: 56, height: 56, borderRadius: 14, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  cardActions: { flexDirection: 'row', gap: 8 },
  actionBtn: { padding: 10, borderRadius: 12 },
  bankName: { fontSize: 18, fontWeight: '700' },
  accountType: { fontSize: 13, fontWeight: '500' },
  detailRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  detailText: { fontSize: 14 },
  addBtn: { alignSelf: 'stretch', marginTop: 8 },
  label: { fontSize: 14, fontWeight: '700', marginTop: 16, marginBottom: 8 },
  subLabel: { fontSize: 13, marginBottom: 8, marginTop: 4 },
  typeBtn: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 16, borderRadius: 16, borderWidth: 1 },
  typeBtnText: { fontSize: 16, fontWeight: '600' },
  subTypeBtn: { flex: 1, alignItems: 'center', paddingVertical: 14, borderRadius: 14, borderWidth: 1 },
  separator: { height: 1, backgroundColor: colors.tint(0.08), marginVertical: 20 },
  input: { borderRadius: 14, borderWidth: 1, paddingHorizontal: 16, paddingVertical: 14, fontSize: 16 },
  bankPickerBtn: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  navButtons: { flexDirection: 'row', gap: 12, paddingHorizontal: 20, paddingTop: 12 },
  flex1: { flex: 1 },
  saveDisabled: { opacity: 0.4 },
  bankSearch: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginHorizontal: 16,
    marginBottom: 12,
    paddingHorizontal: 14,
    borderRadius: 14,
    borderWidth: 1,
  },
  bankSearchInput: { flex: 1, paddingVertical: 12, fontSize: 15 },
  bankItem: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 20, paddingVertical: 12, borderBottomWidth: 1 },
  bankItemIcon: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  bankItemName: { fontSize: 15, fontWeight: '600' },
});
