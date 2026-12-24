import { useCallback, useMemo, useState } from 'react';
import { appendCurrencyKey, convertCurrency, formatEditableCurrency, normalizeCurrencyInput } from '../utils/currencyInput';

const EMPTY = '0.00';

function amountFor(source, currency, rate) {
  if (source.currency === currency) return source.rawValue;
  return convertCurrency(source.rawValue, rate, currency === 'bs' ? 'toBs' : 'toForeign');
}

/**
 * `typing`: el teclado está abierto para esta calculadora. Al tocar un campo se
 * muestra 0,00 (`fresh`) y, si se cierra sin escribir, vuelve el monto anterior.
 */
export default function useCurrencyInput(rate, typing = false, initialForeign = '1.00') {
  const [source, setSource] = useState({ currency: 'foreign', rawValue: initialForeign, fresh: false });
  // Cambiar el foco no debe reconvertir un valor que ya se redondeó.
  const [activeCurrency, setActiveCurrency] = useState('foreign');
  const shown = useMemo(() => (typing && source.fresh ? { ...source, rawValue: EMPTY } : source), [source, typing]);
  const foreignAmount = useMemo(() => formatEditableCurrency(amountFor(shown, 'foreign', rate)), [shown, rate]);
  const bsAmount = useMemo(() => formatEditableCurrency(amountFor(shown, 'bs', rate)), [shown, rate]);
  // Al elegir un campo, el siguiente dígito empieza un monto nuevo.
  const selectCurrency = (currency) => {
    setActiveCurrency(currency);
    setSource((current) => ({ ...current, fresh: true }));
  };
  const setRawValue = (currency, value) => {
    setActiveCurrency(currency);
    setSource({ currency, rawValue: normalizeCurrencyInput(value), fresh: false });
  };
  const pressKey = useCallback((key) => setSource((current) => {
    // En 0,00 no hay nada que borrar: se conserva el monto anterior.
    if (current.fresh && key === 'delete') return current;
    const base = current.fresh ? EMPTY : amountFor(current, activeCurrency, rate);
    return { currency: activeCurrency, rawValue: appendCurrencyKey(base, key), fresh: false };
  }), [activeCurrency, rate]);
  return {
    activeCurrency,
    foreignAmount,
    bsAmount,
    setRawValue,
    selectCurrency,
    pressKey,
    reset: () => setRawValue('foreign', initialForeign),
  };
}
