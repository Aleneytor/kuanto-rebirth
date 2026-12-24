import assert from 'node:assert/strict';
import test from 'node:test';
import {
  appendCurrencyKey, convertCurrency, formatEditableCurrency, normalizeCurrencyInput,
} from '../src/utils/currencyInput.js';

test('borrar desplaza los céntimos y nunca deja el campo vacío', () => {
  let raw = '1.00';
  for (const expected of ['0,10', '0,01', '0,00', '0,00']) {
    raw = appendCurrencyKey(raw, 'delete');
    assert.equal(formatEditableCurrency(raw), expected);
  }
});

test('el teclado coloca la coma y los puntos de miles automáticamente', () => {
  let raw = appendCurrencyKey('1.00', 'clear');
  assert.equal(raw, '0.00');
  for (const digit of '123456') raw = appendCurrencyKey(raw, digit);
  assert.equal(formatEditableCurrency(raw), '1.234,56');
  assert.equal(normalizeCurrencyInput('1.234,56'), raw);
  assert.equal(appendCurrencyKey(raw, '0'), '12345.60');
});

test('la conversión usa la tasa completa en ambos sentidos y muestra dos decimales', () => {
  assert.equal(convertCurrency('1.00', 939.558, 'toBs'), '939.56');
  assert.equal(convertCurrency('10.00', 939.558, 'toBs'), '9395.58');
  assert.equal(convertCurrency('9395.58', 939.558, 'toForeign'), '10.00');
  assert.equal(convertCurrency('0.00', 939.558, 'toForeign'), '0.00');
});

test('desde 0,00 los dígitos entran por los céntimos', () => {
  let raw = appendCurrencyKey('0.00', '2');
  assert.equal(raw, '0.02');
  for (const digit of '000') raw = appendCurrencyKey(raw, digit);
  assert.equal(formatEditableCurrency(raw), '20,00');
});
