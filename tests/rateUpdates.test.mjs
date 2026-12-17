import assert from 'node:assert/strict';
import test from 'node:test';
import { formatRateUpdate } from '../src/utils/dates.js';
import { nextRateRefreshAt, ratesForDay, shouldRefreshRates } from '../src/utils/rateUpdates.js';

const snapshot = {
  bcv: 100,
  euro: 120,
  bcvPublishedAt: '2026-12-15T21:05:03.934+00:00',
  p2pObservedAt: '2026-12-17T03:05:00Z',
  nextRates: { usd: 110, eur: 114, rawDate: '2026-12-17', publishedAt: '2026-12-16T21:26:00Z' },
};

test('USDT se consulta después de la publicación aunque se acaba de abrir la app', () => {
  const before = Date.parse('2026-12-16T17:05:12-04:00');
  const due = Date.parse('2026-12-16T17:05:30-04:00');
  assert.equal(nextRateRefreshAt(before), due);
  assert.equal(shouldRefreshRates(before, due - 1), false);
  assert.equal(shouldRefreshRates(before, due), true);
  assert.equal(nextRateRefreshAt(due), due + 300_000);
  assert.equal(nextRateRefreshAt(due - 300_000), due);
});

test('las 288 consultas del día se alinean con el cron P2P y cruzan medianoche sin deriva', () => {
  const first = Date.parse('2026-12-16T00:00:30-04:00');
  let due = first;
  for (let i = 1; i <= 288; i++) {
    due = nextRateRefreshAt(due + 1250);
    assert.equal(due, first + i * 300_000);
  }
  assert.equal(due, Date.parse('2026-12-17T00:00:30-04:00'));
});

test('volver a la app el mismo día refresca la cotización sin repetir consultas inmediatas', () => {
  const last = Date.parse('2026-12-16T16:17:00-04:00');
  assert.equal(shouldRefreshRates(null, last), true);
  assert.equal(shouldRefreshRates(last, last + 1000), false);
  assert.equal(shouldRefreshRates(last, last + 120_000), true);
  assert.equal(shouldRefreshRates(last, last + 3_600_000), true);
});

test('una nueva observación P2P cambia la hora aunque el valor y el BCV sigan iguales', () => {
  const before = ratesForDay(snapshot, '2026-12-16');
  const after = ratesForDay({ ...snapshot, p2pObservedAt: '2026-12-17T03:45:00Z' }, '2026-12-16');
  assert.equal(before.parallelUpdate, 'Hoy 11:05 pm');
  assert.equal(after.parallelUpdate, 'Hoy 11:45 pm');
  assert.equal(after.lastUpdate, before.lastUpdate);
});

test('una tasa vigente hoy puede haberse publicado ayer', () => {
  const rates = ratesForDay(snapshot, '2026-12-16');
  assert.equal(rates.lastUpdate, 'Ayer 5:05 pm');
  assert.equal(rates.nextRates.lastUpdate, 'Hoy 5:26 pm');
  assert.equal(rates.parallelUpdate, 'Hoy 11:05 pm');
});

test('la fecha relativa cambia a medianoche de Venezuela incluso al cambiar de año', () => {
  const today = '2027-01-01';
  assert.equal(formatRateUpdate('2027-01-01T03:59:59Z', today), 'Ayer 11:59 pm');
  assert.equal(formatRateUpdate('2027-01-01T04:00:00Z', today), 'Hoy 12:00 am');
  assert.equal(formatRateUpdate('2027-01-01T12:00:00-04:00', today), 'Hoy 12:00 pm');
  assert.equal(formatRateUpdate('2026-12-29T21:00:00Z', today), '29/12 5:00 pm');
});

test('el cambio de día actualiza la tasa guardada y conserva su hora de publicación', () => {
  const rates = ratesForDay(snapshot, '2026-12-17');
  assert.equal(rates.bcv, 110);
  assert.equal(rates.euro, 114);
  assert.equal(rates.usdChange, 10);
  assert.equal(rates.eurChangeBs, -6);
  assert.equal(rates.lastUpdate, 'Ayer 5:26 pm');
  assert.equal(rates.parallelUpdate, 'Ayer 11:05 pm');
  assert.equal(rates.nextRates, null);
  assert.equal(snapshot.bcv, 100);
});

test('sin hora válida se descartan las etiquetas antiguas de la caché', () => {
  const rates = ratesForDay({ lastUpdate: 'Hoy, 5:00pm', parallelUpdate: '9:30 am' }, '2026-12-16');
  assert.equal(rates.lastUpdate, '');
  assert.equal(rates.parallelUpdate, '');
  assert.equal(formatRateUpdate('inválida'), '');
});
