/**
 * "Actividad Histórica" — gráfico de BCV USD / BCV EUR / USDT.
 * Portado de components/HistoryChart de la web. Diseño alineado con las
 * tasas de la portada (títulos en mayúsculas, monto grande, sin cajas). Gráfico: Apache ECharts
 * (@wuba/react-native-echarts, renderizador SVG).
 *
 * Cálculos conservados:
 *  - Rangos 7D / 1M / 1A / TODO, con navegación hacia atrás por bloques.
 *  - Estadísticas: actual, mín, máx.
 *  - % de variación = (valor seleccionado o actual - valor más antiguo del rango)
 *    / valor más antiguo * 100.
 */
import { useCallback, useEffect, useMemo, useState } from 'react';
import { LayoutAnimation, Pressable, StyleSheet, View } from 'react-native';
import * as Haptics from 'expo-haptics';
import Animated, {
  Easing,
  interpolateColor,
  ReduceMotion,
  useAnimatedStyle,
  useSharedValue,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import EChart, { echarts } from './EChart';
import { DollarSign, Euro, RotateCcw, TrendingDown, TrendingUp } from 'lucide-react-native';
import { Text } from './AppText';
import PrimaryButton from './PrimaryButton';
import SegmentedControl from './SegmentedControl';
import PeriodNavigator from './PeriodNavigator';
import UsdtIcon from './icons/UsdtIcon';
import { useTheme, useThemedStyles } from '../theme/ThemeContext';
import { formatCurrency, formatPercent } from '../utils/formatCurrency';
import { FONTS } from '../theme/fonts';
import { SPACE } from '../theme/spacing';
import { MONTHS_SHORT, VET_OFFSET_MS, WEEKDAYS_SHORT } from '../utils/dates';

const RANGES = [
  { id: '7D', label: '7D', days: 7 },
  { id: '1M', label: '1M', days: 30 },
  { id: '1A', label: '1A', days: 365 },
  { id: 'ALL', label: 'Todo', days: 'all' },
];
const CHART_HEIGHT = 240;
// Padding lateral de la hoja (ChartModal), aire arriba del gráfico y margen
// lateral de la zona táctil.
const SHEET_PADDING = 20;
const TAB_SPRING = { damping: 16, stiffness: 180, mass: 0.8, reduceMotion: ReduceMotion.System };
const CHART_TOP = 14;
const CHART_INSET = 22;
const DRAW_MS = 1100;
const PERIOD_NAV_HEIGHT = 58;

// El renderizador SVG de @wuba/react-native-echarts no aplica de forma fiable
// la transparencia de los hexadecimales de 8 dígitos (#RRGGBBAA). El color
// del área se expresa en rgba para que las paradas del degradado sean reales.
const withOpacity = (hex, opacity) => {
  const value = hex.replace('#', '');
  const r = parseInt(value.slice(0, 2), 16);
  const g = parseInt(value.slice(2, 4), 16);
  const b = parseInt(value.slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${opacity})`;
};

const ASSETS = [
  { id: 'usd', label: 'Dólar' },
  { id: 'eur', label: 'Euro' },
  { id: 'parallel', label: 'USDT' },
];

function AssetIcon({ id, color }) {
  if (id === 'eur') return <Euro color={color} size={16} strokeWidth={2.2} />;
  if (id === 'parallel') return <UsdtIcon color={color} size={16} />;
  return <DollarSign color={color} size={16} strokeWidth={2.2} />;
}

/** Prepara los puntos y estadísticas del gráfico (función pura, testeable). */
export function buildChartData({ historyData, usdtData, asset, rangeId, offsetDays, baseDate }) {
  let source;
  let key;
  if (asset === 'usd' || asset === 'eur') {
    source = historyData || [];
    key = asset;
  } else {
    source = usdtData || [];
    key = 'usdt';
  }
  if (!source || source.length === 0) return { data: [], stats: null };

  const range = RANGES.find((r) => r.id === rangeId) || RANGES[0];
  const end = baseDate ? new Date(baseDate) : new Date(Date.now() - VET_OFFSET_MS);
  end.setDate(end.getDate() - offsetDays);
  const endStr = end.toISOString().split('T')[0];
  const dateOf = (r) => r.date || r.created_at.split('T')[0];

  let hasOlder = false;
  let filtered = source.filter((r) => dateOf(r) <= endStr);
  if (typeof range.days === 'number') {
    const start = new Date(end);
    start.setDate(start.getDate() - range.days);
    const startStr = start.toISOString().split('T')[0];
    hasOlder = filtered.some((r) => r[key] > 0 && dateOf(r) < startStr);
    filtered = filtered.filter((r) => dateOf(r) >= startStr);
  }

  const valid = filtered.filter((r) => r[key] !== undefined && r[key] > 0);
  if (valid.length === 0) return { data: [], stats: null, hasOlder };

  const current = valid[0][key];
  const oldest = valid[valid.length - 1][key];
  let min = current;
  let max = current;
  valid.forEach((r) => {
    if (r[key] < min) min = r[key];
    if (r[key] > max) max = r[key];
  });
  const change = oldest > 0 ? ((current - oldest) / oldest) * 100 : 0;

  const points = valid
    .map((r) => {
      const raw = r.date || r.created_at;
      const ymd = raw.split('T')[0];
      const [y, m, d] = ymd.split('-');
      const dt = new Date(parseInt(y), parseInt(m) - 1, parseInt(d));
      return {
        value: parseFloat(r[key]),
        dateStr: `${d}/${m}/${y}`,
        label: `${parseInt(d, 10)} ${MONTHS_SHORT[dt.getMonth()]} ${y}`,
        displayHeaderDate: `${WEEKDAYS_SHORT[dt.getDay()]}, ${d} ${MONTHS_SHORT[dt.getMonth()]}`,
        rawDate: raw,
      };
    })
    .reverse();

  return {
    data: points,
    hasOlder,
    stats: {
      current,
      min,
      max,
      change,
      startDate: points[0].dateStr,
      endDate: points[points.length - 1].dateStr,
      startLabel: points[0].label,
      endLabel: points[points.length - 1].label,
      isNavigated: offsetDays > 0,
      oldestVal: oldest,
    },
  };
}

/**
 * Pestañas Dólar · Euro · USDT. Al cambiar, la barra de color se desliza
 * con un resorte hasta la nueva pestaña (y cambia de color), la pestaña
 * activa crece un poco y se ilumina, y su ícono sube y crece apenas.
 */
function AssetTabs({ asset, colorOf, onChange }) {
  const styles = useThemedStyles(createStyles);
  const [rowWidth, setRowWidth] = useState(0);
  const index = ASSETS.findIndex((a) => a.id === asset);
  const pos = useSharedValue(index);

  useEffect(() => {
    pos.set(withSpring(index, TAB_SPRING));
  }, [index, pos]);

  const tabWidth = rowWidth / ASSETS.length;
  const barWidth = tabWidth * 0.6;
  const palette = ASSETS.map((a) => colorOf(a.id));
  const barStyle = useAnimatedStyle(() => ({
    width: barWidth,
    backgroundColor: interpolateColor(pos.value, [0, 1, 2], palette),
    transform: [{ translateX: pos.value * tabWidth + (tabWidth - barWidth) / 2 }],
  }));

  return (
    <View style={styles.assetTabs} onLayout={(e) => setRowWidth(e.nativeEvent.layout.width)}>
      {ASSETS.map((a, i) => (
        <AssetTab key={a.id} item={a} active={i === index} color={palette[i]} onPress={() => i !== index && onChange(a.id)} />
      ))}
      {rowWidth > 0 && <Animated.View style={[styles.assetTabBar, barStyle]} />}
    </View>
  );
}

function AssetTab({ item, active, color, onPress }) {
  const styles = useThemedStyles(createStyles);
  const { colors } = useTheme();
  const progress = useSharedValue(active ? 1 : 0);
  const pop = useSharedValue(1);

  useEffect(() => {
    progress.set(withTiming(active ? 1 : 0, { duration: 260, reduceMotion: ReduceMotion.System }));
    if (active) {
      // Pequeño "respiro": crece apenas y vuelve, sin rebote.
      pop.set(
        withSequence(
          withTiming(1, { duration: 0 }),
          withTiming(1.08, { duration: 180, easing: Easing.out(Easing.quad), reduceMotion: ReduceMotion.System }),
          withTiming(1, { duration: 260, easing: Easing.inOut(Easing.quad), reduceMotion: ReduceMotion.System })
        )
      );
    }
  }, [active, progress, pop]);

  const innerStyle = useAnimatedStyle(() => ({
    opacity: 0.45 + progress.value * 0.55,
    transform: [{ scale: 0.94 + progress.value * 0.06 }],
  }));
  const iconStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: (pop.value - 1) * -20 }, { scale: pop.value }],
  }));

  return (
    <Pressable onPress={onPress} style={styles.assetTab}>
      <Animated.View style={[styles.assetTabInner, innerStyle]}>
        <Animated.View style={iconStyle}>
          <AssetIcon id={item.id} color={color} />
        </Animated.View>
        <Text style={[styles.assetTabText, { color: colors.textPrimary }]}>{item.label}</Text>
      </Animated.View>
    </Pressable>
  );
}

/** 7D · 1M · 1A · Todo: la píldora blanca se desliza con resorte y el texto se aclara. */
/**
 * ‹ periodo ›. Las flechas se hunden al tocarlas y dan un empujón hacia su
 * lado; el texto del periodo entra deslizándose desde ese mismo lado.
 */
// Mantiene la navegación montada para que, al elegir “Todo”, reduzca su alto
// y escala antes de dejar espacio al contenido que queda debajo.
function AnimatedPeriodNav({ visible, ...props }) {
  const styles = useThemedStyles(createStyles);
  const progress = useSharedValue(visible ? 1 : 0);

  useEffect(() => {
    progress.set(
      withTiming(visible ? 1 : 0, {
        duration: 280,
        easing: Easing.out(Easing.cubic),
        reduceMotion: ReduceMotion.System,
      })
    );
  }, [visible, progress]);

  const animatedStyle = useAnimatedStyle(() => ({
    height: PERIOD_NAV_HEIGHT * progress.value,
    opacity: progress.value,
    transform: [{ translateY: (1 - progress.value) * -6 }, { scale: 0.94 + progress.value * 0.06 }],
  }));

  return (
    <Animated.View pointerEvents={visible ? 'auto' : 'none'} style={[styles.periodNavMotion, animatedStyle]}>
      <PeriodNavigator {...props} />
    </Animated.View>
  );
}


export default function HistoryChart({ historyData, usdtData, baseDate, onReset }) {
  const styles = useThemedStyles(createStyles);
  const { colors } = useTheme();
  const [asset, setAsset] = useState('usd');
  const [rangeId, setRangeId] = useState('7D');
  const [offsetDays, setOffsetDays] = useState(0);
  const [selection, setSelection] = useState(null);

  const color = asset === 'usd' ? colors.bcvGreen : asset === 'eur' ? colors.euroBlue : colors.parallelOrange;

  const { data, stats, hasOlder } = useMemo(
    () => buildChartData({ historyData, usdtData, asset, rangeId, offsetDays, baseDate }),
    [historyData, usdtData, asset, rangeId, offsetDays, baseDate]
  );

  // La selección (punto tocado) solo vale para la vista actual del gráfico.
  const viewKey = `${asset}-${rangeId}-${offsetDays}-${baseDate || 'today'}`;
  const selected = selection && selection.viewKey === viewKey ? selection : null;

  const shownValue = selected ? selected.value : stats?.current || 0;
  const variation = useMemo(() => {
    const oldest = stats?.oldestVal || 0;
    return oldest > 0 ? ((shownValue - oldest) / oldest) * 100 : 0;
  }, [shownValue, stats]);

  const onPointer = useCallback(
    (pointerIndex) => {
      // El último punto es el de reposo (siempre señalado): cuenta como "sin selección".
      if (pointerIndex === undefined || pointerIndex < 0 || pointerIndex >= data.length - 1 || !data[pointerIndex]) {
        setSelection((s) => (s === null ? s : null));
        return;
      }
      const p = data[pointerIndex];
      setSelection((s) => (s && s.rawDate === p.rawDate && s.viewKey === viewKey ? s : { ...p, viewKey }));
    },
    [data, viewKey]
  );

  // Línea y degradado sutil con el color de la tasa elegida (verde, azul o amarillo).
  //
  // Una sola figura a todo el ancho: el eje X es numérico (punto i en x = i)
  // y se extiende `pad` unidades a cada lado, que equivalen a CHART_INSET px.
  //  - Serie 0 (puntos reales): la que se toca; el indicador nunca pasa de
  //    sus extremos, así queda a CHART_INSET px del borde. Sin línea propia.
  //  - Serie 1 (decorativa): los mismos puntos + uno en cada borde con el
  //    primer y el último valor → línea y degradado continuos, sin costuras.
  // Recibe el ancho medido porque `pad` depende de él.
  const chartOption = useCallback(
    (width) => {
      if (!data.length) return null;
      const values = data.map((d) => d.value);
      const n = values.length;
      const last = n - 1;
      const usable = Math.max(1, width - CHART_INSET * 2);
      const pad = last > 0 ? (CHART_INSET * last) / usable : 1;
      const lo = Math.min(...values);
      const hi = Math.max(...values);
      const span = hi - lo || hi * 0.01 || 1;
      const points = values.map((v, i) => [i, v]);
      return {
        // La línea se dibuja de izquierda a derecha: arranca rápida y frena al final.
        animationDuration: DRAW_MS,
        animationEasing: 'quarticOut',
        animationDurationUpdate: 500,
        animationEasingUpdate: 'cubicOut',
        grid: { left: 0, right: 0, top: CHART_TOP, bottom: 0, containLabel: false },
        tooltip: {
          trigger: 'axis',
          triggerOn: 'mousemove|click',
          // En React Native no hay DOM: el tooltip se dibuja como texto del gráfico.
          renderMode: 'richText',
          confine: true,
          backgroundColor: colors.card,
          borderColor: colors.glassBorder,
          borderWidth: 1,
          padding: [6, 10],
          textStyle: { color: colors.textPrimary, fontSize: 12, fontFamily: FONTS.medium },
          axisPointer: { type: 'line', snap: true, lineStyle: { color: colors.tint(0.5), width: 2 } },
          formatter: (params) => {
            const p = Array.isArray(params) ? params[0] : params;
            const point = p && data[p.dataIndex];
            return point ? `${point.label}\n${formatCurrency(point.value)} Bs` : '';
          },
        },
        xAxis: {
          type: 'value',
          min: -pad,
          max: last + pad,
          axisLine: { show: false },
          axisTick: { show: false },
          axisLabel: { show: false },
          splitLine: { show: false },
        },
        yAxis: {
          type: 'value',
          min: lo - span * 0.35, // aire abajo para el mínimo superpuesto
          max: hi + span * 0.08,
          // ECharts 6 dibuja el eje Y (línea + marcas) donde X = 0: se oculta.
          axisLine: { show: false },
          axisTick: { show: false },
          axisPointer: { show: false },
          axisLabel: { show: false },
          splitLine: { show: false },
        },
        series: [
          {
            type: 'line',
            data: points,
            showSymbol: false,
            symbolSize: 8,
            lineStyle: { width: 0 },
            itemStyle: { color },
            emphasis: { focus: 'none' },
            z: 3,
          },
          {
            type: 'line',
            data: [[-pad, values[0]], ...points, [last + pad, values[last]]],
            silent: true,
            showSymbol: false,
            lineStyle: { width: 3, color },
            emphasis: { disabled: true },
            tooltip: { show: false },
            areaStyle: {
              // La caída de opacidad sucede pronto: el área deja de leerse
              // como un bloque relleno y solo acompaña sutilmente la línea.
              color: new echarts.graphic.LinearGradient(0, 0, 0, 1, [
                { offset: 0, color: withOpacity(color, 0.22) },
                { offset: 0.35, color: withOpacity(color, 0.07) },
                { offset: 0.72, color: withOpacity(color, 0.01) },
                { offset: 1, color: withOpacity(color, 0) },
              ]),
            },
            z: 2,
          },
        ],
      };
    },
    [data, color, colors]
  );

  const step = rangeId === '7D' ? 7 : rangeId === '1M' ? 30 : rangeId === '1A' ? 365 : 0;
  const isUp = variation > 0;

  return (
    <View style={styles.container}>
      {/* Tasa: pestañas de texto como los títulos de la portada. */}
      <AssetTabs
        asset={asset}
        colorOf={(id) => (id === 'usd' ? colors.bcvGreen : id === 'eur' ? colors.euroBlue : colors.parallelOrange)}
        onChange={(id) => {
          Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
          setAsset(id);
          setOffsetDays(0);
        }}
      />

      {/* Navegación por bloques: se contrae suavemente en la vista “Todo”. */}
      <AnimatedPeriodNav
        visible={rangeId !== 'ALL'}
        label={stats ? `${stats.startLabel}  –  ${stats.endLabel}` : '...'}
        canGoBack={!!hasOlder}
        canGoForward={offsetDays > 0}
        onBack={() => setOffsetDays((d) => d + step)}
        onForward={() => setOffsetDays((d) => Math.max(0, d - step))}
      />

      {stats && (
        <View style={styles.valueBlock}>
          <View style={styles.valueHeader}>
            <Text style={[styles.valueDate, { color: selected ? color : colors.textSecondary }]}>
              {selected ? selected.label : stats.endLabel}
            </Text>
            <View style={[styles.titleSeparator, { backgroundColor: colors.tint(0.2) }]} />
            <View style={styles.variation}>
              {variation !== 0 &&
                (isUp ? (
                  <TrendingUp size={16} color={colors.textPrimary} />
                ) : (
                  <TrendingDown size={16} color={colors.textPrimary} />
                ))}
              <Text style={[styles.variationText, { color: colors.textPrimary }]}>
                {isUp ? '+' : ''}
                {formatPercent(variation)}
              </Text>
            </View>
          </View>
          <View style={styles.amountRow}>
            <Text style={[styles.amount, { color: colors.textPrimary }]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.6}>
              {formatCurrency(shownValue)}
            </Text>
            <Text style={[styles.suffix, { color }]}>Bs.</Text>
          </View>
        </View>
      )}

      <View style={styles.chartArea}>
        {data.length > 0 && stats ? (
          <>
            <EChart option={chartOption} height={CHART_HEIGHT} onPointIndex={onPointer} restIndex={data.length - 1} restDelay={DRAW_MS} />
            {/* Mínimo del periodo, superpuesto abajo a la derecha. */}
            <View pointerEvents="none" style={styles.overlay}>
              <Text style={[styles.overlayLabel, { color: colors.textSecondary }]}>Mínimo</Text>
              <Text style={[styles.overlayValue, { color: colors.textPrimary }]}>{formatCurrency(stats.min)} Bs</Text>
            </View>
          </>
        ) : (
          <Text style={{ color: colors.textSecondary }}>Sin datos disponibles</Text>
        )}
      </View>

      {/* Rango: control segmentado con la píldora deslizándose. */}
      <SegmentedControl
        options={RANGES}
        value={rangeId}
        onChange={(id) => {
          Haptics.selectionAsync();
          setRangeId(id);
          setOffsetDays(0);
        }}
      />

      {(offsetDays > 0 || baseDate) && (
        <PrimaryButton
          variant="secondary"
          label={baseDate ? 'Ver hoy' : 'Volver al presente'}
          icon={<RotateCcw size={16} color={colors.textPrimary} />}
          style={styles.resetBtn}
          onPress={() => {
            LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
            setOffsetDays(0);
            onReset && onReset();
          }}
        />
      )}
    </View>
  );
}

const createStyles = (colors) => StyleSheet.create({
  container: { paddingTop: SPACE.xxs },
  // Pestañas de tasa (texto + ícono, barra del color debajo de la activa).
  assetTabs: {
    flexDirection: 'row',
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.tint(0.12),
    marginBottom: SPACE.lg,
  },
  assetTab: { flex: 1, alignItems: 'center' },
  assetTabInner: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingTop: SPACE.sm, paddingBottom: SPACE.sm + 2 },
  assetTabText: { fontSize: 13, fontWeight: '500', textTransform: 'uppercase', letterSpacing: 1.2 },
  assetTabBar: { position: 'absolute', left: 0, bottom: 0, height: 2, borderRadius: 2 },
  // Valor: mismo formato que la tasa en RateCard.
  valueBlock: { paddingHorizontal: SPACE.xxs },
  valueHeader: { flexDirection: 'row', alignItems: 'center', minHeight: 30, marginBottom: SPACE.xs },
  valueDate: { fontSize: 13, fontWeight: '500', textTransform: 'uppercase', letterSpacing: 1.2 },
  titleSeparator: { width: 1, height: 18, marginHorizontal: SPACE.sm },
  variation: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  variationText: { fontSize: 14, fontWeight: '500' },
  amountRow: { flexDirection: 'row', alignItems: 'flex-end' },
  amount: { flexShrink: 1, fontSize: 38, fontWeight: '500', letterSpacing: -1, lineHeight: 46 },
  suffix: { fontSize: 18, fontWeight: '500', marginLeft: 4, marginBottom: 7 },
  // El gráfico ocupa todo el ancho de la hoja (recupera su padding lateral).
  chartArea: {
    marginTop: SPACE.md,
    marginBottom: SPACE.lg,
    marginHorizontal: -SHEET_PADDING,
    minHeight: CHART_HEIGHT,
    justifyContent: 'center',
    alignItems: 'center',
  },
  overlay: { position: 'absolute', right: SHEET_PADDING, bottom: SPACE.sm, flexDirection: 'row', alignItems: 'baseline', gap: 6 },
  overlayLabel: { fontSize: 11, fontWeight: '500', textTransform: 'uppercase', letterSpacing: 1 },
  overlayValue: { fontSize: 13, fontWeight: '600' },
  periodNavMotion: { overflow: 'hidden' },
  navRow: { flexDirection: 'row', alignItems: 'center', marginTop: SPACE.xs, marginBottom: SPACE.lg },
  navBtn: { padding: SPACE.xs, borderRadius: 100, backgroundColor: colors.tint(0.05) },
  navLabelBox: { flex: 1, alignItems: 'center', overflow: 'hidden' },
  navLabel: { fontSize: 15, fontWeight: '500' },
  resetBtn: { marginTop: SPACE.md },
});
