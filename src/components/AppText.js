import { forwardRef } from 'react';
import { StyleSheet, Text as RNText, TextInput as RNTextInput } from 'react-native';
import { fontFamilyForWeight } from '../theme/fonts';

/**
 * Las fuentes personalizadas no responden a fontWeight en nativo (cada peso
 * es una familia distinta). Estos wrappers leen fontWeight del estilo y
 * asignan la variante de Gilroy correspondiente.
 * Usar SIEMPRE estos componentes en lugar de Text/TextInput de react-native.
 */
export function withAppFont(style) {
  const flat = StyleSheet.flatten(style) || {};
  if (flat.fontFamily) return style;
  const { fontWeight, ...rest } = flat;
  return { ...rest, fontFamily: fontFamilyForWeight(fontWeight ?? '400') };
}

export const Text = forwardRef(function Text({ style, ...props }, ref) {
  return <RNText ref={ref} {...props} style={withAppFont(style)} />;
});

export const TextInput = forwardRef(function TextInput({ style, ...props }, ref) {
  return <RNTextInput ref={ref} {...props} style={withAppFont(style)} />;
});
