import { formatRateUpdate } from './dates.js';

// El cron P2P se ejecuta a los minutos 00, 05, 10, etc. Damos margen
// para que termine la consulta a ambos proveedores (timeout de 25 s).
const REFRESH_INTERVAL = 5 * 60_000;
const REFRESH_OFFSET = 30_000;

export function nextRateRefreshAt(now) {
  const slot = Math.floor((now - REFRESH_OFFSET) / REFRESH_INTERVAL);
  return (slot + 1) * REFRESH_INTERVAL + REFRESH_OFFSET;
}

export function shouldRefreshRates(lastFetch, now) {
  if (lastFetch == null || now < lastFetch) return true;
  // Una consulta justo antes de la publicación no debe saltarse la siguiente.
  return now >= nextRateRefreshAt(lastFetch) || now - lastFetch >= 120_000;
}

export function percentChange(current, previous) {
  return previous ? ((current - previous) / previous) * 100 : 0;
}

export function bcvChanges(current, previous) {
  return {
    usdChange: percentChange(current.usd, previous?.usd),
    eurChange: percentChange(current.eur, previous?.eur),
    usdChangeBs: previous ? current.usd - previous.usd : 0,
    eurChangeBs: previous ? current.eur - previous.eur : 0,
  };
}

// Recalcular incluso sin conexión. Nunca reutilizar «Hoy» de una caché anterior.
export function ratesForDay(snapshot, today) {
  const next = snapshot.nextRates;
  const nextIsCurrent = next?.rawDate && next.rawDate <= today;
  const nextUpdate = formatRateUpdate(next?.publishedAt, today);
  return {
    ...snapshot,
    ...(nextIsCurrent && {
      bcv: next.usd,
      euro: next.eur,
      ...bcvChanges(next, { usd: snapshot.bcv, eur: snapshot.euro }),
    }),
    lastUpdate: nextIsCurrent ? nextUpdate : formatRateUpdate(snapshot.bcvPublishedAt, today),
    nextRates: next && !nextIsCurrent ? { ...next, lastUpdate: nextUpdate } : null,
    parallelUpdate: formatRateUpdate(snapshot.p2pObservedAt, today),
  };
}
