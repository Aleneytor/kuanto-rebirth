import { isRunningInExpoGo } from 'expo';

// Al crear la instancia se instalan los manejadores de JS y promesas de RNFirebase.
// Una instalación antigua de desarrollo puede no tener aún el módulo nativo.
function connect() {
  if (isRunningInExpoGo()) return null;
  try {
    const { getCrashlytics, recordError } = require('@react-native-firebase/crashlytics');
    const client = getCrashlytics();
    return (error, operation) => recordError(client, error, operation);
  } catch {
    console.warn('Crashlytics no está disponible en esta instalación.');
    return null;
  }
}

const record = connect();
const lastReports = new Map();

// No enviar el mensaje original, respuestas de Supabase ni datos de los formularios.
// Las llamadas usan etiquetas fijas y conservan solo los marcos de la pila.
export function reportError(operation, cause) {
  if (!record) return;
  const now = Date.now();
  if (now - (lastReports.get(operation) ?? 0) < 60000) return;
  lastReports.set(operation, now);
  try {
    const error = new Error(operation);
    const frames = cause?.stack?.split('\n').filter((line) => /^\s*at /.test(line));
    if (frames?.length) error.stack = [`Error: ${operation}`, ...frames].join('\n');
    record(error, operation);
  } catch {
    // Un fallo de telemetría no debe impedir la recuperación de la pantalla.
  }
}
