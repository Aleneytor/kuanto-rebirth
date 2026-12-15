/**
 * Tipografía Gilroy (misma que la app Juntos).
 *
 * Los .ttf van incrustados en el binario nativo con el plugin `expo-font`
 * (app.json). En Expo Go se cargan en runtime con `useFonts(FONT_ASSETS)`.
 * El nombre PostScript de cada archivo coincide con su clave, así que el
 * mismo `fontFamily` funciona en Android e iOS.
 *
 * Gilroy no trae SemiBold ni Heavy en .ttf (Heavy solo existe en .woff, que
 * no sirve en nativo): 600–900 usan Bold.
 */
export const FONTS = {
  light: 'Gilroy-Light',
  regular: 'Gilroy-Regular',
  medium: 'Gilroy-Medium',
  semiBold: 'Gilroy-Bold',
  bold: 'Gilroy-Bold',
};

export const FONT_ASSETS = {
  'Gilroy-Light': require('../../assets/fonts/Gilroy-Light.ttf'),
  'Gilroy-Regular': require('../../assets/fonts/Gilroy-Regular.ttf'),
  'Gilroy-Medium': require('../../assets/fonts/Gilroy-Medium.ttf'),
  'Gilroy-Bold': require('../../assets/fonts/Gilroy-Bold.ttf'),
};

/** fontWeight → variante de Gilroy. */
export function fontFamilyForWeight(weight) {
  switch (String(weight)) {
    case '100':
    case '200':
    case '300':
    case 'light':
      return FONTS.light;
    case '500':
    case 'medium':
      return FONTS.medium;
    case '600':
    case '700':
    case '800':
    case '900':
    case 'semibold':
    case 'bold':
      return FONTS.bold;
    default:
      return FONTS.regular;
  }
}
