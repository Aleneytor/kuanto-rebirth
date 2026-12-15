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
import {
  getVenezuelaToday,
  getVenezuelaYesterday,
  parseLocalDate,
  VET_OFFSET_MS,
  WEEKDAYS,
  formatTime,
} from '../utils/dates';

// NOTA: la web tenía un respaldo local ("database/Historial 2023 BCV USD - EUR.txt")
// para cuando Supabase falla. Ese archivo no se publica en la web, así que
// no se pudo recuperar. Si tu amigo te lo pasa, colócalo en
// src/data/historical.json con forma { rates: [{date, usd, eur}] } y
// cambia esta función para hacer require() de él.
async function loadLocalHistoricalData() {
  return { rates: [] };
}

function percentChange(current, previous) {
  return previous && previous !== 0 ? ((current - previous) / previous) * 100 : 0;
}

export const fetchAllRates = async () => {
  try {
    const today = getVenezuelaToday();
    const { data, error } = await query('daily_rates', {
      select:
        'rate_date, bcv_usd, bcv_eur, p2p_average, p2p_daily_average, p2p_sources, bcv_published_at, p2p_observed_at',
      order: 'rate_date.desc',
      limit: 45,
    });

    let bcvHistory = [];
    let nextRates = null;
    let p2pHistory = [];

    if (!error && data) {
      const bcvRows = data
        .filter((r) => r.bcv_usd > 0 && r.bcv_eur > 0)
        .map((r) => ({ date: r.rate_date, usd: parseFloat(r.bcv_usd), eur: parseFloat(r.bcv_eur) }));

      bcvHistory = bcvRows.filter((r) => r.date <= today);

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
        };
      }

      p2pHistory = data
        .filter((r) => r.rate_date <= today && parseFloat(r.p2p_average || 0) > 0)
        .map((r) => ({
          date: r.rate_date,
          average: parseFloat(r.p2p_average),
          dailyAverage: parseFloat(r.p2p_daily_average || r.p2p_average),
          sources: r.p2p_sources || {},
          observedAt: r.p2p_observed_at,
        }));
    } else {
      console.warn('[RateService] Supabase failed, falling back to local data:', error);
      const local = await loadLocalHistoricalData();
      bcvHistory = (local.rates || []).sort((a, b) => new Date(b.date) - new Date(a.date));
    }

    const current = bcvHistory.find((r) => r.date <= today) || { date: today, usd: 0, eur: 0 };
    const history = bcvHistory.slice(0, 30);

    let usdChange = 0;
    let eurChange = 0;
    // Diferencia en Bs contra la tasa anterior (se muestra alternando con el %).
    let usdChangeBs = 0;
    let eurChangeBs = 0;
    if (bcvHistory.length >= 2) {
      usdChange = percentChange(current.usd, bcvHistory[1].usd);
      eurChange = percentChange(current.eur, bcvHistory[1].eur);
      usdChangeBs = current.usd - bcvHistory[1].usd;
      eurChangeBs = current.eur - bcvHistory[1].eur;
    }

    let p2p = { binance: { buy: 0, sell: 0 }, bybit: { buy: 0, sell: 0 } };
    let parallel = 0;
    let parallelUpdate = formatTime(new Date());
    let usdtChange = 0;
    let usdtChangeBs = 0;

    const latestP2p = p2pHistory[0];
    if (latestP2p) {
      parallel = latestP2p.average;
      if (latestP2p.observedAt) parallelUpdate = formatTime(latestP2p.observedAt);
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

    // Texto "Actualizado: Hoy, 5:00pm" / "Ayer, 5:00pm" / "Viernes 21/11/26, 5:00pm"
    const publishTime = '5:00pm';
    let lastUpdate = '';
    if (current && current.date) {
      const d = current.date;
      if (d === getVenezuelaToday()) lastUpdate = `Hoy, ${publishTime}`;
      else if (d === getVenezuelaYesterday()) lastUpdate = `Ayer, ${publishTime}`;
      else {
        const [y, m, day] = d.split('-');
        const weekday = parseLocalDate(d).toLocaleDateString('es-VE', { weekday: 'long' });
        const yy = y.substr(-2);
        lastUpdate = `${weekday.charAt(0).toUpperCase() + weekday.slice(1)} ${day}/${m}/${yy}, ${publishTime}`;
      }
    } else {
      lastUpdate = 'Sin datos';
    }

    return {
      bcv: current ? current.usd : 0,
      euro: current ? current.eur : 0,
      usdChange,
      eurChange,
      usdChangeBs,
      eurChangeBs,
      parallel,
      usdtChange,
      usdtChangeBs,
      parallelUpdate,
      lastUpdate,
      nextRates,
      history,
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
  try {
    const since = getStartDateForRange(range);
    const { data, error } = await query('daily_rates', {
      select: 'rate_date, bcv_usd, bcv_eur',
      filters: [
        ['rate_date', 'gte', since],
        ['bcv_usd', 'not.is', 'null'],
      ],
      order: 'rate_date.desc',
      limit: 5000,
    });
    if (error) {
      console.error('[RateService] Supabase error:', error);
      const local = await loadLocalHistoricalData();
      return (local.rates || [])
        .filter((r) => r.date >= since)
        .sort((a, b) => new Date(b.date) - new Date(a.date));
    }
    if (!data || data.length === 0) return [];
    return data.map((r) => ({ date: r.rate_date, usd: parseFloat(r.bcv_usd), eur: parseFloat(r.bcv_eur) }));
  } catch (e) {
    console.error('Error fetching historical rates:', e);
    return [];
  }
};

/** Tasa BCV vigente en una fecha (la última publicada <= fecha). */
export const fetchHistoricalByDate = async (ymd) => {
  try {
    const { data, error } = await query('daily_rates', {
      select: 'rate_date, bcv_usd, bcv_eur',
      filters: [
        ['rate_date', 'lte', ymd],
        ['bcv_usd', 'not.is', 'null'],
      ],
      order: 'rate_date.desc',
      limit: 1,
    });
    const row = data && data[0];
    if (error || !row) {
      if (error) console.error('[RateService] Supabase error:', error);
      const local = await loadLocalHistoricalData();
      return local.rates?.find((r) => r.date === ymd) || null;
    }
    return { date: row.rate_date, usd: parseFloat(row.bcv_usd), eur: parseFloat(row.bcv_eur) };
  } catch (e) {
    console.error('[RateService] Error fetching historical by date:', e);
    return null;
  }
};

/** Historial del promedio USDT, más reciente primero. */
export const fetchUsdtHistory = async (range = 'week') => {
  try {
    const since = getStartDateForRange(range);
    const { data, error } = await query('daily_rates', {
      select: 'rate_date, p2p_average, p2p_daily_average',
      filters: [['rate_date', 'gte', since]],
      order: 'rate_date.desc',
    });
    if (error) {
      console.error('Error fetching USDT history from Supabase:', error);
      return [];
    }
    if (!data || data.length === 0) return [];
    return data
      .map((r) => ({
        date: r.rate_date,
        usdt: parseFloat(r.p2p_daily_average ?? r.p2p_average ?? 0),
      }))
      .filter((r) => r.usdt > 0)
      .sort((a, b) => new Date(b.date) - new Date(a.date));
  } catch (e) {
    console.error('Error in fetchUsdtHistory:', e);
    return [];
  }
};
