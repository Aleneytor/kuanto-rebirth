/**
 * Pantalla principal (portada de screens/HomeScreen de la web).
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  UIManager,
  View,
} from 'react-native';
import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { Image } from 'expo-image';
import * as Haptics from 'expo-haptics';
import { SafeAreaView } from 'react-native-safe-area-context';
import { CalendarSearch, ChartLine, DollarSign, Euro, Layers, RefreshCcw, RotateCcw, Settings, WifiOff } from 'lucide-react-native';
import { Text } from '../components/AppText';
import RateCard from '../components/RateCard';
import FloatingNumericKeyboard from '../components/keyboard/FloatingNumericKeyboard';
import SkeletonCard from '../components/SkeletonCard';
import RateDaySwitch from '../components/RateDaySwitch';
import ChartModal from '../components/ChartModal';
import DatePickerModal from '../components/DatePickerModal';
import HistoryModal from '../components/HistoryModal';
import PaymentMethodsModal from '../components/PaymentMethodsModal';
import ShareCalculationModal from '../components/ShareCalculationModal';
import SettingsModal from '../components/SettingsModal';
import UsdtIcon from '../components/icons/UsdtIcon';
import HashIcon from '../components/icons/HashIcon';
import { useTheme, useThemedStyles } from '../theme/ThemeContext';
import { FONTS } from '../theme/fonts';
import { useRates } from '../context/RateContext';
import { useAppStart } from '../context/AppStartContext';
import { fetchHistoricalByDate } from '../services/rateService';
import { parseLocalDate, toYMD, WEEKDAYS_SHORT } from '../utils/dates';
import { bcvChanges } from '../utils/rateUpdates';
import { SPACE } from '../theme/spacing';
import Reanimated from 'react-native-reanimated';
import { animateLayout, CARD_LAYOUT } from '../theme/motion';

if (Platform.OS === 'android' && UIManager.setLayoutAnimationEnabledExperimental) {
  UIManager.setLayoutAnimationEnabledExperimental(true);
}

// El historial de USDT en la base de datos empieza el 12/01/2026.
const USDT_DATA_START = '2026-01-12';

export default function HomeScreen() {
  const styles = useThemedStyles(createStyles);
  const { needsIntro } = useAppStart();
  const { colors } = useTheme();
  const params = useLocalSearchParams();
  const {
    rates,
    today,
    refreshRates,
    order,
    isOffline,
    getTimeSinceUpdate,
    usdtHistory,
    fetchUsdtHistoricalData,
    fetchHistoricalData,
  } = useRates();

  const [expanded, setExpanded] = useState({});
  const [keyboardCard, setKeyboardCard] = useState(null);
  const keyboardRef = useRef(null);
  // Solo fijar una fecha si se eligió una consulta histórica.
  const [pastDate, setPastDate] = useState(null);
  const selectedDate = pastDate ?? parseLocalDate(today);
  const [historical, setHistorical] = useState(null);
  const [historicalLoading, setHistoricalLoading] = useState(false);
  const [nextSelection, setNextSelection] = useState(null);
  const [paymentSheet, setPaymentSheet] = useState({ visible: false });
  const ActiveSheet = paymentSheet.calculation ? ShareCalculationModal : PaymentMethodsModal;
  const [showSettings, setShowSettings] = useState(false);
  const legalAfterSettingsRef = useRef(false);
  const [showHistoryState, setShowHistory] = useState(false);
  const [historyTab, setHistoryTab] = useState('gap');
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [showChart, setShowChart] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const scrollRef = useRef(null);
  const cardRefs = useRef({});
  const scrollY = useRef(0);
  const revealTimers = useRef({});

  useEffect(() => () => {
    Object.values(revealTimers.current).forEach(clearTimeout);
  }, []);

  // "Historial completo" desde Ajustes llega como ?openHistory=1.
  const showHistory = showHistoryState || !!params.openHistory;
  const closeHistory = () => {
    setShowHistory(false);
    if (params.openHistory) router.setParams({ openHistory: undefined });
  };

  // Carga del historial completo (gráfico + tabla).
  useEffect(() => {
    const t = setTimeout(() => {
      fetchUsdtHistoricalData('all');
      fetchHistoricalData('all');
    }, 500);
    return () => clearTimeout(t);
  }, [fetchHistoricalData, fetchUsdtHistoricalData]);

  // Si desaparece la próxima tasa, se vuelve automáticamente a "Hoy".
  const hasNextRates = !!(rates.nextRates?.usd || rates.nextRates?.eur);
  const useNextRate = hasNextRates && nextSelection === rates.nextRates.rawDate;

  const isHistorical = !!pastDate;
  const hasRates = rates.bcv > 0;
  const anyExpanded = Object.values(expanded).some(Boolean);

  const animate = () => animateLayout();

  const revealCalculator = useCallback((id, alignTop = false) => {
    const card = cardRefs.current[id];
    const scroll = scrollRef.current;
    if (!card || !scroll) return;
    scroll.measureInWindow((_x, viewportTop, _width, viewportHeight) => {
      card.measureInWindow((_cardX, cardTop, _cardWidth, cardHeight) => {
        if (alignTop) {
          // En pantallas pequeñas damos prioridad a los montos y a Compartir.
          const overflow = Math.max(0, cardHeight - viewportHeight);
          const targetY = Math.max(0, scrollY.current + cardTop - viewportTop + overflow);
          scroll.scrollTo({ y: targetY, animated: true });
          return;
        }
        const viewportBottom = viewportTop + viewportHeight;
        const cardBottom = cardTop + cardHeight;
        // Solo mover lo necesario cuando alguna parte de la calculadora no cabe.
        if (cardBottom > viewportBottom) {
          scroll.scrollTo({ y: scrollY.current + cardBottom - viewportBottom + 12, animated: true });
        }
      });
    });
  }, []);

  const revealCalculatorAboveKeyboard = useCallback((id) => {
    if (keyboardCard && keyboardCard !== id) clearTimeout(revealTimers.current[keyboardCard]);
    setKeyboardCard(id);
    // Un toque rápido en el monto sustituye el desplazamiento de apertura de la tarjeta.
    clearTimeout(revealTimers.current[id]);
    revealTimers.current[id] = setTimeout(() => revealCalculator(id, true), 180);
  }, [keyboardCard, revealCalculator]);

  const closeKeyboard = useCallback(() => {
    if (!keyboardCard) return;
    clearTimeout(revealTimers.current[keyboardCard]);
    setKeyboardCard(null);
  }, [keyboardCard]);

  const resetToToday = useCallback(() => {
    animate();
    setPastDate(null);
    setHistorical(null);
  }, []);

  // Tasa de una fecha pasada: BCV vigente ese día + USDT de ese día (si hay datos).
  const loadHistoricalDate = async (date) => {
    if (toYMD(date) === today) {
      setHistorical(null);
      return;
    }
    setHistoricalLoading(true);
    try {
      const ymd = toYMD(date);
      const found = await fetchHistoricalByDate(ymd);
      if (found) {
        let usdtEntry = null;
        if (found.date >= USDT_DATA_START) usdtEntry = usdtHistory.find((u) => u.date <= found.date);
        setHistorical({
          bcv: found.usd,
          euro: found.eur,
          date: found.date,
          usdt: usdtEntry ? usdtEntry.usdt : 0,
          usdtDate: usdtEntry ? usdtEntry.date : found.date,
          nextRates: null,
        });
      } else {
        setHistorical(null);
      }
    } catch (e) {
      console.error('[HomeScreen] Error fetching historical rates:', e);
      setHistorical(null);
    } finally {
      setHistoricalLoading(false);
    }
  };

  const onSelectDate = (date) => {
    const ymd = toYMD(date);
    if (ymd === toYMD(selectedDate) && !useNextRate) return;
    setNextSelection(null);
    setPastDate(ymd === today ? null : date);
    loadHistoricalDate(date);
  };

  // La apertura/cierre la animan las transiciones de Reanimated (CARD_LAYOUT
  // en cada tarjeta + entrada/salida de la calculadora), no LayoutAnimation.
  const toggleCard = (id) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    closeKeyboard();
    clearTimeout(revealTimers.current[id]);
    if (!expanded[id]) revealTimers.current[id] = setTimeout(() => revealCalculator(id), 350);
    setExpanded((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const onRefresh = async () => {
    setRefreshing(true);
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    try {
      await refreshRates(true);
    } finally {
      setRefreshing(false);
    }
  };

  const cards = useMemo(() => {
    const h = isHistorical;
    const z = historical;
    const changes = useNextRate ? bcvChanges(rates.nextRates, { usd: rates.bcv, eur: rates.euro }) : rates;
    const published = useNextRate ? rates.nextRates.lastUpdate : rates.lastUpdate;
    const all = {
      usd: {
        id: 'usd',
        title: 'Tasa BCV (USD)',
        rate: h && z ? z.bcv : rates.bcv,
        color: colors.bcvGreen,
        icon: <DollarSign color={colors.bcvGreen} size={18} strokeWidth={2.2} />,
        nextRate: h ? null : rates.nextRates?.usd,
        nextDate: h ? null : rates.nextRates?.date,
        nextRawDate: h ? null : rates.nextRates?.rawDate,
        change: h ? 0 : changes.usdChange,
        changeBs: h ? 0 : changes.usdChangeBs,
        lastUpdated: h ? null : published,
      },
      eur: {
        id: 'eur',
        title: 'Tasa BCV (EUR)',
        rate: h && z ? z.euro : rates.euro,
        color: colors.euroBlue,
        icon: <Euro color={colors.euroBlue} size={18} strokeWidth={2.2} />,
        nextRate: h ? null : rates.nextRates?.eur,
        nextDate: h ? null : rates.nextRates?.date,
        nextRawDate: h ? null : rates.nextRates?.rawDate,
        change: h ? 0 : changes.eurChange,
        changeBs: h ? 0 : changes.eurChangeBs,
        lastUpdated: h ? null : published,
      },
      parallel: {
        id: 'parallel',
        title: 'Promedio USDT',
        rate: h && z ? z.usdt : rates.parallel,
        color: colors.parallelOrange,
        icon: <UsdtIcon color={colors.parallelOrange} size={18} />,
        lastUpdated: h ? (z && z.usdt === 0 ? 'No disponible' : null) : rates.parallelUpdate,
        change: h ? 0 : rates.usdtChange,
        changeBs: h ? 0 : rates.usdtChangeBs,
      },
    };
    return order.map((id) => all[id]);
  }, [rates, order, colors, isHistorical, historical, useNextRate]);

  if (needsIntro) return <Redirect href="/welcome" />;

  const nextRaw = rates.nextRates?.rawDate;
  // Etiqueta corta del día de la próxima tasa: 'Mar 24/11'.
  const nextDayLabel = nextRaw
    ? `${WEEKDAYS_SHORT[new Date(nextRaw + 'T12:00:00').getDay()]} ${nextRaw.substring(8, 10)}/${nextRaw.substring(5, 7)}`
    : 'Próxima';
  const timeSince = getTimeSinceUpdate();
  const usdCta = colors.cta('usd');

  return (
    <SafeAreaView
      edges={['top']}
      style={[styles.container, { backgroundColor: colors.background }]}
      onStartShouldSetResponder={() => !!keyboardCard}
      onResponderRelease={closeKeyboard}
    >
      {isOffline && (
        <View style={styles.offlineBanner}>
          <WifiOff size={16} color={colors.parallelOrange} />
          <View style={{ flex: 1 }}>
            <Text style={[styles.offlineTitle, { color: colors.parallelOrange }]}>Sin conexión</Text>
            {timeSince && (
              <Text style={[styles.offlineSub, { color: colors.textSecondary }]}>Última actualización {timeSince}</Text>
            )}
          </View>
          <Pressable onPress={() => refreshRates(true)} style={[styles.retryBtn, { backgroundColor: `${colors.parallelOrange}20` }]}>
            <RefreshCcw size={14} color={colors.parallelOrange} />
          </Pressable>
        </View>
      )}

      <ScrollView
        ref={scrollRef}
        onScroll={(event) => {
          scrollY.current = event.nativeEvent.contentOffset.y;
        }}
        scrollEventThrottle={16}
        contentContainerStyle={styles.scroll}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.bcvGreen} colors={[colors.bcvGreen]} />
        }
      >
        {/* Header: marca a la izquierda y botones a la derecha. */}
        <View style={styles.headerRow}>
          <View style={styles.logoBox}>
            {/* Logo de un solo color: se tiñe oscuro o blanco según el tema. */}
            <Image
              source={require('../../assets/images/Logo-nombre-completo.png')}
              style={styles.logo}
              contentFit="contain"
              tintColor={colors.textPrimary}
            />
          </View>
          <View style={styles.headerActions}>
            {isHistorical && (
              <Pressable
                onPress={() => {
                  Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                  closeKeyboard();
                  resetToToday();
                }}
                accessibilityRole="button"
                accessibilityLabel="Volver a hoy"
                style={({ pressed }) => [
                  styles.presentBtn,
                  {
                    backgroundColor: usdCta.fill,
                    backgroundImage: usdCta.gradient,
                    boxShadow: pressed ? usdCta.shadowPressed : usdCta.shadow,
                    transform: pressed ? [{ scale: 0.95 }] : undefined,
                  },
                ]}
              >
                <RotateCcw size={22} color={colors.onAccent} strokeWidth={2.4} />
              </Pressable>
            )}
            <Pressable
              onPress={() => {
                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                closeKeyboard();
                setShowSettings(true);
              }}
              style={[styles.headerBtn, { backgroundColor: colors.card }]}
            >
              <Settings size={24} color={colors.textPrimary} strokeWidth={2.2} />
            </Pressable>
          </View>
        </View>

        {/* Interruptor compacto: calcular con la tasa de hoy o la próxima */}
        {!isHistorical && hasRates && hasNextRates && (
          <View style={{ marginBottom: SPACE.lg }}>
            <RateDaySwitch useNext={useNextRate} onChange={(next) => setNextSelection(next ? nextRaw : null)} nextLabel={nextDayLabel} />
          </View>
        )}

        {/* En el historial se muestra la fecha consultada. */}
        {hasRates && isHistorical && (
          <Text
            style={[
              styles.hint,
              { color: colors.textSecondary, marginBottom: SPACE.md, textTransform: 'capitalize', fontFamily: FONTS.medium },
            ]}
          >
            {selectedDate.toLocaleDateString('es-ES', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}
          </Text>
        )}

        {/* Tasas: un solo bloque; filas separadas por una línea difuminada */}
        <View>
          {hasRates && (!isHistorical || (!historicalLoading && historical)) ? (
            <View style={styles.ratesGroup}>
              {/* Cada tarjeta se desliza con un resorte cuando otra se abre o se cierra. */}
              {cards.map((card, i) => (
                <Reanimated.View key={card.id} layout={CARD_LAYOUT}>
                  <View ref={(node) => { cardRefs.current[card.id] = node; }}>
                    <RateCard
                      {...card}
                      showDivider={i > 0}
                      onPress={() => toggleCard(card.id)}
                      isExpanded={!!expanded[card.id]}
                      globalUseTomorrow={useNextRate}
                      onShare={(calculation) => setPaymentSheet({
                        visible: true,
                        calculation: { ...calculation, historicalDate: isHistorical ? historical?.date : null },
                      })}
                      keyboardRef={keyboardCard === card.id ? keyboardRef : null}
                      onCalculatorFocus={() => revealCalculatorAboveKeyboard(card.id)}
                      onCalculatorBlur={closeKeyboard}
                    />
                  </View>
                </Reanimated.View>
              ))}
            </View>
          ) : (
            <>
              <SkeletonCard index={0} />
              <SkeletonCard index={1} />
              <SkeletonCard index={2} />
            </>
          )}
        </View>


        {hasRates && (
          <Reanimated.View layout={CARD_LAYOUT} style={styles.footer}>
            <Text style={[styles.footerText, { color: colors.textSecondary }]}>Tasas BCV y promedio USDT de múltiples fuentes</Text>
          </Reanimated.View>
        )}
        {anyExpanded && <View style={{ height: 120 }} />}
      </ScrollView>

      {/* El teclado deja los controles de la calculadora accesibles al primer toque. */}
      {keyboardCard ? (
        <FloatingNumericKeyboard
          accent={keyboardCard}
          onKey={(key) => keyboardRef.current?.(key)}
          onClose={closeKeyboard}
        />
      ) : hasRates && (
        <View style={styles.bottomBar}>
          {[
            { id: 'date', label: 'Fecha', icon: (c) => <CalendarSearch size={22} color={c} strokeWidth={2.2} /> },
            { id: 'history', label: 'Resumen', icon: (c) => <Layers size={22} color={c} strokeWidth={2.2} /> },
            { id: 'chart', label: 'Actividad', icon: (c) => <ChartLine size={22} color={c} strokeWidth={2.2} /> },
            { id: 'payment', label: 'Tus Datos', icon: (c) => <HashIcon width={22} height={22} color={c} /> },
          ].map((item) => (
            <Pressable
              key={item.id}
              onPress={() => {
                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                if (item.id === 'date') setShowDatePicker(true);
                if (item.id === 'chart') setShowChart(true);
                if (item.id === 'history') {
                  setHistoryTab('gap');
                  setShowHistory(true);
                }
                if (item.id === 'payment') setPaymentSheet({ visible: true });
              }}
              style={({ pressed }) => [styles.bottomBtn, pressed && { backgroundColor: colors.tint(0.06) }]}
            >
              {item.icon(colors.textPrimary)}
              <Text style={[styles.bottomLabel, { color: colors.textSecondary }]}>{item.label}</Text>
            </Pressable>
          ))}
        </View>
      )}

      <DatePickerModal
        visible={showDatePicker}
        onClose={() => setShowDatePicker(false)}
        selectedDate={selectedDate}
        onSelectDate={onSelectDate}
      />
      <HistoryModal
        visible={showHistory}
        onClose={closeHistory}
        rates={rates}
        usdtHistory={usdtHistory}
        gapRates={isHistorical && historical ? { bcv: historical.bcv, euro: historical.euro, parallel: historical.usdt } : rates}
        isHistorical={isHistorical}
        selectedDate={isHistorical && historical ? new Date(historical.date + 'T12:00:00') : selectedDate}
        onReset={isHistorical ? resetToToday : null}
        tab={params.openHistory ? 'history' : historyTab}
        onTabChange={setHistoryTab}
      />
      <ActiveSheet
        {...paymentSheet}
        onClose={() => setPaymentSheet((current) => ({ ...current, visible: false }))}
      />
      <SettingsModal
        visible={showSettings}
        onClose={() => setShowSettings(false)}
        onOpenLegal={() => {
          legalAfterSettingsRef.current = true;
          setShowSettings(false);
        }}
        onDismissed={() => {
          if (legalAfterSettingsRef.current) {
            legalAfterSettingsRef.current = false;
            router.push('/legal');
          }
        }}
      />
      <ChartModal
        visible={showChart}
        onClose={() => setShowChart(false)}
        historyData={rates.history}
        usdtData={usdtHistory}
        baseDate={isHistorical && historical ? historical.date : null}
        onReset={isHistorical ? resetToToday : null}
      />
    </SafeAreaView>
  );
}

const createStyles = (colors) => StyleSheet.create({
  container: { flex: 1 },
  scroll: { paddingHorizontal: 20, paddingBottom: SPACE.xxl },
  headerRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingTop: SPACE.sm, paddingBottom: SPACE.xl },
  headerActions: { flexDirection: 'row', alignItems: 'center', gap: SPACE.xs },
  presentBtn: { width: 46, height: 46, borderRadius: 999, alignItems: 'center', justifyContent: 'center' },
  headerBtn: { padding: 10, borderRadius: 999, borderWidth: 1, borderColor: colors.tint(0.08) },
  logoBox: { alignItems: 'flex-start', justifyContent: 'center' },
  logo: { width: 156, height: 38 },
  hint: { fontSize: 14, fontWeight: '500', textAlign: 'center', lineHeight: 20, marginBottom: SPACE.sm, paddingHorizontal: 20 },
  offlineBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    marginHorizontal: 20,
    marginTop: SPACE.xs,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: 14,
    borderWidth: 1,
    gap: 12,
    backgroundColor: 'rgba(255, 149, 0, 0.15)',
    borderColor: 'rgba(255, 149, 0, 0.3)',
  },
  offlineTitle: { fontSize: 14, fontWeight: '700' },
  offlineSub: { fontSize: 12, marginTop: 2 },
  retryBtn: { padding: 10, borderRadius: 10 },
  // Las tasas van sueltas sobre el fondo: sin tarjeta, solo líneas entre ellas.
  ratesGroup: {},
  footer: { paddingVertical: SPACE.xl, alignItems: 'center' },
  footerText: { fontSize: 12, textAlign: 'center' },
  bottomBar: {
    flexDirection: 'row',
    paddingHorizontal: 12,
    paddingVertical: SPACE.xs,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.tint(0.1),
    backgroundColor: colors.background,
  },
  bottomBtn: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingVertical: SPACE.xs, borderRadius: 14, gap: 4 },
  bottomLabel: { fontSize: 12, fontWeight: '600' },
});
