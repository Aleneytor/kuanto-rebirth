import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, StyleSheet } from 'react-native';
import { BlurTargetView, BlurView } from 'expo-blur';
import { checkAndroidUpdate, dismissAndroidUpdate } from '../services/androidUpdate';
import { checkAndPromptReview } from '../services/appActions';
import { reportError } from '../services/monitoring';
import UpdateModal from './UpdateModal.android';

const CHECK_INTERVAL = 60 * 60 * 1000;
const RETRY_INTERVAL = 5 * 60 * 1000;

export default function UpdateGate({ children, ready }) {
  const target = useRef(null);
  const [update, setUpdate] = useState(null);
  const request = useRef(0);
  const nextCheck = useRef(0);
  const reviewChecked = useRef(false);

  useEffect(() => {
    if (!ready) return;
    let timer;
    let reviewTimer;
    async function check() {
      if (AppState.currentState === 'background') return;
      const now = Date.now();
      if (now < nextCheck.current) {
        timer = setTimeout(check, nextCheck.current - now);
        return;
      }
      const id = ++request.current;
      let result = null;
      let interval = CHECK_INTERVAL;
      try {
        result = await checkAndroidUpdate();
        // Detectar pronto una retirada del aviso obligatorio en Supabase.
        if (result?.mandatory) interval = RETRY_INTERVAL;
      } catch {
        // No bloquear el uso de Kuanto por un fallo de red o de configuración.
        interval = RETRY_INTERVAL;
      }
      if (id !== request.current) return;
      setUpdate(result);
      nextCheck.current = Date.now() + interval;
      timer = setTimeout(check, interval);
      if (!reviewChecked.current && !result) {
        reviewTimer = setTimeout(() => {
          reviewChecked.current = true;
          checkAndPromptReview();
        }, 1500);
      }
    }
    const stop = () => {
      clearTimeout(timer);
      clearTimeout(reviewTimer);
      request.current++;
    };
    const listener = AppState.addEventListener('change', (state) => {
      stop();
      if (state === 'active') check();
    });
    check();
    return () => { stop(); listener.remove(); };
  }, [ready]);

  const dismiss = useCallback(() => {
    if (!update || update.mandatory) return;
    setUpdate(null);
    dismissAndroidUpdate(update.code).catch((error) => reportError('Updates.Dismiss', error));
  }, [update]);

  return (
    <>
      <BlurTargetView ref={target} style={styles.content}>
        {children}
      </BlurTargetView>
      {update && (
        <>
          <BlurView
            pointerEvents="none"
            blurTarget={target}
            blurMethod="dimezisBlurViewSdk31Plus"
            intensity={48}
            tint="dark"
            style={StyleSheet.absoluteFill}
          />
          <UpdateModal key={update.code} update={update} onClose={dismiss} />
        </>
      )}
    </>
  );
}

const styles = StyleSheet.create({ content: { flex: 1 } });
