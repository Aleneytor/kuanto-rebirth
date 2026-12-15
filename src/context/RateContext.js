/**
 * RateContext — estado global de tasas (portado de context/RateContext de la web).
 *
 * Comportamiento que se conserva:
 *  - Al abrir: carga caché (@app_rates_cache) para mostrar algo al instante
 *    y luego consulta Supabase.
 *  - Auto-refresh cada 10 minutos.
 *  - Refresh manual (force) con cooldown de 15 s ("Espera Xs...").
 *  - Refresh automático se ignora si hubo uno hace < 2 min.
 *  - Detección offline con NetInfo; al reconectar refresca solo.
 *  - Caché de historial BCV (1 min) y USDT (30 min) por rango.
 *  - "Portapapeles interno" para copiar un monto de una tarjeta y pegarlo en otra.
 */
import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import NetInfo from '@react-native-community/netinfo';
import { fetchAllRates, fetchHistoricalRates, fetchUsdtHistory } from '../services/rateService';
import { INITIAL_RATES, STORAGE_KEYS } from '../constants/rates';
import { useToast } from './ToastContext';

const RateContext = createContext(null);

const MANUAL_COOLDOWN_MS = 15_000;
const AUTO_MIN_INTERVAL_MS = 120_000;
const AUTO_REFRESH_MS = 600_000;
const HISTORY_CACHE_MS = 60_000;
const USDT_HISTORY_CACHE_MS = 1_800_000;

export function RateProvider({ children }) {
  const { showToast } = useToast();
  const [rates, setRates] = useState(INITIAL_RATES);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [isOffline, setIsOffline] = useState(false);
  const [lastSuccessfulUpdate, setLastSuccessfulUpdate] = useState(null);
  const [historicalLoading, setHistoricalLoading] = useState(false);
  const [usdtHistory, setUsdtHistory] = useState([]);
  const [usdtHistoryLoading, setUsdtHistoryLoading] = useState(false);
  const [clipboardValue, setClipboardValue] = useState(null);
  const [clipboardSource, setClipboardSource] = useState(null);
  const [order, setOrder] = useState(['usd', 'eur', 'parallel']);

  const lastFetchRef = useRef(null);
  const hasCacheRef = useRef(false);
  const isOfflineRef = useRef(false);
  const startupDoneRef = useRef(false);

  // Evita refrescar por "reconexión" durante los primeros 5 s.
  useEffect(() => {
    const t = setTimeout(() => {
      startupDoneRef.current = true;
    }, 5000);
    return () => clearTimeout(t);
  }, []);

  // ── Historial BCV ──────────────────────────────────────────────────
  const fetchHistoricalData = useCallback(
    async (range = 'week', force = false) => {
      setHistoricalLoading(true);
      try {
        const key = STORAGE_KEYS.historyCache(range);
        const cached = await AsyncStorage.getItem(key);
        const now = Date.now();
        if (cached && !force) {
          const { data, timestamp } = JSON.parse(cached);
          if (now - timestamp < HISTORY_CACHE_MS) {
            setRates((prev) => ({ ...prev, history: data }));
            setHistoricalLoading(false);
            return data;
          }
        }
        const data = await fetchHistoricalRates(range);
        setRates((prev) => ({ ...prev, history: data }));
        await AsyncStorage.setItem(key, JSON.stringify({ data, timestamp: now }));
        setHistoricalLoading(false);
        return data;
      } catch (e) {
        console.error('Error fetching historical data:', e);
        setHistoricalLoading(false);
        showToast('Error al cargar datos históricos', 'error');
        return [];
      }
    },
    [showToast]
  );

  // ── Historial USDT ─────────────────────────────────────────────────
  const fetchUsdtHistoricalData = useCallback(
    async (range = 'week', force = false) => {
      setUsdtHistoryLoading(true);
      try {
        const key = STORAGE_KEYS.usdtHistoryCache(range);
        const cached = await AsyncStorage.getItem(key);
        const now = Date.now();
        if (cached && !force) {
          const { data, timestamp } = JSON.parse(cached);
          if (now - timestamp < USDT_HISTORY_CACHE_MS) {
            setUsdtHistory(data);
            setUsdtHistoryLoading(false);
            return data;
          }
        }
        const data = await fetchUsdtHistory(range);
        setUsdtHistory(data);
        await AsyncStorage.setItem(key, JSON.stringify({ data, timestamp: now }));
        setUsdtHistoryLoading(false);
        return data;
      } catch (e) {
        console.error('Error fetching USDT historical data:', e);
        setUsdtHistoryLoading(false);
        showToast('Error al cargar historial USDT', 'error');
        return [];
      }
    },
    [showToast]
  );

  // ── Tasas actuales ─────────────────────────────────────────────────
  const refreshRates = useCallback(
    async (force = false) => {
      const now = Date.now();
      const last = lastFetchRef.current;

      if (last && now - last < MANUAL_COOLDOWN_MS) {
        if (force) {
          const secs = Math.ceil((MANUAL_COOLDOWN_MS - (now - last)) / 1000);
          showToast(`Espera ${secs}s para actualizar nuevamente`, 'error');
        }
        return;
      }
      if (!force && last && now - last < AUTO_MIN_INTERVAL_MS) return;

      setLoading(true);
      setError(null);
      try {
        let result;
        if (force) {
          const [ratesRes] = await Promise.allSettled([
            fetchAllRates(),
            fetchHistoricalData('all', true),
            fetchUsdtHistoricalData('all', true),
          ]);
          if (ratesRes.status !== 'fulfilled') throw ratesRes.reason;
          result = ratesRes.value;
        } else {
          result = await fetchAllRates();
        }

        // Conserva el historial más largo (el de 'all' si ya se cargó).
        setRates((prev) => {
          const history =
            (result.history?.length || 0) > (prev.history?.length || 0) ? result.history : prev.history;
          return { ...result, history };
        });
        lastFetchRef.current = Date.now();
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
          if (force) showToast('Error al actualizar las tasas', 'error');
        } else {
          setIsOffline(true);
          isOfflineRef.current = true;
          if (force) showToast('Sin conexión a internet', 'error');
        }
        if (hasCacheRef.current) console.log('[RateContext] Fetch failed, showing cached rates as fallback');
        console.error(e);
      } finally {
        setLoading(false);
      }
    },
    [fetchHistoricalData, fetchUsdtHistoricalData, showToast]
  );

  // ── Conectividad ───────────────────────────────────────────────────
  useEffect(() => {
    const unsubscribe = NetInfo.addEventListener((state) => {
      const offline = !state.isConnected || state.isInternetReachable === false;
      const wasOffline = isOfflineRef.current;
      setIsOffline(offline);
      isOfflineRef.current = offline;
      if (!offline && wasOffline && startupDoneRef.current) refreshRates(true);
    });
    NetInfo.fetch().then((state) => {
      const offline = !state.isConnected || state.isInternetReachable === false;
      setIsOffline(offline);
      isOfflineRef.current = offline;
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
          setRates((prev) => (prev.bcv > 0 ? prev : JSON.parse(cachedRates)));
        }
        if (lastTs) setLastSuccessfulUpdate((prev) => prev ?? parseInt(lastTs, 10));
      } catch (e) {
        console.error('Failed to load saved data', e);
      }
    })();
  }, []);

  // ── Primera carga + auto-refresh cada 10 min ───────────────────────
  useEffect(() => {
    const first = setTimeout(() => refreshRates(), 0);
    const interval = setInterval(() => refreshRates(), AUTO_REFRESH_MS);
    return () => {
      clearTimeout(first);
      clearInterval(interval);
    };
  }, [refreshRates]);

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
        loading,
        error,
        refreshRates,
        order,
        updateOrder,
        isOffline,
        lastSuccessfulUpdate,
        getTimeSinceUpdate,
        fetchHistoricalData,
        historicalLoading,
        usdtHistory,
        fetchUsdtHistoricalData,
        usdtHistoryLoading,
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
