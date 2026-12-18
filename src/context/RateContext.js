/**
 * RateContext — estado global de tasas (portado de context/RateContext de la web).
 *
 * Comportamiento que se conserva:
 *  - Al abrir: carga caché (@app_rates_cache) para mostrar algo al instante
 *    y luego consulta Supabase.
 *  - Auto-refresh al volver a la app y cada 5 minutos en primer plano.
 *  - Refresh manual (force) con cooldown de 15 s ("Espera Xs...").
 *  - Se evitan consultas seguidas salvo al cruzar la hora de actualización.
 *  - Detección offline con NetInfo; al reconectar refresca solo.
 *  - Caché de historial BCV (1 min) y USDT (30 min) por rango.
 *  - "Portapapeles interno" para copiar un monto de una tarjeta y pegarlo en otra.
 */
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { AppState } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import NetInfo from '@react-native-community/netinfo';
import { fetchAllRates, fetchHistoricalRates, fetchUsdtHistory } from '../services/rateService';
import { INITIAL_RATES, STORAGE_KEYS } from '../constants/rates';
import { getVenezuelaToday, VET_OFFSET_MS } from '../utils/dates';
import { nextRateRefreshAt, ratesForDay, shouldRefreshRates } from '../utils/rateUpdates';
import { loadHistory, mergeHistory } from '../utils/rateHistory';
import { reportError } from '../services/monitoring';
import { useToast } from './ToastContext';

const RateContext = createContext(null);

const MANUAL_COOLDOWN_MS = 15_000;
const HISTORY_CACHE_MS = 60_000;
const USDT_HISTORY_CACHE_MS = 1_800_000;

export function RateProvider({ children }) {
  const { showToast } = useToast();
  const [snapshot, setSnapshot] = useState(INITIAL_RATES);
  const [today, setToday] = useState(getVenezuelaToday);
  const [bcvArchive, setBcvArchive] = useState([]);
  const [usdtArchive, setUsdtArchive] = useState([]);
  const rates = useMemo(() => ({
    ...ratesForDay(snapshot, today),
    history: mergeHistory(snapshot.history, bcvArchive),
  }), [snapshot, today, bcvArchive]);
  const usdtHistory = useMemo(
    () => mergeHistory(snapshot.recentUsdt, usdtArchive),
    [snapshot.recentUsdt, usdtArchive]
  );
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [isOffline, setIsOffline] = useState(false);
  const [lastSuccessfulUpdate, setLastSuccessfulUpdate] = useState(null);
  const [clipboardValue, setClipboardValue] = useState(null);
  const [clipboardSource, setClipboardSource] = useState(null);
  const [order, setOrder] = useState(['usd', 'eur', 'parallel']);

  const lastFetchRef = useRef(null);
  const fetchingRef = useRef(false);
  const hasCacheRef = useRef(false);
  const isOfflineRef = useRef(false);

  // Solo las vistas de historial necesitan los archivos completos. Si se
  // abren varias veces seguidas, compartir las consultas que siguen en curso.
  const pendingHistory = useRef(null);
  const loadFullHistory = useCallback(() => {
    if (pendingHistory.current) return pendingHistory.current;
    pendingHistory.current = Promise.allSettled([
      loadHistory(AsyncStorage, STORAGE_KEYS.historyCache('all'), HISTORY_CACHE_MS,
        () => fetchHistoricalRates('all')).then(setBcvArchive),
      loadHistory(AsyncStorage, STORAGE_KEYS.usdtHistoryCache('all'), USDT_HISTORY_CACHE_MS,
        () => fetchUsdtHistory('all')).then(setUsdtArchive),
    ]).then((results) => {
      pendingHistory.current = null;
      if (results.some((r) => r.status === 'rejected')) {
        showToast('No se pudo cargar el historial completo', 'error');
      }
    });
    return pendingHistory.current;
  }, [showToast]);

  // ── Tasas actuales ─────────────────────────────────────────────────
  const refreshRates = useCallback(
    async (force = false, fromNotification = false) => {
      const now = Date.now();
      const last = lastFetchRef.current;

      if (fetchingRef.current) return;
      if (force && last && now - last < MANUAL_COOLDOWN_MS) {
        const secs = Math.ceil((MANUAL_COOLDOWN_MS - (now - last)) / 1000);
        showToast(`Espera ${secs}s para actualizar nuevamente`, 'error');
        return;
      }
      if (!force && !fromNotification && !shouldRefreshRates(last, now)) return;

      fetchingRef.current = true;
      setLoading(true);
      setError(null);
      try {
        const result = await fetchAllRates();
        setSnapshot(result);
        lastFetchRef.current = now;
        setLastSuccessfulUpdate(Date.now());
        setIsOffline(false);
        isOfflineRef.current = false;
        await AsyncStorage.setItem(STORAGE_KEYS.ratesCache, JSON.stringify(result));
        await AsyncStorage.setItem(STORAGE_KEYS.lastUpdate, Date.now().toString());
        if (force) showToast('Tasas actualizadas correctamente', 'success');
      } catch (e) {
        setError('No se pudieron actualizar las tasas');
        const net = await NetInfo.fetch();
        if (net.isConnected && net.isInternetReachable !== false) {
          reportError('Rates.Refresh', e);
          if (force) showToast('Error al actualizar las tasas', 'error');
        } else {
          setIsOffline(true);
          isOfflineRef.current = true;
          if (force) showToast('Sin conexión a internet', 'error');
        }
        if (hasCacheRef.current) console.log('[RateContext] Fetch failed, showing cached rates as fallback');
        console.error(e);
      } finally {
        fetchingRef.current = false;
        setLoading(false);
      }
    },
    [showToast]
  );

  // Consultar al volver al primer plano aunque siga siendo el mismo día.
  useEffect(() => {
    let timer;
    const checkRates = () => {
      const now = Date.now();
      const day = getVenezuelaToday();
      setToday(day);
      const midnight = Date.parse(day) + VET_OFFSET_MS + 86400000;
      const next = Math.min(midnight, nextRateRefreshAt(now));
      // Si ya había una consulta en curso, comprobar de nuevo al terminar.
      const busy = fetchingRef.current;
      if (!busy && !isOfflineRef.current) refreshRates();
      const delay = busy ? Math.min(5000, next - now) : next - now;
      timer = setTimeout(checkRates, delay + 100);
    };
    if (!AppState.currentState || AppState.currentState === 'active') timer = setTimeout(checkRates, 0);
    const subscription = AppState.addEventListener('change', (state) => {
      clearTimeout(timer);
      if (state === 'active') checkRates();
    });
    return () => {
      clearTimeout(timer);
      subscription.remove();
    };
  }, [refreshRates]);

  // ── Conectividad ───────────────────────────────────────────────────
  useEffect(() => {
    const unsubscribe = NetInfo.addEventListener((state) => {
      const offline = state.isConnected === false || state.isInternetReachable === false;
      const wasOffline = isOfflineRef.current;
      setIsOffline(offline);
      isOfflineRef.current = offline;
      if (!offline && wasOffline && AppState.currentState === 'active') refreshRates();
    });
    return () => unsubscribe();
  }, [refreshRates]);

  // ── Carga de datos guardados ───────────────────────────────────────
  useEffect(() => {
    (async () => {
      try {
        const [savedOrder, cachedRates, lastTs] = await Promise.all([
          AsyncStorage.getItem(STORAGE_KEYS.rateOrder),
          AsyncStorage.getItem(STORAGE_KEYS.ratesCache),
          AsyncStorage.getItem(STORAGE_KEYS.lastUpdate),
        ]);
        if (savedOrder) setOrder(JSON.parse(savedOrder));
        if (cachedRates) {
          hasCacheRef.current = true;
          // No pisar datos frescos si la consulta ya terminó.
          setSnapshot((prev) => (prev.bcv > 0 ? prev : JSON.parse(cachedRates)));
        }
        if (lastTs) setLastSuccessfulUpdate((prev) => prev ?? parseInt(lastTs, 10));
      } catch (e) {
        console.error('Failed to load saved data', e);
      }
    })();
  }, []);

  const updateOrder = async (newOrder) => {
    setOrder(newOrder);
    try {
      await AsyncStorage.setItem(STORAGE_KEYS.rateOrder, JSON.stringify(newOrder));
    } catch (e) {
      console.error('Failed to save order', e);
    }
  };

  const getTimeSinceUpdate = () => {
    if (!lastSuccessfulUpdate) return null;
    const diff = Date.now() - lastSuccessfulUpdate;
    const mins = Math.floor(diff / 60000);
    const hours = Math.floor(diff / 3600000);
    const days = Math.floor(diff / 86400000);
    if (days > 0) return `hace ${days} día${days > 1 ? 's' : ''}`;
    if (hours > 0) return `hace ${hours} hora${hours > 1 ? 's' : ''}`;
    if (mins > 0) return `hace ${mins} min`;
    return 'hace un momento';
  };

  return (
    <RateContext.Provider
      value={{
        rates,
        today,
        loading,
        error,
        refreshRates,
        order,
        updateOrder,
        isOffline,
        lastSuccessfulUpdate,
        getTimeSinceUpdate,
        loadFullHistory,
        usdtHistory,
        clipboardValue,
        setClipboardValue,
        clipboardSource,
        setClipboardSource,
      }}
    >
      {children}
    </RateContext.Provider>
  );
}

export function useRates() {
  const ctx = useContext(RateContext);
  if (!ctx) throw new Error('useRates must be used within a RateProvider');
  return ctx;
}
