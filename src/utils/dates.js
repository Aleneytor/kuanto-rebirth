// Venezuela = UTC-4 (sin horario de verano). La web original calcula
// "hoy" restando 4h (144e5 ms) al timestamp y tomando la fecha ISO.
export const VET_OFFSET_MS = 4 * 60 * 60 * 1000;

export const WEEKDAYS = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'];
export const WEEKDAYS_SHORT = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];
export const MONTHS = [
  'Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio',
  'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre',
];
export const MONTHS_SHORT = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'];

/** Fecha de hoy en Venezuela, formato YYYY-MM-DD. */
export function getVenezuelaToday() {
  return new Date(Date.now() - VET_OFFSET_MS).toISOString().split('T')[0];
}

/** Fecha de mañana en Venezuela, formato YYYY-MM-DD. */
export function getVenezuelaTomorrow() {
  const d = new Date(Date.now() - VET_OFFSET_MS);
  d.setDate(d.getDate() + 1);
  return d.toISOString().split('T')[0];
}

/** Convierte 'YYYY-MM-DD' en Date local (sin desfase de zona horaria). */
export function parseLocalDate(ymd) {
  const [y, m, d] = ymd.split('-');
  return new Date(parseInt(y, 10), parseInt(m, 10) - 1, parseInt(d, 10));
}

/** Date local → 'YYYY-MM-DD' (usa la fecha del calendario del usuario). */
export function toYMD(date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/** 'YYYY-MM-DD' → nombre del día ("Lunes"). */
export function weekdayName(ymd) {
  return WEEKDAYS[parseLocalDate(ymd).getDay()];
}

/** "Lunes 24 De Noviembre" (formato de fechas históricas en las tarjetas). */
export function formatLongDate(ymd) {
  if (!ymd) return '';
  const d = parseLocalDate(ymd);
  return `${WEEKDAYS[d.getDay()]} ${d.getDate()} de ${MONTHS[d.getMonth()]}`;
}

/** Los instantes de Supabase incluyen zona horaria. Tanto el día como la hora se muestran en Venezuela. */
export function formatRateUpdate(timestamp, today = getVenezuelaToday()) {
  if (!timestamp) return '';
  const instant = Date.parse(timestamp);
  if (!Number.isFinite(instant)) return '';
  const vet = new Date(instant - VET_OFFSET_MS);
  const day = vet.toISOString().slice(0, 10);
  const daysAgo = (Date.parse(today) - Date.parse(day)) / 86400000;
  if (daysAgo < 0) return '';
  const label = daysAgo === 0 ? 'Hoy' : daysAgo === 1 ? 'Ayer' : `${day.slice(8)}/${day.slice(5, 7)}`;
  const hours = vet.getUTCHours();
  const minutes = String(vet.getUTCMinutes()).padStart(2, '0');
  return `${label} ${hours % 12 || 12}:${minutes} ${hours < 12 ? 'am' : 'pm'}`;
}
