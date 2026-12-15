import { useMemo, useRef, useState } from 'react';
import { appendCurrencyKey, convertCurrency, formatEditableCurrency, normalizeCurrencyInput } from '../utils/currencyInput';

export default function useCurrencyInput(rate, initialForeign = '1.00') {
  const [source, setSource] = useState({ activeCurrency: 'foreign', rawValue: initialForeign });
  const [activeCurrency, setActiveCurrency] = useState('foreign');
  const activeRef = useRef('foreign');
  const convertedValue = useMemo(() => convertCurrency(source.rawValue, rate, source.activeCurrency === 'foreign' ? 'toBs' : 'toForeign'), [source, rate]);
  const foreignRaw = source.activeCurrency === 'foreign' ? source.rawValue : convertedValue;
  const bsRaw = source.activeCurrency === 'bs' ? source.rawValue : convertedValue;
  const setRawValue = (currency, value, preferDecimalPoint = false) => {
    activeRef.current = currency;
    setActiveCurrency(currency);
    setSource({ activeCurrency: currency, rawValue: normalizeCurrencyInput(value, 3, preferDecimalPoint) });
  };
  const pressKey = (key) => setSource((current) => ({
    activeCurrency: activeRef.current,
    rawValue: appendCurrencyKey(current.activeCurrency === activeRef.current ? current.rawValue :
      activeRef.current === 'foreign' ? foreignRaw : bsRaw, key),
  }));
  const selectCurrency = (currency) => {
    activeRef.current = currency;
    if (currency !== source.activeCurrency) {
      setSource({ activeCurrency: currency, rawValue: currency === 'foreign' ? foreignRaw : bsRaw });
    }
    setActiveCurrency(currency);
  };
  const reset = () => {
    activeRef.current = 'foreign';
    setSource({ activeCurrency: 'foreign', rawValue: initialForeign });
    setActiveCurrency('foreign');
  };
  return {
    rawValue: source.rawValue,
    numericValue: Number(source.rawValue) || 0,
    formattedValue: formatEditableCurrency(source.rawValue),
    activeCurrency,
    convertedValue,
    foreignRaw,
    bsRaw,
    foreignAmount: formatEditableCurrency(foreignRaw),
    bsAmount: formatEditableCurrency(bsRaw),
    setRawValue,
    selectCurrency,
    pressKey,
    reset,
  };
}
