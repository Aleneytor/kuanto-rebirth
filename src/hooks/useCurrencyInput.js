import { useCallback, useMemo, useState } from 'react';
import { appendCurrencyKey, convertCurrency, formatEditableCurrency, normalizeCurrencyInput } from '../utils/currencyInput';

function amountFor(source, currency, rate) {
  if (source.currency === currency) return source.rawValue;
  return convertCurrency(source.rawValue, rate, currency === 'bs' ? 'toBs' : 'toForeign');
}

export default function useCurrencyInput(rate, initialForeign = '1.00') {
  const [source, setSource] = useState({ currency: 'foreign', rawValue: initialForeign });
  // Cambiar el foco no debe reconvertir un valor que ya se redondeó.
  const [activeCurrency, selectCurrency] = useState('foreign');
  const foreignAmount = useMemo(() => formatEditableCurrency(amountFor(source, 'foreign', rate)), [source, rate]);
  const bsAmount = useMemo(() => formatEditableCurrency(amountFor(source, 'bs', rate)), [source, rate]);
  const setRawValue = (currency, value) => {
    selectCurrency(currency);
    setSource({ currency, rawValue: normalizeCurrencyInput(value) });
  };
  const pressKey = useCallback((key) => setSource((current) => ({
    currency: activeCurrency,
    rawValue: appendCurrencyKey(amountFor(current, activeCurrency, rate), key),
  })), [activeCurrency, rate]);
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
