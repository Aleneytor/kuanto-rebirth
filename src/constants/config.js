// ── Supabase (misma base de datos que usaba la web) ─────────────────────
// Es la clave PUBLICABLE (solo lectura vía RLS); ya es pública en la web.
export const SUPABASE_URL = 'https://ghyznbisjcdmtuaelhmg.supabase.co';
export const SUPABASE_KEY = 'sb_publishable_cEBA0AOt9yrhP0-5Sp5bHw_AzkMQlFj';

// ── AdMob ────────────────────────────────────────────────────────────────
// Banner de producción tomado de la app Android original (activity_main.xml).
export const ADMOB_BANNER_ANDROID = 'ca-app-pub-7187537412845196/3490287825';
// TODO: la app original no tenía versión iOS. Crear la app iOS en AdMob y
// poner aquí su ID de bloque (y el iosAppId en app.json). Mientras tanto
// iOS usa los IDs de prueba de Google.
export const ADMOB_BANNER_IOS = null;
// Nativo avanzado debajo de las tasas (bloque creado el 23 dic 2026).
export const ADMOB_NATIVE_ANDROID = 'ca-app-pub-7187537412845196/9347600185';
// TODO: bloque nativo de la app iOS. Con null, en iOS no se pide ni ocupa espacio.
export const ADMOB_NATIVE_IOS = null;

// ── Tiendas / compartir ──────────────────────────────────────────────────
export const ANDROID_PACKAGE = 'com.aleneytor.app';
export const PLAY_STORE_URL = `https://play.google.com/store/apps/details?id=${ANDROID_PACKAGE}`;
export const PLAY_STORE_MARKET_URL = `market://details?id=${ANDROID_PACKAGE}`;
// TODO: poner el enlace de App Store cuando exista.
export const APP_STORE_URL = null;

export const CONTACT_EMAIL = 'aora.estudio.o@gmail.com';
export const BCV_URL = 'https://www.bcv.org.ve/';
