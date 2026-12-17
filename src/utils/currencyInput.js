/** Editable ASCII value: decimal point, no grouping. Display uses es-VE separators. */
export function normalizeCurrencyInput(text) {
  const source = String(text ?? '').trim().replace(/\s/g, '');
  const lastComma = source.lastIndexOf(',');
  const lastDot = source.lastIndexOf('.');
  const decimalAt = lastComma >= 0 ? lastComma :
    lastDot >= 0 && !/^\d{1,3}(\.\d{3})+$/.test(source) ? lastDot : -1;
  const digits = source.slice(0, decimalAt < 0 ? undefined : decimalAt).replace(/\D/g, '');
  const integer = digits.replace(/^0+(?=\d)/, '') || '0';
  const fraction = decimalAt < 0 ? '' : source.slice(decimalAt + 1).replace(/\D/g, '');
  return `${integer}.${fraction.slice(0, 2).padEnd(2, '0')}`;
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

// La tasa conserva toda su precisión. Solo redondeamos el resultado a céntimos.
export function convertCurrency(raw, rate, direction) {
  if (!raw || !Number.isFinite(rate) || rate <= 0) return '';
  const amount = decimalParts(raw.endsWith('.') ? raw.slice(0, -1) : raw);
  const exchange = decimalParts(rate);
  if (!exchange.units) return '';
  const scale = 100n;
  const result = direction === 'toBs'
    ? roundedDivision(amount.units * exchange.units * scale, amount.scale * exchange.scale)
    : roundedDivision(amount.units * exchange.scale * scale, amount.scale * exchange.units);
  return fromCents(String(result));
}

function fromCents(cents) {
  const digits = cents.replace(/^0+/, '').padStart(3, '0');
  return `${digits.slice(0, -2)}.${digits.slice(-2)}`;
}

export function appendCurrencyKey(raw, key) {
  if (key === 'clear') return '0.00';
  const cents = normalizeCurrencyInput(raw).replace('.', '');
  if (key === 'delete') return fromCents(cents.slice(0, -1));
  if (/^\d$/.test(key)) return fromCents(cents + key);
  return raw;
}
