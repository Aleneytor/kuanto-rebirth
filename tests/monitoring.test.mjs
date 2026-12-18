import test from 'node:test';
import assert from 'node:assert/strict';
import { load } from './helpers/loadService.mjs';

test('los informes controlados conservan la pila sin adjuntar mensajes ni repetir un error en un minuto', () => {
  const reports = [];
  const { reportError } = load('monitoring.android', {
    expo: { isRunningInExpoGo: () => false },
    '@react-native-firebase/crashlytics': {
      getCrashlytics: () => ({}),
      recordError: (_, error, operation) => reports.push({ error, operation }),
    },
  });
  const cause = new Error('mensaje privado');
  reportError('Rates.Refresh', cause);
  reportError('Rates.Refresh', cause);
  assert.equal(reports.length, 1);
  assert.equal(reports[0].error.message, 'Rates.Refresh');
  assert.doesNotMatch(reports[0].error.stack, /privado/);
  assert.equal(reports[0].error.stack.split('\n')[1], cause.stack.split('\n')[1]);
  assert.equal(cause.message, 'mensaje privado');
});

test('Expo Go no intenta cargar el módulo nativo', () => {
  const { reportError } = load('monitoring.android', { expo: { isRunningInExpoGo: () => true } });
  assert.doesNotThrow(() => reportError('App.ErrorBoundary', new Error()));
});
