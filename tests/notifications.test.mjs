import test from 'node:test';
import assert from 'node:assert/strict';
import { transformFileSync } from '@babel/core';
import { fileURLToPath } from 'node:url';
import { STORAGE_KEYS } from '../src/constants/rates.js';
import { usdtReminderPlan } from '../src/utils/usdtReminderPlan.ts';

// Cargar los servicios reales con dependencias de teléfono y red simuladas.
function load(path, mocks, fetch) {
  const file = fileURLToPath(new URL('../src/' + path, import.meta.url));
  const { code } = transformFileSync(file, {
    babelrc: false,
    configFile: false,
    plugins: ['@babel/plugin-transform-typescript', '@babel/plugin-transform-modules-commonjs'],
  });
  const exports = {};
  const resolve = (name) => {
    assert.ok(name in mocks, name);
    return mocks[name];
  };
  new Function('exports', 'require', 'fetch', code)(exports, resolve, fetch);
  return exports;
}

function device(initial, go = false) {
  const stored = new Map(Object.entries(initial));
  const pending = new Map(['kuanto-usdt-am-1', 'kuanto-usdt-pm-1', 'otro'].map(id => [id, { identifier: id }]));
  const calls = [];
  const scheduled = [];
  const phone = { granted: true, network: true, requests: 0, tokens: 0 };
  const mocks = {
    'expo-constants': { easConfig: { projectId: 'project' } },
    'react-native': { Platform: { OS: 'android', Version: 34 } },
    expo: { isRunningInExpoGo: () => go },
    '../constants/rates': { STORAGE_KEYS },
    '../constants/config': { SUPABASE_URL: 'https://example.invalid', SUPABASE_KEY: 'test' },
    '../utils/usdtReminderPlan': { usdtReminderPlan },
    '@react-native-async-storage/async-storage': {
      getItem: async key => stored.get(key) ?? null,
      setItem: async (key, value) => stored.set(key, value),
      removeItem: async key => stored.delete(key),
      multiGet: async keys => keys.map(key => [key, stored.get(key) ?? null]),
      multiSet: async entries => entries.forEach(([key, value]) => stored.set(key, value)),
    },
    'expo-notifications': {
      setNotificationHandler() {},
      setNotificationChannelAsync: async () => assert.equal(go, false),
      AndroidImportance: { HIGH: 4, DEFAULT: 3 },
      SchedulableTriggerInputTypes: { DATE: 'date' },
      getPermissionsAsync: async () => ({ granted: phone.granted, canAskAgain: true }),
      requestPermissionsAsync: async () => { phone.requests++; return { granted: phone.granted }; },
      getExpoPushTokenAsync: async () => { phone.tokens++; return { data: 'new' }; },
      getAllScheduledNotificationsAsync: async () => [...pending.values()],
      cancelScheduledNotificationAsync: async id => pending.delete(id),
      scheduleNotificationAsync: async request => {
        scheduled.push(request);
        pending.set(request.identifier, request);
      },
      addNotificationReceivedListener: fn => {
        phone.receive = fn;
        return { remove() { delete phone.receive; } };
      },
      addNotificationResponseReceivedListener: fn => {
        phone.open = fn;
        return { remove() { delete phone.open; } };
      },
    },
  };
  mocks['../lib/supabase'] = load('lib/supabase.js', mocks, async (url, options) => {
    calls.push([url.split('/').pop(), JSON.parse(options.body)]);
    return { ok: phone.network };
  });
  mocks['./usdtReminders'] = load('services/usdtReminders.ts', mocks);
  const service = load('services/notificationService.js', mocks);
  return { ...service, stored, calls, pending, scheduled, phone };
}

test('migra los dos horarios, respeta el BCV apagado y no duplica al reabrir', async () => {
  const d = device({ '@notif_usdt': 'true', '@notif_bcv': 'false', '@app_notifications': 'true' });
  await d.syncNotifications();
  assert.equal(d.phone.tokens, 0);
  assert.ok(d.pending.has('otro'));
  assert.ok(![...d.pending.keys()].some(id => /^kuanto-usdt-(am|pm)/.test(id)));
  const count = d.scheduled.length;
  assert.ok(count === 59 || count === 60);
  assert.equal(new Set(d.scheduled.map(r => r.trigger.date.toDateString())).size, count);
  await d.syncNotifications();
  assert.equal(d.scheduled.length, count);
  await d.syncNotifications({ enabled: false });
  assert.deepEqual([...d.pending.keys()], ['otro']);
});

test('el alta sustituye el token viejo y una baja fallida se reintenta al iniciar', async () => {
  const d = device({ '@notif_bcv': 'true', '@notif_push_token': 'old', '@notif_usdt': 'false' });
  await d.syncNotifications();
  assert.deepEqual(d.calls, [
    ['disable_device_push_token', { p_token: 'old' }],
    ['register_device_push_token', { p_token: 'new', p_platform: 'android', p_enabled: true }],
  ]);
  assert.equal(d.scheduled.length, 0);
  d.phone.network = false;
  const status = await d.syncNotifications({ enabled: false });
  assert.equal(status.pending, true);
  assert.equal(d.stored.get('@notif_push_token'), 'new');
  d.phone.network = true;
  const off = await d.syncNotifications();
  assert.equal(off.enabled, false);
  assert.equal(off.pending, false);
  assert.equal(d.stored.has('@notif_push_token'), false);
  assert.deepEqual(d.calls.at(-1), ['disable_device_push_token', { p_token: 'new' }]);
});

test('Expo Go solo programa recordatorios locales', async () => {
  const d = device({}, true);
  await d.syncNotifications();
  assert.equal(d.phone.tokens, 0);
  assert.ok(d.scheduled.length > 0);
  assert.equal(d.scheduled[0].trigger.channelId, undefined);
});

test('si ya rechazó las notificaciones, no se pide permiso al abrir', async () => {
  const d = device({ '@kuanto/notif_prompt_v1': 'true' });
  d.phone.granted = false;
  await d.syncNotifications();
  assert.equal(d.phone.requests, 0);
  assert.equal(d.scheduled.length, 0);
  const status = await d.syncNotifications({ enabled: true });
  assert.ok(status.denied);
  assert.equal(status.enabled, false);
  assert.equal(d.phone.tokens, 0);
});

test('refresca al recibir o abrir una publicación BCV y retira ambos listeners', () => {
  const d = device({});
  let count = 0;
  const stop = d.watchBcvNotifications(() => count++);
  const notification = { request: { content: { data: { type: 'bcv' } } } };
  d.phone.receive(notification);
  d.phone.open({ notification });
  notification.request.content.data.type = 'usdt';
  d.phone.receive(notification);
  assert.equal(count, 2);
  stop();
  assert.equal(d.phone.receive, undefined);
  assert.equal(d.phone.open, undefined);
});

test('el permiso inicial espera a que termine la bienvenida y el alta se hace una vez', async () => {
  const d = device({});
  d.phone.granted = false;
  await d.syncNotifications(undefined, true);
  assert.equal(d.phone.requests, 0);
  assert.equal(d.stored.size, 0);
  d.phone.granted = true;
  await d.syncNotifications();
  await d.syncNotifications();
  assert.equal(d.phone.tokens, 1);
  assert.equal(d.calls.length, 1);
  assert.equal(d.stored.get('@notif_bcv'), 'true');
  assert.ok(d.pending.size > 1);
});

test('un error de alta deja el cambio pendiente y se reintenta sin duplicar los avisos locales', async () => {
  const d = device({ '@app_notifications': 'true' });
  d.phone.network = false;
  assert.equal((await d.syncNotifications()).pending, true);
  const count = d.scheduled.length;
  d.phone.network = true;
  assert.equal((await d.syncNotifications()).pending, false);
  assert.equal(d.calls.length, 2);
  assert.equal(d.scheduled.length, count);
});

test('Notificaciones controla los dos avisos y conserva el cambio al reabrir', async () => {
  const d = device({ '@notif_usdt': 'false', '@notif_bcv': 'true' });
  assert.equal((await d.syncNotifications()).enabled, true);
  assert.equal(d.scheduled.length, 0);
  assert.equal((await d.syncNotifications({ enabled: false })).enabled, false);
  assert.equal(d.calls.at(-1)[0], 'disable_device_push_token');
  assert.equal((await d.syncNotifications()).enabled, false);
  assert.equal((await d.syncNotifications({ enabled: true })).enabled, true);
  assert.equal(d.calls.at(-1)[0], 'register_device_push_token');
  assert.ok(d.pending.size > 1);
  for (const key of ['@notif_usdt', '@notif_bcv', '@app_notifications']) {
    assert.equal(d.stored.get(key), 'true');
  }
  await d.syncNotifications({ enabled: false });
  assert.deepEqual([...d.pending.keys()], ['otro']);
  assert.equal(d.calls.at(-1)[0], 'disable_device_push_token');
  for (const key of ['@notif_usdt', '@notif_bcv', '@app_notifications']) {
    assert.equal(d.stored.get(key), 'false');
  }
});
