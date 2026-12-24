/**
 * Paletas de Kuanto (modo oscuro y claro).
 *
 * Ambas paletas tienen EXACTAMENTE las mismas claves. Los componentes nunca
 * deben escribir colores a mano: siempre `colors.<token>`.
 *
 * `tint(a)` es el "velo" neutro del tema: blanco con opacidad `a` en modo
 * oscuro, negro con opacidad `a` en modo claro. Se usa para bordes, fondos
 * sutiles, divisores, etc.
 */
/**
 * Acentos de cada tasa para el botón principal (CTA). El degradado va del
 * tono claro (izquierda) al color base (derecha), subiendo hacia la derecha
 * como en Figma. Los rgb sin alfa alimentan las sombras de cada tema:
 *   contact = sombra de contacto, glow = halo, deep/deeper = sombras internas.
 */
const ACCENTS = {
  usd: { base: '#00CD5C', light: '#00FF72', contact: '0, 130, 55', glow: '0, 190, 85', deep: '0, 90, 40', deeper: '0, 60, 25' },
  eur: { base: '#2E95F0', light: '#6CBBFF', contact: '20, 90, 160', glow: '46, 149, 240', deep: '15, 70, 130', deeper: '10, 45, 90' },
  parallel: { base: '#FFC200', light: '#FFDD5C', contact: '170, 120, 0', glow: '255, 180, 0', deep: '150, 100, 0', deeper: '110, 70, 0' },
};
const accentOf = (key) => ACCENTS[key] ?? ACCENTS.usd;
const gradientOf = (a) => `linear-gradient(80deg, ${a.light} 0%, ${a.base} 100%)`;

const BRAND = {
  bcvGreen: ACCENTS.usd.base,
  euroBlue: ACCENTS.eur.base,
  parallelOrange: ACCENTS.parallel.base,
  // Texto/íconos encima de un fondo de color de marca (botones verdes).
  onAccent: '#121214',
  onAccentMuted: 'rgba(18,18,20,0.7)',
  onPrimaryButton: '#013a21',
  danger: '#ff4444',
  dangerSoft: 'rgba(255,0,0,0.15)',
};

export const DARK_COLORS = {
  ...BRAND,
  scheme: 'dark',
  background: '#1c1c1e',
  card: '#2c2c2e',
  textPrimary: '#FFFFFF',
  textSecondary: '#a1a1aa',
  tint: (a) => `rgba(255,255,255,${a})`,
  glassBorder: 'rgba(255, 255, 255, 0.1)',
  divider: 'rgba(255, 255, 255, 0.05)',
  // Superficie hundida (calculadora, sub-tarjetas de brecha, selectores).
  inset: 'rgba(0,0,0,0.2)',
  insetStrong: 'rgba(0,0,0,0.3)',
  selectedFill: 'rgba(0,0,0,0.45)',
  backdrop: 'rgba(0,0,0,0.6)',
  backdropStrong: 'rgba(0,0,0,0.85)',
  menu: 'rgba(30,30,32,0.97)',
  toast: 'rgba(44, 44, 46, 0.95)',
  adBackground: '#000000',
  positive: '#00E378',
  negative: '#FF3B30',
  switchTrackOff: '#3e3e3e',
  switchThumbOff: '#f4f3f4',
  // Badges (variación, brecha): fondo teñido con el color de la tasa.
  badge: (c) => ({ backgroundColor: `${c}1A`, borderColor: `${c}40`, borderWidth: 1 }),
  badgeText: (c) => c,
  // ── Sombras de botones (boxShadow nativo; la interna va sobre el degradado) ──
  // CTA en oscuro: mismo degradado, texto oscuro (el blanco sobre los tonos
  // claros apenas se lee). Sobre gris oscuro el relieve lo marca una sombra
  // negra difusa + un halo muy suave del color; por dentro, un brillo blanco
  // corto arriba y un borde oscuro del color abajo para darle volumen.
  cta: (key) => {
    const a = accentOf(key);
    return {
      gradient: gradientOf(a),
      fill: a.base,
      text: '#1C1C1E',
      shadow: `0px 3px 8px 0px rgba(0, 0, 0, 0.35), 0px 0px 14px -2px rgba(${a.glow}, 0.21), inset 0px 3px 3px 0px rgba(255, 255, 255, 0.3), inset 0px -2px 3px 0px rgba(${a.deep}, 0.25)`,
      shadowPressed: `inset 0px 4px 5px 0px rgba(${a.deeper}, 0.4)`,
      liteShadowColor: '#000000', // modo ligero (theme/performance.js)
    };
  },
  secondaryShadowPressed: 'inset 0px 3px 5px 0px rgba(0, 0, 0, 0.45)',
  // Íconos sueltos (copiar/pegar) y su separador: gris casi blanco.
  iconMuted: '#D1D1D6',
  // Línea entre tarjetas: tenue al centro y se desvanece hacia los lados
  // (varias paradas para que la caída se sienta como un desenfoque).
  fadeLine:
    'linear-gradient(90deg, rgba(255,255,255,0) 0%, rgba(255,255,255,0.03) 15%, rgba(255,255,255,0.08) 35%, rgba(255,255,255,0.1) 50%, rgba(255,255,255,0.08) 65%, rgba(255,255,255,0.03) 85%, rgba(255,255,255,0) 100%)',
  statusBarStyle: 'light',
};

export const LIGHT_COLORS = {
  ...BRAND,
  scheme: 'light',
  background: '#F2F2F7',
  card: '#FFFFFF',
  textPrimary: '#1C1C1E',
  // Grises más oscuros que antes para que tengan contraste sobre el fondo claro.
  textSecondary: '#48484A',
  // El velo negro necesita más opacidad que el blanco del modo oscuro para
  // verse igual de marcado, así que se amplifica (con tope en 1).
  tint: (a) => `rgba(0,0,0,${Math.min(1, +(a * 1.6).toFixed(3))})`,
  glassBorder: 'rgba(0, 0, 0, 0.13)',
  divider: 'rgba(0, 0, 0, 0.1)',
  inset: 'rgba(0,0,0,0.05)',
  insetStrong: 'rgba(0,0,0,0.08)',
  selectedFill: 'rgba(0,0,0,0.14)',
  backdrop: 'rgba(0,0,0,0.4)',
  backdropStrong: 'rgba(0,0,0,0.6)',
  menu: 'rgba(255,255,255,0.98)',
  toast: 'rgba(255, 255, 255, 0.97)',
  adBackground: '#FFFFFF',
  // Verde/rojo un poco más oscuros para que se lean sobre blanco.
  positive: '#00A65A',
  negative: '#E5312A',
  switchTrackOff: '#D1D1D6',
  switchThumbOff: '#FFFFFF',
  // Badges blancos con una sombra muy suave detrás para separarlos del fondo.
  badge: () => ({
    backgroundColor: '#FFFFFF',
    borderColor: 'transparent',
    borderWidth: 1,
    boxShadow: '0px 4px 14px rgba(0, 0, 0, 0.08), 0px 1px 3px rgba(0, 0, 0, 0.06)',
  }),
  // El monto va oscuro; solo el ícono lleva el color de la tasa.
  badgeText: () => '#1C1C1E',
  // ── Sombras de botones ──
  // Sobre blanco, una sombra verde corta y dura se ve como un borde sucio.
  // En su lugar: un contacto suave + un halo verde amplio con spread
  // negativo (queda debajo del botón, no alrededor), y el brillo interno un
  // poco más marcado porque sobre #00FF72 el 35 % casi no se nota.
  cta: (key) => {
    const a = accentOf(key);
    return {
      gradient: gradientOf(a),
      fill: a.base,
      text: '#1C1C1E', // el blanco no contrasta con el verde ni el amarillo
      shadow: `0px 1px 2px 0px rgba(${a.contact}, 0.15), 0px 6px 14px -4px rgba(${a.glow}, 0.32), inset 0px 4px 4px 0px rgba(255, 255, 255, 0.45)`,
      shadowPressed: `inset 0px 4px 5px 0px rgba(${a.deep}, 0.3)`,
      liteShadowColor: `rgb(${a.glow})`, // modo ligero (theme/performance.js)
    };
  },
  secondaryShadowPressed: 'inset 0px 3px 4px 0px rgba(0, 0, 0, 0.12)',
  // Íconos sueltos (copiar/pegar) y su separador: gris medio.
  iconMuted: '#8E8E93',
  fadeLine:
    'linear-gradient(90deg, rgba(0,0,0,0) 0%, rgba(0,0,0,0.03) 15%, rgba(0,0,0,0.08) 35%, rgba(0,0,0,0.1) 50%, rgba(0,0,0,0.08) 65%, rgba(0,0,0,0.03) 85%, rgba(0,0,0,0) 100%)',
  statusBarStyle: 'dark',
};
