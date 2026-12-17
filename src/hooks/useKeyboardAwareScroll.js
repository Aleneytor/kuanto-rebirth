/**
 * Mantiene visible el campo que se está escribiendo cuando aparece el teclado.
 *
 * En Android 15 las apps se dibujan de borde a borde y la ventana ya no se
 * achica con el teclado (adjustResize deja de tener efecto); además las hojas
 * `size="large"` no tienen espacio para subir. Resultado: el teclado tapaba los
 * campos del formulario de pago.
 *
 * Uso:
 *   const kb = useKeyboardAwareScroll();
 *   <SheetScrollView ref={kb.scrollRef} contentContainerStyle={{ paddingBottom: 40 + kb.keyboardHeight }}>
 *     <View ref={kb.contentRef}>…campos con onFocus={kb.onInputFocus}…</View>
 *   </SheetScrollView>
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import { Keyboard, Platform, TextInput } from 'react-native';

// Espacio que queda sobre el campo enfocado: deja ver su etiqueta.
const TOP_MARGIN = 48;

export function useKeyboardHeight() {
  const [height, setHeight] = useState(0);
  useEffect(() => {
    const showEvent = Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow';
    const hideEvent = Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide';
    const show = Keyboard.addListener(showEvent, (e) => setHeight(e.endCoordinates?.height ?? 0));
    const hide = Keyboard.addListener(hideEvent, () => setHeight(0));
    return () => {
      show.remove();
      hide.remove();
    };
  }, []);
  return height;
}

export default function useKeyboardAwareScroll() {
  const keyboardHeight = useKeyboardHeight();
  const scrollRef = useRef(null);
  const contentRef = useRef(null);

  const scrollToFocusedInput = useCallback(() => {
    const input = TextInput.State.currentlyFocusedInput?.();
    const content = contentRef.current;
    if (!input || !content || !scrollRef.current) return;
    input.measureLayout(
      content,
      (_x, y) => scrollRef.current?.scrollTo({ y: Math.max(0, y - TOP_MARGIN), animated: true }),
      () => {}, // El campo no está dentro de este contenido: no hacer nada.
    );
  }, []);

  // Al abrirse el teclado (o cambiar de altura) el relleno inferior ya existe y
  // se puede desplazar hasta el campo.
  useEffect(() => {
    if (keyboardHeight <= 0) return undefined;
    const timer = setTimeout(scrollToFocusedInput, 50);
    return () => clearTimeout(timer);
  }, [keyboardHeight, scrollToFocusedInput]);

  // Pasar de un campo a otro con el teclado ya abierto.
  const onInputFocus = useCallback(() => {
    if (keyboardHeight > 0) setTimeout(scrollToFocusedInput, 50);
  }, [keyboardHeight, scrollToFocusedInput]);

  return { keyboardHeight, scrollRef, contentRef, onInputFocus };
}
