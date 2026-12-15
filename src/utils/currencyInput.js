/** Editable ASCII value: decimal point, no grouping. Display uses es-VE separators. */
export function normalizeCurrencyInput(text, maxDecimals = 3, preferDecimalPoint = false) {
  const source = String(text ?? '').trim().replace(/\s/g, '');
  if (!source) return '';
  const lastComma = source.lastIndexOf(',');
  const lastDot = source.lastIndexOf('.');
  const decimalAt = lastComma >= 0 ? lastComma :
    preferDecimalPoint && lastDot >= 0 ? lastDot :
    lastDot >= 0 && !/^\d{1,3}(\.\d{3})+$/.test(source) ? lastDot : -1;
  const digits = source.slice(0, decimalAt < 0 ? undefined : decimalAt).replace(/\D/g, '');
  const integer = digits.replace(/^0+(?=\d)/, '') || (decimalAt >= 0 ? '0' : '');
  if (decimalAt < 0) return integer;
  return `${integer}.${source.slice(decimalAt + 1).replace(/\D/g, '').slice(0, maxDecimals)}`;
}

export function formatEditableCurrency(raw, locale = 'es-VE') {
  if (!raw) return '';
  const [integer, decimals] = raw.split('.');
  const { group, decimal } = localeSeparators(locale);
  const grouped = (integer || '0').replace(/\B(?=(\d{3})+(?!\d))/g, group);
  return decimals === undefined ? grouped : `${grouped}${decimal}${decimals}`;
}

const separatorCache = new Map();

/** Resolves locale grouping/decimal separators safely when Intl.NumberFormat#formatToParts is missing (e.g. Hermes). */
export function localeSeparators(locale = 'es-VE') {
  if (!separatorCache.has(locale)) {
    let group = '.';
    let decimal = ',';
    try {
      const formatter = new Intl.NumberFormat(locale);
      if (typeof formatter.formatToParts === 'function') {
        group = formatter.formatToParts(10000).find((part) => part.type === 'group')?.value || group;
        decimal = formatter.formatToParts(1.1).find((part) => part.type === 'decimal')?.value || decimal;
      } else if (typeof formatter.format === 'function') {
        const grouped = formatter.format(10000).replace(/\d/g, '');
        const fraction = formatter.format(1.1).replace(/\d/g, '');
        if (grouped) group = grouped[0];
        if (fraction) decimal = fraction[0];
      }
    } catch {
      // Fall back to default es-VE separators if Intl is unavailable or throws.
    }
    separatorCache.set(locale, { group, decimal });
  }
  return separatorCache.get(locale);
}

function decimalParts(value) {
  const plain = String(value ?? 0);
  if (!/^\d+(?:\.\d+)?$/.test(plain)) return { units: 0n, scale: 1n };
  const fraction = plain.split('.')[1] || '';
  return { units: BigInt(plain.replace('.', '')), scale: 10n ** BigInt(fraction.length) };
}

function roundedDivision(numerator, denominator) {
  return (numerator + denominator / 2n) / denominator;
}

/** BigInt decimal arithmetic; conversion alone rounds to three places. */
export function convertCurrency(raw, rate, direction, decimals = 3) {
  if (!raw || !Number.isFinite(rate) || rate <= 0) return '';
  const amount = decimalParts(raw.endsWith('.') ? raw.slice(0, -1) : raw);
  const exchange = decimalParts(rate);
  if (!exchange.units) return '';
  if (!amount.units) return '0';
  const scale = 10n ** BigInt(decimals);
  const result = direction === 'toBs'
    ? roundedDivision(amount.units * exchange.units * scale, amount.scale * exchange.scale)
    : roundedDivision(amount.units * exchange.scale * scale, amount.scale * exchange.units);
  const whole = result / scale;
  const fractional = String(result % scale).padStart(decimals, '0').replace(/0+$/, '');
  return fractional ? `${whole}.${fractional}` : String(whole);
}

export function appendCurrencyKey(raw, key, maxDecimals = 3) {
  if (key === 'clear') return '';
  if (key === 'delete') return raw.slice(0, -1);
  if (key === 'decimal') return raw.includes('.') ? raw : `${raw || '0'}.`;
  if (!/^\d$/.test(key)) return raw;
  if (raw.includes('.') && raw.split('.')[1].length >= maxDecimals) return raw;
  if (raw === '0') return key === '0' ? raw : key;
  return `${raw}${key}`;
}
