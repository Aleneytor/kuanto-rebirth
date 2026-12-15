/**
 * "HISTORIAL DE PRECIOS" (últimos 30 días) + "Exportar Excel".
 * Portado de components/HistoryModal de la web.
 */
import { useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';
import { AlertTriangle, Calendar, ChevronLeft, DollarSign, Download, Euro } from 'lucide-react-native';
import { Text } from './AppText';
import BottomSheet, { SheetFlatList } from './BottomSheet';
import DatePickerModal from './DatePickerModal';
import GapCard from './GapCard';
import SegmentedControl from './SegmentedControl';
import PrimaryButton from './PrimaryButton';
import UsdtIcon from './icons/UsdtIcon';
import { useTheme, useThemedStyles } from '../theme/ThemeContext';
import { useToast } from '../context/ToastContext';
import { exportToExcel, fetchAndPrepareExportData } from '../services/exportService';

const formatShortDate = (ymd) => {
  if (!ymd) return '';
  const d = new Date(ymd + 'T00:00:00');
  return `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}/${String(d.getFullYear()).substr(-2)}`;
};
const formatValue = (v) =>
  v ? v.toLocaleString('es-VE', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : '—';
const DETAIL_TABS = [
  { id: 'gap', label: 'Brecha' },
  { id: 'history', label: 'Historial' },
];

export default function HistoryModal({
  visible,
  onClose,
  rates,
  usdtHistory,
  gapRates,
  isHistorical,
  selectedDate,
  onReset,
  tab,
  onTabChange,
}) {
  const styles = useThemedStyles(createStyles);
  const { colors } = useTheme();
  const { showToast } = useToast();
  const [mode, setMode] = useState('list');
  const [from, setFrom] = useState(() => {
    const d = new Date();
    d.setMonth(d.getMonth() - 1);
    return d;
  });
  const [to, setTo] = useState(new Date());
  const [busy, setBusy] = useState(false);
  const [busyText, setBusyText] = useState('');
  const [picker, setPicker] = useState(null); // 'from' | 'to' | null

  // Une historial BCV + USDT por fecha.
  const rows = useMemo(() => {
    if (!rates?.history && !usdtHistory) return [];
    const byDate = {};
    rates?.history?.forEach((r) => {
      byDate[r.date] = { date: r.date, usd: r.usd, eur: r.eur, usdt: null };
    });
    usdtHistory?.forEach((r) => {
      if (byDate[r.date]) byDate[r.date].usdt = r.usdt;
      else byDate[r.date] = { date: r.date, usd: null, eur: null, usdt: r.usdt };
    });
    return Object.values(byDate).sort((a, b) => new Date(b.date) - new Date(a.date));
  }, [rates, usdtHistory]);

  const latest = rows.slice(0, 30);

  const generate = async () => {
    if (busy) return;
    if (from > to) {
      showToast('La fecha de inicio no puede ser mayor a la final', 'error');
      return;
    }
    setBusy(true);
    setBusyText('Obteniendo datos...');
    try {
      const data = await fetchAndPrepareExportData(from, to);
      if (data.length === 0) {
        showToast('No hay datos disponibles para este rango', 'info');
        setBusy(false);
        return;
      }
      setBusyText('Generando Excel...');
      await exportToExcel(data);
      showToast('Archivo generado correctamente', 'success');
      onClose();
    } catch (e) {
      console.error(e);
      showToast('Error al generar el archivo', 'error');
    } finally {
      setBusy(false);
      setBusyText('');
    }
  };

  const dateField = (label, value, which) => (
    <View style={{ marginBottom: 16 }}>
      <Text style={[styles.fieldLabel, { color: colors.textSecondary }]}>{label}</Text>
      <Pressable onPress={() => setPicker(which)} style={[styles.dateField, { borderColor: colors.glassBorder }]}>
        <Calendar size={20} color={colors.textPrimary} />
        <Text style={[styles.dateFieldText, { color: colors.textPrimary }]}>{value.toLocaleDateString('es-VE')}</Text>
      </Pressable>
    </View>
  );

  return (
    <BottomSheet
      visible={visible}
      onClose={onClose}
      size="large"
      // Cada apertura empieza en la vista "lista".
      onDismissed={() => {
        setMode('list');
        setPicker(null);
      }}
      title={
        mode === 'export' ? (
          'Exportar Excel'
        ) : (
          <SegmentedControl options={DETAIL_TABS} value={tab} onChange={onTabChange} motion="quick" />
        )
      }
      headerLeft={
        mode === 'export' ? (
          <Pressable onPress={() => setMode('list')} hitSlop={10} style={styles.backBtn}>
            <ChevronLeft size={24} color={colors.textPrimary} />
          </Pressable>
        ) : null
      }
    >
      {mode === 'list' ? (
        <View style={styles.body}>
          {tab === 'gap' ? (
            <View style={styles.gapBody}>
              <GapCard rates={gapRates} isHistorical={isHistorical} selectedDate={selectedDate} onReset={onReset} />
            </View>
          ) : (
            <>
              <View style={[styles.tableHeader, { borderColor: colors.divider }]}>
                <Text style={[styles.th, { flex: 0.8, color: colors.textSecondary }]}>FECHA</Text>
                <RateColumnHeader label="USD" color={colors.bcvGreen} icon={<DollarSign size={15} color={colors.bcvGreen} strokeWidth={2.7} />} styles={styles} />
                <RateColumnHeader label="EUR" color={colors.euroBlue} icon={<Euro size={15} color={colors.euroBlue} strokeWidth={2.7} />} styles={styles} />
                <RateColumnHeader label="USDT" color={colors.parallelOrange} icon={<UsdtIcon size={15} color={colors.parallelOrange} />} styles={styles} />
              </View>
              <SheetFlatList
                style={{ flex: 1 }}
                contentContainerStyle={styles.historyListContent}
                data={latest}
                keyExtractor={(i) => i.date}
                showsVerticalScrollIndicator={false}
                renderItem={({ item, index }) => (
                  <View
                    style={[
                      styles.row,
                      { borderBottomColor: colors.divider },
                      index % 2 === 1 && { backgroundColor: colors.tint(0.02) },
                    ]}
                  >
                    <Text style={[styles.td, { flex: 0.8, color: colors.textSecondary }]}>{formatShortDate(item.date)}</Text>
                    <Text style={[styles.td, styles.right, { color: colors.textPrimary }]}>{formatValue(item.usd)}</Text>
                    <Text style={[styles.td, styles.right, { color: colors.textPrimary }]}>{formatValue(item.eur)}</Text>
                    <Text style={[styles.td, styles.right, { color: colors.textPrimary }]}>{formatValue(item.usdt)}</Text>
                  </View>
                )}
              />
            </>
          )}
        </View>
      ) : (
        <View style={[styles.body, { paddingHorizontal: 20, paddingTop: 8 }]}>
          <View style={styles.warning}>
            <AlertTriangle size={18} color={colors.parallelOrange} />
            <Text style={[styles.warningText, { color: colors.textSecondary }]}>
              El reporte incluye tasas del BCV (USD/EUR) y Promedio USDT.
            </Text>
          </View>
          {dateField('Desde', from, 'from')}
          {dateField('Hasta', to, 'to')}
        </View>
      )}

      {(mode === 'export' || tab === 'history') && (
        <View pointerEvents="box-none" style={styles.floatingAction}>
          {mode === 'list' ? (
            <PrimaryButton
              label="Descargar historial en Excel"
              icon={<Download size={17} color={colors.cta('usd').text} />}
              onPress={() => setMode('export')}
              style={styles.downloadBtn}
            />
          ) : (
            <PrimaryButton
              label={busy ? busyText : 'Generar y descargar'}
              icon={busy ? <ActivityIndicator size="small" color={colors.cta('usd').text} /> : <Download size={17} color={colors.cta('usd').text} />}
              onPress={generate}
              style={[styles.downloadBtn, busy && { opacity: 0.7 }]}
            />
          )}
        </View>
      )}

      <DatePickerModal
        visible={picker !== null}
        onClose={() => setPicker(null)}
        selectedDate={picker === 'from' ? from : to}
        onSelectDate={(d) => (picker === 'from' ? setFrom(d) : setTo(d))}
      />
    </BottomSheet>
  );
}

function RateColumnHeader({ label, color, icon, styles }) {
  return (
    <View style={[styles.rateHeader, { flex: 1 }]}>
      <View style={styles.rateIcon}>{icon}</View>
      <Text style={[styles.rateHeaderText, { color }]}>{label}</Text>
    </View>
  );
}

const createStyles = (colors) => StyleSheet.create({
  body: { flex: 1 },
  gapBody: { paddingHorizontal: 20, paddingTop: 4 },
  backBtn: { marginLeft: -6 },
  tableHeader: {
    flexDirection: 'row',
    paddingHorizontal: 16,
    paddingVertical: 10,
    backgroundColor: colors.tint(0.05),
    borderBottomWidth: 1,
  },
  th: { flex: 1, fontSize: 11, fontWeight: '800' },
  rateHeader: { flexDirection: 'row', justifyContent: 'flex-end', alignItems: 'center', gap: 5 },
  rateIcon: { width: 18, height: 18, alignItems: 'center', justifyContent: 'center' },
  rateHeaderText: { fontSize: 11, fontWeight: '800' },
  right: { flex: 1, textAlign: 'right' },
  row: { flexDirection: 'row', paddingHorizontal: 16, paddingVertical: 12, borderBottomWidth: 1 },
  td: { flex: 1, fontSize: 14, fontWeight: '500' },
  historyListContent: { paddingBottom: 84 },
  warning: { flexDirection: 'row', gap: 10, alignItems: 'center', marginBottom: 20 },
  warningText: { flex: 1, fontSize: 13 },
  fieldLabel: { fontSize: 13, fontWeight: '700', marginBottom: 8 },
  dateField: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 16, borderRadius: 16, borderWidth: 1 },
  dateFieldText: { fontSize: 16, fontWeight: '600' },
  floatingAction: { position: 'absolute', left: 0, right: 0, bottom: 24, alignItems: 'center' },
  downloadBtn: { alignSelf: 'center' },
});
