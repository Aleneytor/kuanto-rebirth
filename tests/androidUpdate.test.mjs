import test from 'node:test';
import assert from 'node:assert/strict';
import { load } from './helpers/loadService.mjs';
import * as updates from '../src/utils/androidUpdate.js';

const { availableUpdate, DISMISS_KEY } = updates;
const release = {
  enabled: true, version_code: 19, version_name: '3.0.1', notes: ['  Mejoras de estabilidad  '], mandatory: false,
};

test('Play compara versionCode, ignora borradores y descarta configuraciones inválidas', () => {
  assert.deepEqual(availableUpdate(release, 18), {
    code: 19, version: '3.0.1', mandatory: false, notes: ['Mejoras de estabilidad'],
  });
  for (const installed of [0, 19, 20, NaN]) assert.equal(availableUpdate(release, installed), null);
  for (const invalid of [
    { enabled: false }, { notes: [] }, { notes: ['  '] }, { notes: [null] },
    { mandatory: 'false' }, { version_name: 'inválida' }, { version_code: '20' },
  ]) assert.equal(availableUpdate({ ...release, ...invalid }, 18), null);
});

test('las 72 horas se aplican únicamente a la versión opcional descartada', () => {
  const at = Date.UTC(2026, 11, 18);
  const dismissed = { code: 19, at };
  const end = at + 72 * 3600 * 1000;
  assert.equal(availableUpdate(release, 18, dismissed, end - 1), null);
  assert.ok(availableUpdate(release, 18, dismissed, end));
  assert.ok(availableUpdate({ ...release, mandatory: true }, 18, dismissed, at));
  assert.ok(availableUpdate({ ...release, version_code: 20 }, 18, dismissed, at));
  assert.ok(availableUpdate(release, 18, dismissed, at - 1));
});

test('la consulta pide una fila activa posterior al binario y recuerda el cierre al reabrir', async () => {
  const values = new Map();
  const api = load('androidUpdate', {
    '../utils/androidUpdate': updates,
    '../constants/config': { ANDROID_PACKAGE: 'com.aleneytor.app' },
    'expo-application': { applicationId: 'com.aleneytor.app', nativeBuildVersion: '18' },
    '@react-native-async-storage/async-storage': {
      getItem: async (key) => values.get(key) ?? null,
      setItem: async (key, value) => values.set(key, value),
    },
    '../lib/supabase': {
      query: async (table, options) => {
        assert.equal(table, 'kuanto_android_updates');
        assert.deepEqual(options.filters, [['enabled', 'eq', 'true'], ['version_code', 'gt', 18]]);
        assert.equal(options.limit, 1);
        assert.equal(options.order, 'version_code.desc');
        return { data: [release] };
      },
    },
  });
  assert.equal((await api.checkAndroidUpdate()).code, 19);
  await api.dismissAndroidUpdate(19);
  assert.equal(await api.checkAndroidUpdate(), null);
  values.set(DISMISS_KEY, '{');
  assert.equal((await api.checkAndroidUpdate()).code, 19);
});
