import { useState } from 'react';
import { Pressable, StyleSheet } from 'react-native';
import AnimatedCurrencyAmount from './AnimatedCurrencyAmount';
import { FONTS } from '../../theme/fonts';

export default function CurrencyAmountInput({ value, currency, active, color, inactiveColor, showCursor = false, cursorColor, onPress, style }) {
  const [width, setWidth] = useState(0);
  const units = Array.from(value || '0').reduce((sum, char) => sum + (/[.,]/.test(char) ? 0.3 : 0.62), 0);
  const size = width ? Math.max(15, Math.min(26, (width - 10) / units)) : 26;
  return (
    <Pressable
      style={[styles.container, style]}
      onLayout={(event) => setWidth(event.nativeEvent.layout.width)}
      onPress={onPress}
      hitSlop={6}
      accessibilityRole="button"
      accessibilityLabel={`Monto en ${currency}: ${value || 'vacío'}`}
    >
      <AnimatedCurrencyAmount
        value={value}
        currency={currency}
        color={active ? color : inactiveColor}
        fontFamily={FONTS.medium}
        align="left"
        showCursor={showCursor}
        cursorColor={cursorColor ?? inactiveColor}
        accessible={false}
        size={size}
        style={styles.amount}
      />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, minHeight: 38, justifyContent: 'center' },
  amount: { width: '100%' },
});
