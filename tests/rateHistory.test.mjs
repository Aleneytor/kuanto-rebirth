import test from 'node:test';
import assert from 'node:assert/strict';
import { transformFileSync } from '@babel/core';
import { fileURLToPath } from 'node:url';
import * as React from 'react';
import * as jsx from 'react/jsx-runtime';
import { renderToStaticMarkup } from 'react-dom/server';
import * as constants from '../src/constants/rates.js';
import * as dates from '../src/utils/dates.js';
import * as rateUpdates from '../src/utils/rateUpdates.js';
import * as currency from '../src/utils/formatCurrency.js';
import * as history from '../src/utils/rateHistory.js';

const { loadHistory, mergeHistory } = history;

// Mismo código que ejecuta Metro, aislando la red y los recursos nativos.
function load(path, mocks) {
  const { code } = transformFileSync(fileURLToPath(new URL(path, import.meta.url)), {
    babelrc: false,
    configFile: false,
    plugins: [
      ['@babel/plugin-transform-react-jsx', { runtime: 'automatic' }],
      '@babel/plugin-transform-modules-commonjs',
    ],
  });
  const exports = {};
  const resolve = (name) => {
    assert.ok(Object.hasOwn(mocks, name), name);
    return mocks[name];
  };
  new Function('exports', 'require', code)(exports, resolve);
  return exports;
}

const sunday = '2026-12-13';
const friday = '2026-12-11';
const service = (query) => load('../src/services/rateService.js', {
  '../lib/supabase': { query },
  '../utils/dates': { ...dates, getVenezuelaToday: () => sunday },
  '../utils/rateUpdates': rateUpdates,
});
const share = load('../src/utils/shareTexts.js', {
  './dates': dates,
  './formatCurrency': currency,
  './pagoMovil': {},
  '../constants/banks': {},
});

test('el domingo conserva el BCV del viernes y comparte el promedio USDT con su propia fecha', async () => {
  const api = service(async (_, { filters }) => {
    const [, operator, date] = filters[0];
    assert.equal(date, sunday);
    return { data: operator === 'lte'
      ? [{ rate_date: friday, bcv_usd: 939.32, bcv_eur: 1014.04 }]
      : [{ rate_date: sunday, p2p_average: 1094, p2p_daily_average: 1093.81 }] };
  });
  const bcv = await api.fetchHistoricalByDate(sunday);
  const usdt = await api.fetchUsdtByDate(sunday, [{ date: friday, usdt: 1097.62 }]);
  assert.equal(usdt.usdt, 1093.81);
  const historical = { date: bcv.date, usdtDate: usdt.date };
  for (const [id, rate, date] of [['usd', bcv.usd, '11/12/2026'], ['eur', bcv.eur, '11/12/2026'], ['parallel', usdt.usdt, '13/12/2026']]) {
    const p = { id, rate, title: id, historicalDate: share.historicalShareDate(id, historical) };
    assert.equal(share.shareDate(p), date);
    assert.ok(share.buildRateShareText(p).includes('📅 ' + date));
    const calculation = share.buildRateShareText({ ...p, isExpanded: true, foreignAmount: '1,00', bsAmount: currency.formatCurrency(rate) });
    assert.ok(calculation.includes('📅 ' + date));
    assert.ok(calculation.includes(currency.formatCurrency(rate)));
  }
});

test('si falta una fecha exacta de USDT no se arrastra la última cotización', async () => {
  let calls = 0;
  const api = service(async (_, { filters, limit }) => {
    calls++;
    assert.deepEqual(filters[0], ['rate_date', 'eq', sunday]);
    assert.equal(limit, 1);
    return { data: [] };
  });
  assert.equal(await api.fetchUsdtByDate(sunday, [{ date: friday, usdt: 1097.62 }]), null);
  assert.equal(await api.fetchUsdtByDate('2025-12-13'), null);
  const hit = { date: sunday, usdt: 1093.81 };
  assert.deepEqual(await api.fetchUsdtByDate(sunday, [hit]), hit);
  assert.equal(calls, 1);
});

test('un fallo al consultar una fecha permite reintentar y no equivale a sin cotización', async () => {
  const api = service(async () => ({ error: { status: 503, message: 'Servicio caído' } }));
  await assert.rejects(api.fetchHistoricalByDate(sunday), /Servicio caído/);
  await assert.rejects(api.fetchUsdtByDate(sunday), /Servicio caído/);
  const empty = service(async () => ({ data: [] }));
  assert.equal(await empty.fetchHistoricalByDate(sunday), null);
});

test('el refresco corto actualiza los dos historiales sin duplicar fechas ni perder filas antiguas', async () => {
  const calls = [];
  const api = service(async (_, { limit }) => {
    calls.push(limit);
    return { data: [
      { rate_date: sunday, p2p_average: 1094, p2p_daily_average: 1093.81 },
      { rate_date: friday, bcv_usd: 939.32, bcv_eur: 1014.04 },
    ] };
  });
  const result = await api.fetchAllRates();
  assert.deepEqual(calls, [45]);
  const old = { date: '2026-02-01', usdt: 400 };
  assert.deepEqual(mergeHistory(result.recentUsdt, [{ date: sunday, usdt: 1090 }, old]),
    [{ date: sunday, usdt: 1093.81 }, old]);
  assert.equal(mergeHistory(result.history, [{ date: friday, usd: 900 }])[0].usd, 939.32);
});

test('sin red o con datos vacíos conserva el historial aunque haya vencido y no cambia su antigüedad', async () => {
  const data = [{ date: friday, usdt: 1097.62 }];
  let writes = 0;
  const storage = { getItem: async () => JSON.stringify({ data, timestamp: 1 }), setItem: async () => writes++ };
  const api = service(async () => ({ error: new Error('Sin red') }));
  for (const fetchRows of [api.fetchUsdtHistory, api.fetchHistoricalRates, async () => []]) {
    assert.deepEqual(await loadHistory(storage, 'all', 1000, fetchRows), data);
  }
  assert.equal(writes, 0);
  await assert.rejects(loadHistory({ ...storage, getItem: async () => null }, 'all', 1000, api.fetchUsdtHistory), /Sin red/);
});

test('recupera una caché dañada y reutiliza el historial válido hasta el vencimiento', async () => {
  let saved = '{';
  const storage = { getItem: async () => saved, setItem: async (_, value) => { saved = value; } };
  const data = [{ date: sunday, usdt: 1093.81 }];
  let calls = 0;
  const fetchRows = async () => { calls++; return data; };
  for (let i = 0; i < 2; i++) assert.deepEqual(await loadHistory(storage, 'all', 60000, fetchRows), data);
  assert.equal(calls, 1);
});

test('actualizar a mano consulta solo tasas y dos aperturas simultáneas comparten el historial', async () => {
  const calls = [];
  const saved = new Map();
  const { RateProvider, useRates } = load('../src/context/RateContext.js', {
    react: React,
    'react/jsx-runtime': jsx,
    'react-native': {},
    '@react-native-community/netinfo': {},
    '@react-native-async-storage/async-storage': {
      getItem: async (key) => saved.get(key) ?? null,
      setItem: async (key, value) => saved.set(key, value),
    },
    '../services/monitoring': { reportError() {} },
    '../services/rateService': {
      fetchAllRates: async () => { calls.push('actual'); return { bcv: 939.32 }; },
      fetchHistoricalRates: async () => { calls.push('bcv'); return [{ date: friday, usd: 939.32 }]; },
      fetchUsdtHistory: async () => { calls.push('usdt'); return [{ date: sunday, usdt: 1093.81 }]; },
    },
    '../constants/rates': constants,
    '../utils/dates': dates,
    '../utils/rateUpdates': rateUpdates,
    '../utils/rateHistory': history,
    './ToastContext': { useToast: () => ({ showToast() {} }) },
  });
  let context;
  function Consumer() {
    context = useRates();
    return null;
  }
  renderToStaticMarkup(React.createElement(RateProvider, null, React.createElement(Consumer)));
  await context.refreshRates(true);
  assert.deepEqual(calls, ['actual']);
  assert.equal(JSON.parse(saved.get(constants.STORAGE_KEYS.ratesCache)).bcv, 939.32);
  await Promise.all([context.loadFullHistory(), context.loadFullHistory()]);
  await context.loadFullHistory();
  assert.deepEqual(calls, ['actual', 'bcv', 'usdt']);
});
