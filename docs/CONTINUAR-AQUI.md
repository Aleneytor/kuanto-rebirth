# CONTINUAR AQUÍ — Kuanto 3.0 (nirvansoul)

Estado al **18 de diciembre de 2026**. Léelo antes de seguir. Los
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

## Próximos pasos (al cierre del 18 dic, noche)

- **Kuanto 3.0 (versionCode 18) subida a Producción y en revisión de Google.** También se
  reenvió el formulario de **Seguridad de los datos**: Play había quitado la sección de la ficha el
  27 nov porque la 2.1.0 (17) enviaba "Dispositivo u otros IDs" (ID de publicidad de AdMob) sin
  declararlo. Declarado ahora: ubicación aproximada, interacciones con la app, registros de
  fallas, diagnóstico y dispositivo u otros IDs (AdMob, Crashlytics y token de notificaciones).
- **Cuando Google apruebe:** Explorador de app bundles → versión 17 → Herramientas de
  recuperación → Pedir a los usuarios que actualicen su versión.
- **Versión 19, antes del 12 ene 2027:** el dueño **no renovará kuanto.online** (vence ese día).
  Mover la política de privacidad y `app-ads.txt` (hoy en kuanto.online/app-ads.txt; AdMob lo
  verifica en el sitio web de la ficha de Play) a otro sitio (propuesta: GitHub Pages en
  `aleneytor.github.io`), cambiar esas URLs en Play Console y quitar kuanto.online de la app:
  textos al compartir (`src/utils/shareTexts.js`), intentFilter de `app.json`, deep links de
  `src/app/+native-intent.js` y el enlace de iOS en `src/constants/config.js`. Falta decidir
  el texto final al compartir (propuesta: "Calculado con *Kuanto*" + enlace de Play).
  La política nueva debe mencionar AdMob, el ID de publicidad, las notificaciones y Crashlytics.
- **Versión 20, en enero:** reactivar R8 (fecha límite de Play: feb 2027, ver más abajo).
- Revisar si alguno de los 18 países de distribución es de Europa o Reino Unido: AdMob exigiría
  el mensaje de consentimiento (la app no lo tiene).
- AdMob en la 3.0 de Play: bien configurado (ID real en el manifiesto y bloque real en el JS),
  pero el 18 dic en el Honor solo devolvía "sin inventario" (error 3). Revisar en la consola de
  AdMob que no haya "publicación de anuncios limitada" y que la 2.1.0 tenga impresiones.

## Dónde quedamos (18 dic)

> Resumen completo de la sesión del 18 dic y lista de lo que falta por aceptar:
> [`SESION-2026-12-18.md`](SESION-2026-12-18.md) (incluye los cambios de GPT de la tarde, sección 10).

1. **Nuevo entorno: VM Linux Mint** (VirtualBox, ~10 GB RAM, Git instalado)
   en `/home/alejandro/Documentos/Kuanto`. Instalado en el usuario, sin tocar el
   sistema: Node 24 (`~/.local/opt/node`), JDK 21 (`~/.local/opt/jdk21`) y el
   Android SDK (`~/Android/Sdk`, NDK 27.1, CMake 3.31.6). El `sdkmanager` nuevo usa
   rutas con barra (`platforms/android-36`) y ya no tiene `--licenses`.
2. **Build de desarrollo funcionando en el Honor** con `npm run dev:android:linux`
   (`scripts/dev-android.sh`). Se desinstaló el release (se perdieron los datos
   de prueba). La primera build tarda ~10 min; después, Fast Refresh.
   - La VM se colgaba por falta de memoria: `~/.gradle/gradle.properties` limita
     Gradle (3 GB, 2 workers, Kotlin dentro del proceso) y el script limita el C++
     a 3 trabajos (`KUANTO_NATIVE_JOBS`).
   - El USB de VirtualBox deja el teléfono "offline" al instalar: usar
     **depuración inalámbrica** (`adb pair` y `adb connect 192.168.1.110:<puerto>`).
     NordVPN en la VM bloquea la red local: se activó `nordvpn set lan-discovery on`.
   - Si la app ya está instalada y solo cambió JavaScript: `npx expo start` con
     `adb reverse tcp:8081 tcp:8081`.
3. **Credenciales colocadas** (del `transfer-vm.zip`, ya borrado):
   `credenciales/google-services.json` en el repo; keystore, certificado y
   `gradle.properties` de firma en `~/kuanto-build-cache/` (huella verificada).
   Build release en Linux: `npm run build:android:local:linux` (AAB) o
   `npm run build:android:apk:linux` (APK). Ver `docs/BUILD-ANDROID.md`.
4. **Arreglo del teclado en "Agregar Pago Móvil": verificado en el Honor** (18 dic).
5. Git ya está conectado a la historia de `origin/main`. Los commits del 18 están subidos a GitHub
   (clave de despliegue `~/.ssh/kuanto_deploy`, remoto `git@github-kuanto:Aleneytor/kuanto-rebirth.git`).
6. [Actualizaciones de Android y Crashlytics](ACTUALIZACIONES-ANDROID.md) implementados. La tabla de Supabase está creada y vacía. Falta verificar la recepción en Firebase.

## Arreglos de la revisión de Gemini (18 dic)

- `src/lib/supabase.js`: toda consulta se corta a los 15 s (Android no pone
  límite a `fetch` y una consulta colgada bloqueaba los refrescos) y las largas
  se piden por páginas: PostgREST corta en 1000 filas y BCV ya tiene 953.
  Tests en `tests/supabase.test.mjs`; comprobado contra Supabase (1066 filas).
- `rateService.js`: historial BCV sin `limit: 5000`; USDT pide solo filas con dato.
- `AdBanner.js`: si falla, reintenta (1, 2, 4… hasta 10 min) y al volver la red.
- `_layout.js`: `ErrorBoundary` con "Reintentar" en vez de pantalla en blanco.
- El historial completo se descarga al abrir el gráfico o la tabla.
- **R8 tiene fecha límite: febrero 2027.** Play Console (versión 18 en producción, 18 dic) marca
  "La optimización del código DEX está por debajo de nuestro umbral: ofuscación 1 %" y avisa que
  por debajo del 25 % puede afectar la visibilidad. Reactivar R8 con reglas keep de WorkManager
  y AdMob, probarlo en Prueba interna y publicarlo antes de esa fecha.
- Recomendación de Play (sin fecha): "APIs obsoletas para la pantalla de borde a borde"; viene
  de librerías (React Native y Expo), se resuelve al actualizarlas.

## Modo ligero para gama baja (18 dic)

Interruptor **Ajustes → Modo ligero** (solo Android, junto a Notificaciones),
guardado en `@app_lite_mode` por `ThemeContext` (`liteMode`, `setLiteMode`).
Si el usuario no lo ha tocado, se activa solo con < 4,5 GiB de RAM
(`expo-device`, en `src/theme/performance.js`) y muestra "Recomendado para este
teléfono". Para simular la recomendación: `EXPO_PUBLIC_FORCE_LITE=1 npx expo start`.
En modo ligero: sombras de botones con `elevation` en vez de boxShadow con blur, y
etiquetas de las tarjetas con fundido en vez de rodillos (`RollingText` muestra texto).
Medido en el Honor (JS de producción, `dumpsys gfxinfo`):

| Prueba | Antes | Ligero |
|---|---|---|
| Reposo 30 s (frames con tirones) | 72 % | 0–19 % |
| Abrir/cerrar calculadora (p50 / tirones) | 61 ms / 60 % | 31 ms / 27 % |
| Gráfico de actividad (tirones) | 60 % | 9 % |

Ojo: la build de desarrollo es mucho más lenta que la de producción; para juzgar
velocidad usar `npx expo start --no-dev --minify`.

## Ya verificado en el Honor (APK release arm64, 16 dic)

- La app abre, carga tasas reales de Supabase, muestra la próxima tasa y pide
  permiso de notificaciones.
- AdMob se inicializa. El banner dio *no fill* (código 3): es normal en un APK
  instalado por cable. Para ver anuncios de prueba, registra el Honor en
  **AdMob → Configuración → Dispositivos de prueba** con el ID
  `38C1B5ACA8469F963AA858518F5B7BF9`.
- El dueño probó el resto y lo ve bien.

## Pendientes antes de publicar la 3.0

- [x] Probar el arreglo del teclado (verificado el 18 dic).
- [x] Modal de actualización opcional u obligatoria y monitoreo con Firebase Crashlytics para Android.
- [x] Aplicar [la migración SQL](../supabase/migrations/20261218000100_kuanto_android_updates.sql) y verificar la lectura de la tabla vacía con la consulta de la app.
- [ ] Verificar un informe de diagnóstico de la compilación interna en Firebase.
- [x] **AAB regenerado el 18 dic** en Linux (3.0.0, `versionCode` 18, firma verificada):
      `~/kuanto-build-cache/releases/3.0.0-18-20261218-1956/app-release.aab`, con su mapa de código JS.
      Es el que se sube a Play. El AAB del 16 dic tiene el crash de R8: **no subirlo**.
- [ ] Subir ese AAB a *Prueba interna* en Play Console y probarlo (Crashlytics, aviso de actualización).
- [ ] Declarar Crashlytics en Play Console (Seguridad de los datos) y en la política de privacidad.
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
