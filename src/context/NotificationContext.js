import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';
import { syncNotifications, supportsLocal, watchBcvNotifications } from '../services/notificationService';
import { unregisterBackgroundFetch } from '../services/backgroundTask';
import { reportError } from '../services/monitoring';
import { useRates } from './RateContext';
import { useToast } from './ToastContext';

const NotificationContext = createContext(null);

export function NotificationProvider({ children, needsIntro }) {
  const { refreshRates } = useRates();
  const { showToast } = useToast();
  const [state, setState] = useState({ busy: true });
  const syncing = useRef(false);
  const lastSync = useRef(null);

  const sync = useCallback(async (change, intro = false) => {
    // Volver del diálogo de permisos también dispara AppState.active.
    if (syncing.current) return;
    syncing.current = true;
    setState((previous) => ({ ...previous, busy: true }));
    try {
      const result = await syncNotifications(change, intro);
      setState(result);
      lastSync.current = Date.now();
      if (change) {
        if (result.denied) showToast('Permite las notificaciones en los ajustes del teléfono', 'error');
        else if (result.pending) showToast('Cambio pendiente. Se reintentará al volver a Kuanto.', 'info');
        else showToast(change.enabled ? 'Notificaciones activadas' : 'Notificaciones desactivadas', 'success');
      }
    } catch (error) {
      reportError('Notifications.Sync', error);
      setState((previous) => ({ ...previous, busy: false }));
      if (change) showToast('No se pudieron guardar las notificaciones', 'error');
    } finally {
      syncing.current = false;
    }
  }, [showToast]);

  useEffect(() => {
    if (!supportsLocal) return;
    unregisterBackgroundFetch().catch(() => console.warn('No se pudo retirar la tarea anterior'));
    const start = setTimeout(() => sync(undefined, needsIntro), 300);
    const listener = AppState.addEventListener('change', (status) => {
      if (status === 'active' && Date.now() - lastSync.current > 1000) sync(undefined, needsIntro);
    });
    return () => {
      clearTimeout(start);
      listener.remove();
    };
  }, [needsIntro, sync]);

  useEffect(() => watchBcvNotifications(() => refreshRates(false, true)), [refreshRates]);

  return (
    <NotificationContext.Provider value={{ ...state, sync }}>
      {children}
    </NotificationContext.Provider>
  );
}

export function useNotifications() {
  return useContext(NotificationContext);
}
