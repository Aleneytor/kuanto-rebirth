import { useEffect, useState } from 'react';
import { Alert } from 'react-native';
import * as Clipboard from 'expo-clipboard';

export default function useShareClipboard() {
  const [copied, setCopied] = useState(null);
  useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(() => setCopied(null), 2000);
    return () => clearTimeout(timer);
  }, [copied]);

  const copy = async (key, value) => {
    try {
      const ok = await Clipboard.setStringAsync(value, { android: { isSensitive: true }, ios: { localOnly: true } });
      if (!ok) throw new Error();
      setCopied(key);
    } catch {
      Alert.alert('No se pudo copiar', 'Revisa el acceso al portapapeles e intenta de nuevo.');
    }
  };

  return { copied, copy };
}
