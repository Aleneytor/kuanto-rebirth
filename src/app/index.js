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
import {
  CalendarSearch,
  CalendarX,
  ChartLine,
  CloudOff,
  DollarSign,
  Euro,
  Layers,
  RefreshCcw,
  RotateCcw,
  Settings,
  WifiOff,
} from 'lucide-react-native';
import { Text } from '../components/AppText';
import RateCard from '../components/RateCard';
import FloatingNumericKeyboard from '../components/keyboard/FloatingNumericKeyboard';
import NativeAdCard from '../components/NativeAdCard';
import SkeletonCard from '../components/SkeletonCard';
import StatusCard from '../components/StatusCard';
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
import { fetchHistoricalByDate, fetchUsdtByDate } from '../services/rateService';
import { formatLongDate, parseLocalDate, toYMD, WEEKDAYS_SHORT } from '../utils/dates';
import { historicalShareDate } from '../utils/shareTexts';
import { bcvChanges } from '../utils/rateUpdates';
import { SPACE } from '../theme/spacing';
import Reanimated from 'react-native-reanimated';
import { animateLayout, CARD_LAYOUT } from '../theme/motion';
import { ctaShadow } from '../theme/performance';

if (Platform.OS === 'android' && UIManager.setLayoutAnimationEnabledExperimental) {
  UIManager.setLayoutAnimationEnabledExperimental(true);
}

export default function HomeScreen() {
  const styles = useThemedStyles(createStyles);
  const { needsIntro } = useAppStart();
  const { colors, liteMode } = useTheme();
  const params = useLocalSearchParams();
  const {
    rates,
    today,
    loading,
    error,
    refreshRates,
    order,
    isOffline,
    getTimeSinceUpdate,
    usdtHistory,
    loadFullHistory,
  } = useRates();

  const [expanded, setExpanded] = useState({});
  const [keyboardCard, setKeyboardCard] = useState(null);
  const keyboardRef = useRef(null);
  // Solo fijar una fecha si se eligió una consulta histórica.
  const [pastDate, setPastDate] = useState(null);
  const selectedDate = pastDate ?? parseLocalDate(today);
  const [historical, setHistorical] = useState(null);
  const [historicalLoading, setHistoricalLoading] = useState(false);
  // Por qué no hay tasa histórica que mostrar: 'empty' (sin datos ese día) o 'error'.
  const [historicalIssue, setHistoricalIssue] = useState(null);
  const historicalRequest = useRef(0);
  const [nextSelection, setNextSelection] = useState(null);
  const [paymentSheet, setPaymentSheet] = useState({ visible: false });
  const ActiveSheet = paymentSheet.calculation ? ShareCalculationModal : PaymentMethodsModal;
  const [showSettings, setShowSettings] = useState(false);
  const legalAfterSettingsRef = useRef(null);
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

  const needsHistory = showChart || (showHistory && (params.openHistory || historyTab === 'history'));
  useEffect(() => {
    if (needsHistory) loadFullHistory();
  }, [needsHistory, loadFullHistory]);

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
    historicalRequest.current += 1;
    setHistoricalLoading(false);
    setPastDate(null);
    setHistorical(null);
    setHistoricalIssue(null);
  }, []);

  // Tasa de una fecha pasada: BCV vigente ese día + USDT de ese día (si hay datos).
  const loadHistoricalDate = async (date) => {
    const ymd = toYMD(date);
    if (ymd === today) return resetToToday();
    const request = ++historicalRequest.current;
    setHistorical(null);
    setHistoricalIssue(null);
    setHistoricalLoading(true);
    try {
      const [found, usdtEntry] = await Promise.all([
        fetchHistoricalByDate(ymd),
        fetchUsdtByDate(ymd, usdtHistory),
      ]);
      // Si el usuario ya eligió otra fecha, esta respuesta llega tarde.
      if (request !== historicalRequest.current) return;
      if (found) {
        setHistorical({
          bcv: found.usd,
          euro: found.eur,
          date: found.date,
          usdt: usdtEntry ? usdtEntry.usdt : 0,
          usdtDate: usdtEntry ? usdtEntry.date : null,
          nextRates: null,
        });
      } else {
        setHistoricalIssue('empty');
      }
    } catch (e) {
      console.error('[HomeScreen] Error fetching historical rates:', e);
      if (request === historicalRequest.current) setHistoricalIssue('error');
    } finally {
      if (request === historicalRequest.current) setHistoricalLoading(false);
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
        lastUpdated: h ? null : rates.parallelUpdate,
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

  // Avisos en lugar de las tarjetas cuando no hay tasas fiables que mostrar.
  let status = null;
  if (isHistorical && !historicalLoading && historicalIssue === 'empty') {
    status = {
      Icon: CalendarX,
      title: 'Sin datos para esta fecha',
      message: `Kuanto no tiene tasas del BCV para el ${formatLongDate(toYMD(pastDate)).toLowerCase()}.`,
      actionLabel: 'Volver a hoy',
      action: 'today',
    };
  } else if (isHistorical && !historicalLoading && historicalIssue === 'error') {
    status = {
      Icon: isOffline ? WifiOff : CloudOff,
      title: isOffline ? 'Sin conexión' : 'No se pudo consultar esa fecha',
      message: isOffline
        ? 'Conéctate a internet para ver las tasas de otros días.'
        : 'El servicio de tasas no respondió. Inténtalo de nuevo en unos minutos.',
      actionLabel: 'Reintentar',
      action: 'retryDate',
    };
  } else if (!isHistorical && !hasRates && (isOffline || (!loading && error))) {
    // Sin conexión al abrir, RateContext ni intenta la consulta: no habrá error.
    status = {
      Icon: isOffline ? WifiOff : CloudOff,
      title: isOffline ? 'Sin conexión' : 'Servicio no disponible',
      message: isOffline
        ? 'Conéctate a internet para ver las tasas del día. Después quedarán guardadas para cuando no tengas señal.'
        : 'No pudimos obtener las tasas en este momento. Inténtalo de nuevo en unos minutos.',
      actionLabel: 'Reintentar',
      action: 'retryRates',
    };
  }
  // Hay tasas guardadas pero la última actualización falló: decir de cuándo son.
  const staleBanner = hasRates && !status && (isOffline || !!error);

  return (
    <SafeAreaView
      edges={['top']}
      style={[styles.container, { backgroundColor: colors.background }]}
      onStartShouldSetResponder={() => !!keyboardCard}
      onResponderRelease={closeKeyboard}
    >
      {staleBanner && (
        <View style={styles.offlineBanner}>
          {isOffline ? (
            <WifiOff size={16} color={colors.parallelOrange} />
          ) : (
            <CloudOff size={16} color={colors.parallelOrange} />
          )}
          <View style={{ flex: 1 }}>
            <Text style={[styles.offlineTitle, { color: colors.parallelOrange }]}>
              {isOffline ? 'Sin conexión' : 'No se pudieron actualizar las tasas'}
            </Text>
            {timeSince && (
              <Text style={[styles.offlineSub, { color: colors.textSecondary }]}>Última actualización {timeSince}</Text>
            )}
          </View>
          <Pressable onPress={() => refreshRates(true)} accessibilityRole="button" accessibilityLabel="Reintentar" style={[styles.retryBtn, { backgroundColor: `${colors.parallelOrange}20` }]}>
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
                    ...ctaShadow(usdCta, pressed, liteMode),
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
              accessibilityRole="button"
              accessibilityLabel="Ajustes"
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
          {status ? (
            <StatusCard
              Icon={status.Icon}
              title={status.title}
              message={status.message}
              actionLabel={status.actionLabel}
              onAction={() => {
                if (status.action === 'today') resetToToday();
                else if (status.action === 'retryDate') loadHistoricalDate(pastDate);
                else refreshRates(true);
              }}
            />
          ) : hasRates && (!isHistorical || (!historicalLoading && historical)) ? (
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
                        calculation: {
                          ...calculation,
                          historicalDate: isHistorical ? historicalShareDate(calculation.id, historical) : null,
                        },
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
          <Reanimated.View layout={CARD_LAYOUT}>
            <NativeAdCard />
          </Reanimated.View>
        )}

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
        gapRates={isHistorical ? {
          bcv: historical?.bcv, euro: historical?.euro, parallel: historical?.usdt,
        } : rates}
        isHistorical={isHistorical}
        selectedDate={selectedDate}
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
        onOpenLegal={(path) => {
          legalAfterSettingsRef.current = path;
          setShowSettings(false);
        }}
        onDismissed={() => {
          const path = legalAfterSettingsRef.current;
          legalAfterSettingsRef.current = null;
          if (path) router.push(path);
        }}
      />
      <ChartModal
        visible={showChart}
        onClose={() => setShowChart(false)}
        historyData={rates.history}
        usdtData={usdtHistory}
        baseDate={isHistorical ? toYMD(selectedDate) : null}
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
