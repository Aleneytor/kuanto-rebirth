export const DOCUMENT_TYPES = ['V', 'E', 'J', 'G', 'P'];

// Los registros antiguos pueden tener la letra en el propio número o no tenerla.
export function paymentDocument(method) {
  const raw = String(method.holderId ?? '').toUpperCase().replace(/[.\s-]/g, '');
  const prefix = raw.match(/^[A-Z]/)?.[0] || method.idPrefix || '';
  return { idPrefix: prefix, holderId: raw.replace(/^[A-Z]/, '') };
}

export function pagoMovilError(method) {
  const { idPrefix, holderId } = paymentDocument(method);
  if (!/^\d{4}$/.test(method.bankCode)) return 'Selecciona el banco de destino.';
  if (!DOCUMENT_TYPES.includes(idPrefix)) return 'Selecciona el tipo de documento.';
  if (!/^\d+$/.test(holderId)) return 'Revisa el número de documento.';
  if (['J', 'G'].includes(idPrefix) && holderId.length !== 9) return 'Incluye los 9 dígitos del RIF.';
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
