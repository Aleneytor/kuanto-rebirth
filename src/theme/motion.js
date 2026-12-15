/**
 * Movimiento de la interfaz.
 *
 * - EXPAND_LAYOUT: cómo se reacomodan los elementos al abrir/cerrar la
 *   calculadora (resorte suave, sin rebote brusco).
 * - EASE_OUT: curva para entradas de contenido (rápido al inicio, frena suave).
 */
import { Easing, LayoutAnimation } from 'react-native';
import { FadeOut, LinearTransition, ReduceMotion, Easing as ReEasing } from 'react-native-reanimated';

/**
 * Abrir/cerrar la calculadora (Reanimated):
 * - CARD_LAYOUT: las tarjetas y el pie de abajo se deslizan hacia su nueva
 *   posición con un resorte suave, sin rebote brusco.
 * - CALC_EXIT: al cerrar, la calculadora se desvanece rápido mientras lo de
 *   abajo sube a ocupar su lugar.
 */
export const CARD_LAYOUT = LinearTransition.springify()
  .damping(24)
  .stiffness(170)
  .mass(1)
  .reduceMotion(ReduceMotion.System);
export const CALC_EXIT = FadeOut.duration(180).reduceMotion(ReduceMotion.System);

export const EXPAND_LAYOUT = {
  duration: 650,
  create: { type: LayoutAnimation.Types.easeInEaseOut, property: LayoutAnimation.Properties.opacity, duration: 380 },
  update: { type: LayoutAnimation.Types.spring, springDamping: 0.9 },
  delete: { type: LayoutAnimation.Types.easeInEaseOut, property: LayoutAnimation.Properties.opacity, duration: 240 },
};

export const animateLayout = (config = EXPAND_LAYOUT) => LayoutAnimation.configureNext(config);

export const EASE_OUT = Easing.bezier(0.16, 1, 0.3, 1);

/**
 * Rodillos tipo tragaperras (RollingText), mismos valores que el saldo de
 * Juntos. Las curvas son de Reanimated porque corren en el hilo de UI.
 */
export const ROLLING = {
  spinDuration: 1050,
  spinStagger: 110,
  minSpins: 1,
  maxSpins: 5,
  /** Fracción de dígito que el rodillo se pasa antes de volver. */
  overshoot: 0.14,
  settleSpring: { damping: 13, mass: 0.6, stiffness: 240 },
  updateDuration: 560,
  updateStagger: 35,
  /** Arranca suave, coge velocidad pronto y frena largo, como un rodillo. */
  spinEasing: ReEasing.bezier(0.33, 0, 0.12, 1),
  updateEasing: ReEasing.out(ReEasing.cubic),
};
