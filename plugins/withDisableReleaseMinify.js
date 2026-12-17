/**
 * Desactiva R8 (minificación/ofuscación) en las builds release de Android.
 *
 * La plantilla de Expo SDK 58 trae `android.enableMinifyInReleaseBuilds=true`.
 * Con R8 activo la app se cerraba al abrir (16 dic 2026, Honor Android 15):
 *   NoSuchMethodException: androidx.work.impl.WorkDatabase_Impl.<init> []
 * R8 elimina constructores que WorkManager (AdMob, expo-background-task) usa
 * por reflexión, y otras librerías nativas pueden fallar igual solo en release.
 *
 * La 2.1.0 publicada (SDK 54) se compiló sin minificación; se mantiene esa
 * configuración probada. Si algún día se quiere R8, hay que probar a fondo un
 * APK release y agregar reglas en proguard-rules.pro.
 */
const { withGradleProperties } = require('expo/config-plugins');

const KEY = 'android.enableMinifyInReleaseBuilds';

module.exports = function withDisableReleaseMinify(config) {
  return withGradleProperties(config, (mod) => {
    mod.modResults = mod.modResults.filter((item) => !(item.type === 'property' && item.key === KEY));
    mod.modResults.push({ type: 'property', key: KEY, value: 'false' });
    return mod;
  });
};
