# CONTINUAR AQUÍ — Kuanto 3.0 (nirvansoul)

Estado al **17 de diciembre de 2026**. Léelo antes de seguir. Los
detalles de build están en [`BUILD-ANDROID.md`](BUILD-ANDROID.md).

## Repositorio y nuevo espacio de trabajo

- Repositorio vigente: **https://github.com/Aleneytor/kuanto-rebirth** (rama `main`).
  El remoto anterior era `github.com/NirvanSoul/Kuanto`.
- El trabajo sigue en otro espacio de trabajo. **Esto NO está en Git** y hay que
  llevarlo o recrearlo para compilar Android (detalles en `BUILD-ANDROID.md`,
  sección "Recrear el entorno desde cero"):
  - `credenciales/google-services.json` (Firebase). Copia en la máquina original:
    `C:\Projects\Kuanto\mobile\credenciales\` y en
    `C:\Users\Alejandro Pérez\Documents\Kuanto-CLAVES-RESPALDO\`.
  - Clave de subida `kuanto-upload.keystore` y su contraseña (mismo respaldo,
    `LEEME-CLAVES.txt`). Sin ella no se puede publicar en Play.
  - `C:\kuanto-build-cache\gradle\gradle.properties` con las propiedades
    `KUANTO_UPLOAD_*`. La plantilla está en `BUILD-ANDROID.md`.
  - Un Android SDK en una ruta **sin acentos**, con NDK `27.1.12297006`,
    **CMake 3.31.6** y las licencias aceptadas.
- Los scripts buscan el SDK en `../mobile/android-sdk`. Si en el nuevo espacio la
  carpeta `mobile` no está al lado, define `KUANTO_ANDROID_SDK` (ruta del SDK) y,
  si hace falta, `KUANTO_BUILD_CACHE` (carpeta que contiene `gradle\gradle.properties`).
  La ruta del keystore dentro de `gradle.properties` también debe apuntar a donde esté.
- Después de clonar: `npm ci`, luego `npm run lint` y `node --test tests/*.test.mjs`.

## Dónde quedamos

1. **Arreglo del teclado en "Agregar Pago Móvil": hecho en código, SIN probar.**
   En Android 15 el teclado tapaba los campos de cédula y teléfono. Se agregó
   `src/hooks/useKeyboardAwareScroll.js` y se usa en
   `src/components/PaymentMethodsModal.js` (formulario y buscador de bancos).
   Lint y tests pasan. Falta verlo en el Honor.
2. **Siguiente paso acordado: build de desarrollo por ADB** (`npm run dev:android`,
   script ya creado en `scripts/dev-android.ps1`, nunca ejecutado). Antes hay que
   **desinstalar el Kuanto release del Honor** (se pierden los datos de prueba).
   El dueño pidió **no generar más APKs** para probar.
3. Con la build de desarrollo, probar el teclado y seguir probando la app.

## Ya verificado en el Honor (APK release arm64, 16 dic)

- La app abre, carga tasas reales de Supabase, muestra la próxima tasa y pide
  permiso de notificaciones.
- AdMob se inicializa. El banner dio *no fill* (código 3): es normal en un APK
  instalado por cable. Para ver anuncios de prueba, registra el Honor en
  **AdMob → Configuración → Dispositivos de prueba** con el ID
  `38C1B5ACA8469F963AA858518F5B7BF9`.
- El dueño probó el resto y lo ve bien.

## Pendientes antes de publicar la 3.0

- [ ] Probar el arreglo del teclado.
- [ ] **Modal de actualización estilo OKX** (solo Android). Debe ir **dentro**
      de la 3.0, porque la app no tiene actualizaciones OTA. Diseño acordado:
      fondo desenfocado con degradado verde Kuanto, "¡Una nueva versión está
      disponible!", novedades, botón deslizable "Desliza para actualizar", X para
      cerrar y redirección a Play. Datos desde una tabla en Supabase (última
      versión, novedades, obligatoria). Si se cierra, vuelve a mostrarse a las 72 h.
      La tabla debe existir antes de subir la 3.0.
- [ ] **Regenerar el AAB** (`npm run build:android:local`). El AAB del 16 dic
      tiene el crash de R8: **no subirlo**.
- [ ] `versionCode` 18 sigue sin usar en Play (la 2.1.0 es la 17).
- [x] Commit de todo el trabajo y subida a `Aleneytor/kuanto-rebirth` (17 dic).
- [ ] Revisión de GPT/Codex de los cambios de esta sesión (ver lista abajo).

## Después de publicar la 3.0 en producción

- **Forzar la actualización de la 2.1.0:** Play Console → Versiones →
  2.1.0 (versionCode 17) → **Herramientas de recuperación → Solicitar a los
  usuarios que actualicen**. Muestra una pantalla completa de Play cada vez que
  abren la app, sin código (la 2.1.0 se publicó como AAB). Puede tardar ~1 día.
  Ayuda: https://support.google.com/googleplay/android-developer/answer/13812041
- El modal propio se encarga de las versiones posteriores a la 3.0.

## iOS (primera versión, más adelante)

- `iosAppId` de AdMob en `app.json` es el **ID de prueba de Google**: crear la
  app iOS en AdMob y reemplazarlo. También `ADMOB_BANNER_IOS` y `APP_STORE_URL`
  en `src/constants/config.js`.

## Cambios de esta sesión (16 dic) para revisión

- Calendario: el encabezado muestra mes **y año** (`DatePickerModal.js`).
- Firma de subida: `plugins/withKuantoUploadSigning.js` (falla si faltan las
  credenciales; nunca firma release con debug).
- R8 desactivado: `plugins/withDisableReleaseMinify.js` (causaba el cierre al abrir).
- Scripts: `scripts/build-android-local.ps1` (AAB, y APK con `-Apk`, arm64 por
  defecto) y `scripts/dev-android.ps1` (desarrollo por ADB).
- `app.json`: `versionCode` 18 y los dos plugins.
- Logos de bancos `0105`, `0128`, `0168` y `0601` convertidos a PNG real
  (eran WebP/JPEG y rompían la build). Originales: carpeta temporal de la
  sesión, no esenciales.
- Teclado: `useKeyboardAwareScroll.js` + `PaymentMethodsModal.js`.
- Docs: `BUILD-ANDROID.md`, este archivo, README y AGENTS.md.

## Fuera del repo (no está en Git)

- CMake 3.31.6 instalado en `C:\Projects\Kuanto\mobile\android-sdk` (necesario).
- Propiedades de firma en `C:\kuanto-build-cache\gradle\gradle.properties`.
- En `mobile/` quedaron cambios sin commitear de noviembre y diciembre (protección
  de tasa BCV, P2P cada 5 min, recordatorios USDT). No se sabe si las migraciones
  están aplicadas en Supabase; nirvansoul usa ese mismo Supabase.
