/**
 * RateService — obtención y cálculo de tasas.
 *
 * Portado 1:1 desde el bundle de kuanto.online/app (services/rateService).
 * Fuente única: tabla `daily_rates` de Supabase, con columnas:
 *   rate_date, bcv_usd, bcv_eur, p2p_average, p2p_daily_average,
 *   p2p_sources ({ binance: {buy, sell}, bybit: {buy, sell} }),
 *   bcv_published_at, p2p_observed_at
 *
 * Reglas importantes que se mantienen:
 *  - "Hoy" se calcula en hora de Venezuela (UTC-4).
 *  - La tasa BCV vigente es la última con fecha <= hoy. Si existe una fila
 *    con fecha > hoy, es la "próxima tasa" (el BCV publica la del día hábil
 *    siguiente por la tarde).
 *  - % de cambio = (actual - anterior) / anterior * 100.
 *  - USDT = promedio P2P (p2p_average); el cambio se calcula con
 *    p2p_daily_average contra el día anterior.
 */
import { query } from '../lib/supabase';
import { bcvChanges, percentChange } from '../utils/rateUpdates';
import { getVenezuelaToday, VET_OFFSET_MS, WEEKDAYS } from '../utils/dates';

// Un fallo de red no equivale a una consulta válida sin filas.
async function queryRates(options) {
  const { data, error } = await query('daily_rates', options);
  if (error) throw error instanceof Error ? error : new Error(error.message || 'Error de Supabase');
  if (!Array.isArray(data)) throw new Error('Respuesta de tasas inválida');
  return data;
}

export const fetchAllRates = async () => {
  try {
    const today = getVenezuelaToday();
    const data = await queryRates({
      select:
        'rate_date, bcv_usd, bcv_eur, p2p_average, p2p_daily_average, p2p_sources, bcv_published_at, p2p_observed_at',
      order: 'rate_date.desc',
      limit: 45,
    });

    let nextRates = null;
    const bcvRows = data
      .filter((r) => r.bcv_usd > 0 && r.bcv_eur > 0)
      .map((r) => ({
        date: r.rate_date,
        usd: parseFloat(r.bcv_usd),
        eur: parseFloat(r.bcv_eur),
        publishedAt: r.bcv_published_at,
      }));
    const bcvHistory = bcvRows.filter((r) => r.date <= today);
    const upcoming = bcvRows
      .filter((r) => r.date > today)
      .sort((a, b) => a.date.localeCompare(b.date))[0];
    if (upcoming) {
      const [y, m, d] = upcoming.date.split('-');
      const dayName = WEEKDAYS[new Date(parseInt(y), parseInt(m) - 1, parseInt(d)).getDay()];
      nextRates = {
        usd: upcoming.usd,
        eur: upcoming.eur,
        date: `${dayName} (${String(d).padStart(2, '0')}/${String(m).padStart(2, '0')})`,
        rawDate: upcoming.date,
        publishedAt: upcoming.publishedAt,
      };
    }
    const p2pHistory = data
      .filter((r) => r.rate_date <= today && parseFloat(r.p2p_average || 0) > 0)
      .map((r) => ({
        date: r.rate_date,
        average: parseFloat(r.p2p_average),
        dailyAverage: parseFloat(r.p2p_daily_average || r.p2p_average),
        sources: r.p2p_sources || {},
        observedAt: r.p2p_observed_at,
      }));

    const current = bcvHistory.find((r) => r.date <= today);
    // Una consulta fallida no debe reemplazar la última tasa guardada por ceros.
    if (!current) throw new Error('No hay tasas BCV vigentes disponibles');
    const history = bcvHistory.slice(0, 30);

    let p2p = { binance: { buy: 0, sell: 0 }, bybit: { buy: 0, sell: 0 } };
    let parallel = 0;
    let usdtChange = 0;
    let usdtChangeBs = 0;

    const latestP2p = p2pHistory[0];
    if (latestP2p) {
      parallel = latestP2p.average;
      const sources = latestP2p.sources || {};
      const binance = sources.binance || {};
      const bybit = sources.bybit || {};
      p2p = {
        binance: {
          buy: parseFloat(binance.buy ?? parallel) || 0,
          sell: parseFloat(binance.sell ?? parallel) || 0,
        },
        bybit: {
          buy: parseFloat(bybit.buy ?? parallel) || 0,
          sell: parseFloat(bybit.sell ?? parallel) || 0,
        },
      };
      if (p2pHistory.length >= 2) {
        usdtChange = percentChange(latestP2p.dailyAverage, p2pHistory[1].dailyAverage);
        usdtChangeBs = latestP2p.dailyAverage - p2pHistory[1].dailyAverage;
      }
    }

    return {
      bcv: current.usd,
      euro: current.eur,
      ...bcvChanges(current, bcvHistory[1]),
      parallel,
      usdtChange,
      usdtChangeBs,
      // La fecha de vigencia no indica cuándo se publicó la tasa.
      bcvPublishedAt: current.publishedAt,
      p2pObservedAt: latestP2p?.observedAt,
      nextRates,
      history,
      // Reutilizar las filas de la consulta corta al refrescar las gráficas.
      recentUsdt: p2pHistory.map(({ date, dailyAverage }) => ({ date, usdt: dailyAverage })),
      p2p,
    };
  } catch (e) {
    console.error('Error fetching rates:', e);
    throw e;
  }
};

/** Fecha de inicio (YYYY-MM-DD) para cada rango del historial. */
function getStartDateForRange(range) {
  const d = new Date(Date.now() - VET_OFFSET_MS);
  switch (range) {
    case 'week':
      d.setDate(d.getDate() - 7);
      break;
    case 'month':
      d.setDate(d.getDate() - 30);
      break;
    case 'year':
      d.setFullYear(d.getFullYear() - 1);
      break;
    case 'all':
      d.setFullYear(2020, 0, 1);
      break;
    default:
      d.setDate(d.getDate() - 8);
  }
  return d.toISOString().split('T')[0];
}

/** Historial BCV (USD/EUR) desde el inicio del rango, más reciente primero. */
export const fetchHistoricalRates = async (range = 'week') => {
  const data = await queryRates({
    select: 'rate_date, bcv_usd, bcv_eur',
    filters: [
      ['rate_date', 'gte', getStartDateForRange(range)],
      ['bcv_usd', 'not.is', 'null'],
    ],
    order: 'rate_date.desc',
  });
  return data.map((r) => ({ date: r.rate_date, usd: parseFloat(r.bcv_usd), eur: parseFloat(r.bcv_eur) }));
};

/** El BCV sigue vigente hasta la siguiente publicación, incluso en feriados. */
export const fetchHistoricalByDate = async (ymd) => {
  const [row] = await queryRates({
    select: 'rate_date, bcv_usd, bcv_eur',
    filters: [
      ['rate_date', 'lte', ymd],
      ['bcv_usd', 'not.is', 'null'],
    ],
    order: 'rate_date.desc',
    limit: 1,
  });
  if (!row) return null;
  return { date: row.rate_date, usd: parseFloat(row.bcv_usd), eur: parseFloat(row.bcv_eur) };
};

async function queryUsdt(dateFilter, limit) {
  const data = await queryRates({
    select: 'rate_date, p2p_average, p2p_daily_average',
    filters: [dateFilter, ['p2p_average', 'gt', '0']],
    order: 'rate_date.desc',
    limit,
  });
  return data
    .map((r) => ({ date: r.rate_date, usdt: parseFloat(r.p2p_daily_average ?? r.p2p_average) }))
    .filter((r) => r.usdt > 0);
}

export const fetchUsdtHistory = (range = 'week') =>
  queryUsdt(['rate_date', 'gte', getStartDateForRange(range)]);

/** USDT cotiza todos los días. Nunca atribuir a un día el promedio de otro. */
export async function fetchUsdtByDate(ymd, history = []) {
  if (ymd < '2026-01-12') return null; // Inicio de la serie USDT.
  const cached = history.find((row) => row.date === ymd && row.usdt > 0);
  if (cached) return cached;
  const [row] = await queryUsdt(['rate_date', 'eq', ymd], 1);
  return row ?? null;
}
