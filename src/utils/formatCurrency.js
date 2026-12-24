/**
 * Formato venezolano: 1.234,56
 * (Copia exacta de utils/formatCurrency de la web.)
 */
export const formatCurrency = (value) => {
  if (value === 0 || value === '0') return '0,00';
  if (!value) return '';
  const num = parseFloat(value);
  if (isNaN(num)) return '';
  let [intPart, decPart] = num.toFixed(2).split('.');
  intPart = intPart.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return `${intPart},${decPart}`;
};

/** Porcentaje con coma decimal, como los montos: 0,05% */
export const formatPercent = (value) => `${formatCurrency(value)}%`;

/**
 * Igual que formatCurrency pero devuelve '' para 0 / NaN.
 * Es la función que usa la calculadora de cada tarjeta.
 */
export const formatAmount = (value, maxDecimals = 2) => {
  if (value === 0 || isNaN(value)) return '';
  const num = parseFloat(value);
  let [intPart, decPart] = num.toFixed(maxDecimals).split('.');
  if (maxDecimals === 3 && decPart.endsWith('0')) decPart = decPart.slice(0, -1);
  intPart = intPart.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return `${intPart},${decPart}`;
};
