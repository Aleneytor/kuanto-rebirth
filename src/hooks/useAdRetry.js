/**
 * Reintento de anuncios: si una carga falla, llama a `retry` más tarde
 * (1, 2, 4… hasta 10 min) o en cuanto se recupera la conexión.
 *
 * `retry` debe ser estable (useCallback). Devuelve una función para reiniciar
 * la espera cuando un anuncio sí carga.
 */
import { useCallback, useEffect, useRef } from 'react';
import NetInfo from '@react-native-community/netinfo';

const RETRY_BASE_MS = 60_000;
const RETRY_MAX_MS = 600_000;

export default function useAdRetry(failed, retry) {
  const failures = useRef(0);

  useEffect(() => {
    if (!failed) return undefined;
    const delay = Math.min(RETRY_BASE_MS * 2 ** failures.current, RETRY_MAX_MS);
    failures.current += 1;
    const timer = setTimeout(retry, delay);
    let wasOffline = false;
    const unsubscribe = NetInfo.addEventListener((state) => {
      // El primer evento es el estado actual: solo cuenta una reconexión.
      if (state.isConnected && state.isInternetReachable !== false && wasOffline) retry();
      wasOffline = state.isConnected === false || state.isInternetReachable === false;
    });
    return () => {
      clearTimeout(timer);
      unsubscribe();
    };
  }, [failed, retry]);

  return useCallback(() => {
    failures.current = 0;
  }, []);
}
