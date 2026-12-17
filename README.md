# Kuanto — app React Native (Expo)

Migración de la app Android original (WebView de `kuanto.online/app`) a una app
nativa para **Android e iOS** con Expo SDK 58 + Expo Router.

## Correr la app

```bash
cd kuanto-app
npm install        # solo la primera vez
npx expo start     # escanea el QR con Expo Go (Android) o la cámara (iOS)
```

> Expo Go debe estar actualizado (soporta SDK 58).

### Qué funciona en Expo Go y qué no

| Función | Expo Go | Development build / tienda |
|---|---|---|
| Tasas, calculadora, historial, gráfico, brecha | ✅ | ✅ |
| Compartir, copiar/pegar, datos de pago | ✅ | ✅ |
| Exportar a Excel | ✅ | ✅ |
| Notificaciones locales | ✅ | ✅ |
| Alertas en segundo plano (1 PM / 5 PM) | ⚠️ limitado | ✅ |
| **Anuncios AdMob** | ❌ (se ve un espacio reservado) | ✅ |
| Reseña in-app | ❌ | ✅ |

Para probar los anuncios hace falta una *development build*:

```bash
npx expo run:android     # requiere Android Studio / SDK (ya lo tienes)
npx expo run:ios         # requiere Xcode
# o en la nube:
npx eas-cli@latest build --profile development --platform android
```

En desarrollo (`__DEV__`) el banner usa los IDs de prueba de Google; en
producción usa el bloque real `ca-app-pub-7187537412845196/3490287825`.

## Estructura

```
src/
  app/                 Pantallas (Expo Router)
    _layout.js         Providers, splash, fuentes, banner AdMob, setup inicial
    index.js           Inicio: tarjetas, calculadora, gráfico, brecha, calendario
    welcome.js         Bienvenida (solo primera vez)
    settings.js        Ajustes (notificaciones, compartir, calificar, etc.)
    sources.js         Fuentes de datos (BCV, Binance, Bybit)
    legal.js           Aviso legal
  services/
    rateService.js     ⭐ Obtención y cálculo de tasas (Supabase `daily_rates`)
    exportService.js   Exportar historial a .xlsx
    backgroundTask.js  Alertas en segundo plano (port de RateUpdateWorker.kt)
    notificationService.js
    appActions.js      Compartir app, calificar, reseña en la 3ra apertura
  context/             RateContext (estado de tasas), PaymentContext, Toast
  components/          RateCard (calculadora), HistoryChart, GapCard, modales…
  utils/               formatCurrency, fechas (hora de Venezuela), textos para compartir
  constants/           Config (Supabase, AdMob, tiendas), bancos
```

## Tema y tipografía

- **Tipografía:** Gilroy (Light, Regular, Medium, Bold), la misma de Juntos, en
  `assets/fonts/`. Usa siempre `Text` / `TextInput` de `src/components/AppText.js`:
  convierten `fontWeight` en la variante correcta (600–900 → Bold).
- **Modo claro / oscuro:** `src/theme/colors.js` define `DARK_COLORS` y
  `LIGHT_COLORS` con las mismas claves. Preferencia en Ajustes → Apariencia
  (Sistema / Claro / Oscuro), guardada en `@app_theme`.
- **Regla:** no escribir colores a mano en componentes. Usa `colors.<token>` y,
  para estilos, `const styles = useThemedStyles(createStyles)` con
  `const createStyles = (colors) => StyleSheet.create({...})`.

## Lógica preservada (no tocar sin cuidado)

- **Fuente de datos:** tabla `daily_rates` del Supabase que usa la web.
- **"Hoy"** se calcula en hora de Venezuela (UTC-4).
- **Tasa BCV vigente** = última fila con fecha ≤ hoy. Una fila con fecha futura
  es la **próxima tasa** (botón "Hoy / Martes").
- **% de cambio** = (actual − anterior) / anterior × 100.
- **USDT** = `p2p_average`; su % usa `p2p_daily_average`.
- **Calculadora:** se toman solo dígitos ÷ 100; divisa→Bs = monto × tasa.
- **Brecha:** |a − b| y |a − b| / min(a, b) × 100.
- Claves de almacenamiento iguales a la web (`@app_rates_cache`, `@payment_methods`, …).

## Pendientes antes de publicar

1. **iOS AdMob:** crear la app iOS en AdMob y poner su `iosAppId` en `app.json`
   y el bloque en `src/constants/config.js` (`ADMOB_BANNER_IOS`).
2. **Enlace App Store:** `APP_STORE_URL` en `src/constants/config.js`.
3. **Dominio:** para que los enlaces `https://kuanto.online/app` abran la app,
   el dominio debe publicar `/.well-known/assetlinks.json` con la huella de la firma.

## Scripts

```bash
npm run lint                  # ESLint
npx expo-doctor               # diagnóstico de dependencias/config
npm run build:android:apk     # APK release firmado, para probar en un teléfono
npm run build:android:local   # AAB release firmado, para subir a Google Play
```

## Build Android de producción

La 3.0 se publica como actualización de `com.aleneytor.app` con la misma clave
de subida que la 2.1.0, reutilizada desde `../mobile` sin copiarla aquí.

**Lee [`docs/BUILD-ANDROID.md`](docs/BUILD-ANDROID.md) antes de compilar.** Ahí
están los requisitos de esta máquina (la ruta con "é", CMake 3.31.6, rutas
largas), cómo recrear el entorno y la solución a cada error conocido.

Antes de cada subida a Play Console, incrementa `android.versionCode` en
`app.json` (la 2.1.0 publicada es la 17).
