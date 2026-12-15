/**
 * Textos que se comparten (WhatsApp, Telegram, etc.).
 * Copiados del componente RateCard y del modal de datos de pago de la web.
 */
import { formatCurrency } from './formatCurrency';
import { ACCOUNT_TYPES, VENEZUELAN_BANKS } from '../constants/banks';

function todayDDMMYYYY() {
  const n = new Date();
  return `${String(n.getDate()).padStart(2, '0')}/${String(n.getMonth() + 1).padStart(2, '0')}/${n.getFullYear()}`;
}

/**
 * Texto al compartir desde una tarjeta.
 *
 * @param {object} p
 * @param {'usd'|'eur'|'parallel'} p.id
 * @param {string} p.title             Título de la tarjeta
 * @param {number} p.rate              Tasa usada (hoy o próxima)
 * @param {number} [p.change]          % de cambio
 * @param {number} [p.nextRate]        Próxima tasa (si existe)
 * @param {boolean} p.isExpanded       Si la calculadora está abierta
 * @param {string} p.foreignAmount     Monto en divisa ("1,00")
 * @param {string} p.bsAmount          Monto en Bs ("919,82")
 * @param {boolean} p.usingNextRate    Si se está usando la tasa próxima
 * @param {string} [p.nextDayLabel]    "Mañana" / "Lunes"
 * @param {string} [p.nextRawDate]     'YYYY-MM-DD' de la próxima tasa
 * @param {object|null} [p.paymentMethod] Datos de pago a adjuntar
 */
export function buildRateShareText(p) {
  const date = todayDDMMYYYY();
  const hasAmounts =
    p.isExpanded && p.foreignAmount && p.foreignAmount !== '0,00' && p.bsAmount && p.bsAmount !== '0,00';

  if (hasAmounts) {
    let code = p.id.toUpperCase();
    if (p.id === 'parallel' || p.title.toUpperCase().includes('USDT')) code = 'USDT';
    else if (p.id === 'usd') code = 'USD';
    else if (p.id === 'eur') code = 'EUR';

    const flag = p.id === 'eur' ? '🇪🇺' : code === 'USDT' ? '🪙' : '🇺🇸';
    // La web mostraba aquí `${día} (${nextDate.substring(0,5)})`, lo que
    // producía textos como "Mañana (Lunes)". Se usa dd/mm para que sea claro.
    let dateLine = `Hoy ${date}`;
    if (p.usingNextRate && p.nextRawDate) {
      dateLine = `${p.nextDayLabel} (${p.nextRawDate.substring(8, 10)}/${p.nextRawDate.substring(5, 7)})`;
    }

    let text =
      `💱 *Kuanto*\n\n${flag} *${p.foreignAmount} ${code}*  ➡️  🇻🇪 *${p.bsAmount} Bs*\n\n` +
      `📊 Tasa: *${formatCurrency(p.rate)} Bs*\n📅 ${dateLine}`;

    if (p.paymentMethod) {
      const m = p.paymentMethod;
      const bank = (m.bankName || 'Banco') + (m.bankCode ? ` (${m.bankCode})` : '');
      const holderId = m.holderId || '';
      const number = m.type === 'pago_movil' ? m.phoneNumber || '' : m.accountNumber || '';
      text += '\n\n*DATOS DE PAGO*';
      text += '\n*--------------------*';
      if (bank) text += `\n${bank}`;
      if (holderId) text += `\n${holderId}`;
      if (number) text += `\n${number}`;
    }
    text += '\n\n_Enviado desde kuanto.online_ 📲';
    return text;
  }

  let label = p.title;
  if (p.id === 'usd') label = 'BCV USD';
  else if (p.id === 'eur') label = 'BCV EUR';
  else if (p.id === 'parallel') label = 'Promedio USDT';

  const changeText =
    p.change && p.change !== 0 ? ` (${p.change > 0 ? '+' : ''}${p.change.toFixed(2)}%)` : '';

  return (
    `💱 *Kuanto*\n\n📊 *${label}*\n💰 *${formatCurrency(p.rate)} Bs*` +
    changeText +
    '\n\n' +
    (p.nextRate ? `🔮 Mañana: *${formatCurrency(p.nextRate)} Bs*\n` : '') +
    `📅 ${date}\n\n_Enviado desde kuanto.online_ 📲`
  );
}

/** Texto al compartir un método de pago desde "Tus Datos de Pago". */
export function buildPaymentShareText(m) {
  const bankName = VENEZUELAN_BANKS.find((b) => b.code === m.bankCode)?.name || m.bankName;
  const bank = m.bankCode ? `${bankName} (${m.bankCode})` : bankName;
  const typeLabel = ACCOUNT_TYPES.find((t) => t.value === m.type)?.label;
  let text = '';
  if (m.type === 'pago_movil') {
    text += `Pago Movil ${m.holderName}\n\n`;
    text += ` ${bank}\n`;
    text += ` ${m.holderId}\n`;
    text += ` ${m.phoneNumber}\n`;
  } else {
    text += `Numero de Cuenta ${m.holderName}\n\n`;
    text += ` ${bank}\n`;
    text += ` ${m.holderName}\n`;
    text += ` ${m.holderId}\n`;
    text += ` ${typeLabel}\n`;
    text += ` ${m.accountNumber}\n`;
  }
  text += '\nEnviado desde kuanto.online';
  return text;
}
