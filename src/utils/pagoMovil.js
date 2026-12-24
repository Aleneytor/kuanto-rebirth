export const DOCUMENT_TYPES = ['V', 'E', 'J', 'G', 'P'];

// Los registros antiguos pueden tener la letra en el propio número o no tenerla.
export function paymentDocument(method) {
  const raw = String(method.holderId ?? '').toUpperCase().replace(/[.\s-]/g, '');
  const prefix = raw.match(/^[A-Z]/)?.[0] || method.idPrefix || '';
  return { idPrefix: prefix, holderId: raw.replace(/^[A-Z]/, '') };
}

// Las transferencias llevan la letra dentro de holderId. Antes se perdía al guardar y
// quedaba una 'V' por defecto en idPrefix: no usarla, puede ser una empresa.
export function savedDocument(method) {
  return paymentDocument(method.type === 'pago_movil' ? method : { holderId: method.holderId });
}

export function documentText(method) {
  const { idPrefix, holderId } = savedDocument(method);
  return idPrefix ? `${idPrefix}-${holderId}` : holderId;
}

function documentError(method) {
  const { idPrefix, holderId } = paymentDocument(method);
  if (!DOCUMENT_TYPES.includes(idPrefix)) return 'Selecciona el tipo de documento.';
  if (!/^\d+$/.test(holderId)) return 'Revisa el número de documento.';
  if (['J', 'G'].includes(idPrefix) && holderId.length !== 9) return 'Incluye los 9 dígitos del RIF.';
  return null;
}

export function transferError(method) {
  if (!/^\d{4}$/.test(method.bankCode)) return 'Selecciona el banco.';
  const error = documentError(method);
  if (error) return error;
  if (!/^\d{20}$/.test(method.accountNumber)) return 'El número de cuenta debe tener 20 dígitos.';
  return null;
}

export function pagoMovilError(method) {
  if (!/^\d{4}$/.test(method.bankCode)) return 'Selecciona el banco de destino.';
  const error = documentError(method);
  if (error) return error;
  if (!/^04\d{9}$/.test(method.phoneNumber)) return 'El teléfono debe comenzar por 04 y tener 11 dígitos.';
  return null;
}

// Texto plano para «Pegar datos». Nunca incluir la tasa ni el monto en divisa.
export function pagoMovilFields(method, bsAmount) {
  if (method.type !== 'pago_movil' || pagoMovilError(method)) return null;
  const { idPrefix, holderId } = paymentDocument(method);
  const fields = {
    bank: method.bankCode,
    document: idPrefix + holderId,
    phone: method.phoneNumber,
  };
  if (bsAmount !== undefined) {
    if (!/^(?:\d+|\d{1,3}(?:\.\d{3})+),\d{2}$/.test(bsAmount) || !/[1-9]/.test(bsAmount)) return null;
    fields.amount = bsAmount.replace(/\./g, '').replace(',', '.');
  }
  return fields;
}

export function pagoMovilText({ bank, document, phone, amount }) {
  return [bank, document, phone, ...(amount ? [amount] : [])].join('\n');
}
