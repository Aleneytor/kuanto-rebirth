import test from 'node:test';
import assert from 'node:assert/strict';
import { usdtReminderPlan } from '../src/utils/usdtReminderPlan.ts';

const local = (hours, minutes = 0) => new Date(2026, 11, 31, hours, minutes);
const time = (date) => date.getHours() * 60 + date.getMinutes();

test('una hora aleatoria por día local, incluso al cambiar de año', () => {
  let i = 0;
  const { dates } = usdtReminderPlan(local(8), {}, false, () => [0, 0.99999][i++ % 2]);
  assert.equal(dates.length, 60);
  assert.equal(new Set(dates.map((date) => date.toDateString())).size, 60);
  dates.forEach((date, index) => assert.equal(time(date), index % 2 ? 839 : 660));
  assert.equal(dates[1].getFullYear(), 2027);
});

test('abrir varias veces conserva la hora y no repite un aviso que ya pasó', () => {
  const { minutes, dates } = usdtReminderPlan(local(9), {}, false, () => 0.5);
  assert.equal(time(dates[0]), 750);
  assert.deepEqual(usdtReminderPlan(local(12), minutes, false).dates, dates);
  assert.deepEqual(usdtReminderPlan(local(12, 30), minutes, false).dates, dates.slice(1));
  const next = usdtReminderPlan(new Date(2027, 0, 1, 10), minutes, false);
  assert.deepEqual(next.dates.slice(0, -1), dates.slice(1));
});

test('activar a mediodía solo elige minutos futuros y después de la ventana espera a mañana', () => {
  assert.equal(time(usdtReminderPlan(local(12), {}, false, () => 0).dates[0]), 721);
  for (const now of [local(13, 59), local(14), local(20)]) {
    assert.equal(usdtReminderPlan(now, {}, false).dates[0].getDate(), 1);
  }
});

test('si ya había un aviso antiguo hoy, el primero nuevo es mañana incluso tras reiniciar', () => {
  const { minutes, dates } = usdtReminderPlan(local(10), {}, true);
  assert.equal(dates[0].getDate(), 1);
  assert.deepEqual(usdtReminderPlan(local(10, 15), minutes, false).dates, dates);
});
