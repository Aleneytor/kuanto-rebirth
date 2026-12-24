import assert from 'node:assert/strict';
import test from 'node:test';
import { documentText, pagoMovilFields, pagoMovilText, savedDocument, transferError } from '../src/utils/pagoMovil.js';

const method = {
  type: 'pago_movil', bankCode: '0105', idPrefix: 'J',
  holderId: '123456789', phoneNumber: '04140000000',
};

test('Copiar todos produce cuatro líneas sin etiquetas ni separadores de miles', () => {
  const fields = pagoMovilFields(method, '6.576,91');
  assert.deepEqual(fields, { bank: '0105', document: 'J123456789', phone: '04140000000', amount: '6576.91' });
  assert.equal(pagoMovilText(fields), '0105\nJ123456789\n04140000000\n6576.91');
});

test('preserva ceros, el banco de destino y los dos decimales', () => {
  for (const bankCode of ['0102', '0172']) {
    const personal = { ...method, bankCode, idPrefix: 'V', holderId: '01234567' };
    assert.equal(pagoMovilText(pagoMovilFields(personal, '0,10')), bankCode + '\nV01234567\n04140000000\n0.10');
    assert.equal(pagoMovilFields(personal, '1.234.567,00').amount, '1234567.00');
  }
});

test('Tus Datos copia tres líneas y respeta documentos antiguos con prefijo', () => {
  const legacy = { ...method, idPrefix: undefined, holderId: 'E-12.345.678' };
  assert.equal(pagoMovilText(pagoMovilFields(legacy)), '0105\nE12345678\n04140000000');
});

test('rechaza datos incompletos, montos ambiguos y transferencias', () => {
  for (const change of [{ type: 'cuenta_ahorro' }, { idPrefix: '' }, { holderId: '12345678' },
    { phoneNumber: '0414' }, { bankCode: '105' }]) {
    assert.equal(pagoMovilFields({ ...method, ...change }, '10,00'), null);
  }
  for (const amount of ['', '0,00', '1,2', '100.00', '1.2,00', 'Bs. 20,00']) {
    assert.equal(pagoMovilFields(method, amount), null);
  }
});

test('las transferencias conservan la letra y exigen documento y cuenta completos', () => {
  const form = { type: 'cuenta_corriente', bankCode: '0105', idPrefix: 'J', holderId: '123456789', accountNumber: '01050000000000000000' };
  assert.equal(transferError(form), null);
  const saved = { ...form, holderId: form.idPrefix + form.holderId };
  assert.equal(documentText(saved), 'J-123456789');
  assert.deepEqual(savedDocument(saved), { idPrefix: 'J', holderId: '123456789' });
  for (const change of [{ idPrefix: '' }, { holderId: '12345678' }, { accountNumber: '0105' }, { bankCode: '' }]) {
    assert.ok(transferError({ ...form, ...change }));
  }
});

test('una transferencia antigua sin letra no muestra la V guardada por defecto', () => {
  const old = { type: 'cuenta_ahorro', idPrefix: 'V', holderId: '123456789' };
  assert.equal(documentText(old), '123456789');
  assert.equal(savedDocument(old).idPrefix, '');
});
