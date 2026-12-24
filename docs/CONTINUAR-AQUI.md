# CONTINUAR AQUÍ — Kuanto 3.0 (nirvansoul)

**Para la versión de iOS, lee [`IOS.md`](IOS.md).** Este documento es sobre todo de Android.

Estado al **24 de diciembre de 2026**. Empieza por el **plan paso a paso**. Los
detalles de build están en [`BUILD-ANDROID.md`](BUILD-ANDROID.md).

**nirvansoul es la versión oficial de Kuanto** (decisión del dueño, 23 dic 2026).
`mobile/` (2.1.0) y `web/` se conservan: no borrarlas. La build de Android en Windows usa la
clave de firma (`mobile/credenciales`) y el SDK (`mobile/android-sdk`); si algún día se borra
`mobile/`, antes hay que mover ambas cosas y actualizar las rutas.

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

## PLAN PASO A PASO (seguir en este orden)

Estado al 24 dic 2026: **Google aceptó Kuanto 3.0 (versionCode 18)** y la **3.0.1 (19) está
compilada y firmada**, pendiente de probar en Prueba interna y publicar. Todo el código está en
GitHub (`main`). Marca cada casilla al terminarla.

### Paso 0. Preparar el PC principal (Windows)

- [ ] `git pull` en `C:\Projects\Kuanto\nirvansoul`.
- [ ] `npm ci` (hay paquetes nuevos: `@react-native-firebase/app` y `/crashlytics`,
      `expo-device`, `expo-application`).
- [ ] `npm run lint` y `node --test tests/*.test.mjs` (deben pasar 48 de 48).
- [ ] Confirmar que existen `credenciales/google-services.json`, el keystore y
      `C:\kuanto-build-cache\gradle\gradle.properties` (ver `BUILD-ANDROID.md`).
- [ ] Copiar desde la VM Linux la carpeta
      `~/kuanto-build-cache/releases/3.0.0-18-20261218-1956/` (AAB de la 18 y
      `index.android.bundle.map`) a `C:\kuanto-build-cache\releases\`. El mapa sirve para
      leer los errores JS de Crashlytics de la versión 18. No está en Git.
- Para probar en el teléfono: `npm run dev:android`. Crashlytics es un módulo nativo nuevo,
  así que la primera vez recompila. Si el Honor tiene la 3.0 de Play, hay que desinstalarla
  antes (borra sus datos locales).

### Paso 1. Cuando Google apruebe la 18

- [ ] Play Console → Producción: la 18 dice "Disponible en Google Play". Si se publicó con
      porcentaje, subirlo al 100 %.
- [ ] Estado con respecto a las políticas: ya no aparece el problema de Seguridad de los datos
      de la versión 17 (Play quitó esa sección de la ficha el 27 nov por no declarar el ID de
      publicidad de AdMob).
- [ ] **Pedir a la 2.1.0 que actualice:** Probar y publicar → Explorador de app bundles →
      versión **17** → Herramientas de recuperación → **Pedir a los usuarios que actualicen su
      versión** → todos los usuarios → Iniciar solicitud. El avance se ve en la pestaña
      Recuperación de esa versión.
- [ ] Firebase → Crashlytics (proyecto `kuanto-d73e7`): llegan sesiones o informes de la 3.0.
- [ ] AdMob: sin aviso de "publicación de anuncios limitada" y la app tiene impresiones.
      El 18 dic el Honor solo recibía "sin inventario" (error 3): la configuración está bien.
      Registrar el Honor como dispositivo de prueba para no pedir anuncios reales al probar.
- [ ] Revisar los 18 países de distribución: si alguno es de Europa o Reino Unido, AdMob exige
      el mensaje de consentimiento (UMP), que la app no tiene. Quitar esos países o implementarlo.

### Paso 2. Versión 19 (3.0.1): dejar kuanto.online. **Antes del 12 ene 2027**

El dueño **no renovará kuanto.online** (vence el 12 ene). Hoy de ese dominio dependen la
política de privacidad, el `app-ads.txt` de AdMob y los textos que comparte la app.

1. [x] **Texto al compartir** (23 dic): enlace corto `https://is.gd/kuanto`, que redirige a la
       ficha de Play. is.gd no permite cambiar el destino ni borrarlo.
2. [ ] **Sitio nuevo en GitHub Pages:** crear el repositorio **público**
       `Aleneytor/Aleneytor.github.io` y activar Pages. Contenido:
       - `app-ads.txt` en la raíz, con exactamente:
         `google.com, pub-7187537412845196, DIRECT, f08c47fec0942fa0`
       - `privacidad/index.html` con la política nueva. Debe decir: anuncios de AdMob y el ID
         de publicidad; token de notificaciones guardado en Supabase solo si el usuario las
         activa; Crashlytics (fallos y diagnóstico, solo Android); los datos de Pago Móvil
         quedan solo en el teléfono; sin cuentas; contacto `aora.estudio.o@gmail.com`.
         Debe coincidir con lo declarado en Seguridad de los datos: ubicación aproximada,
         interacciones con la app, registros de fallas, diagnóstico y dispositivo u otros IDs.
   - La app ya trae su propia política (`src/app/privacy.js`, 23 dic). La página web debe decir lo mismo.
   - Hecho el 23 dic para la 3.0.1: primera tecla de la calculadora, texto oscuro en
     los botones claros, `allowBackup: false`, historial completo y porcentajes con coma. Probado en el Honor con la build de
     desarrollo; faltan Fecha, guardar un Pago Móvil, las notificaciones y los textos al compartir.
3. [ ] **Play Console:** Ficha de Play Store → **Sitio web** = `https://aleneytor.github.io`;
       Contenido de la app → **Política de privacidad** = la URL nueva.
4. [ ] **AdMob:** Apps → Kuanto → app-ads.txt → comprobar que lo encuentra en el sitio nuevo
       (puede tardar hasta 24 h). Hacerlo antes del 12 ene.
5. [x] **Código** (hecho el 23 dic; versión 3.0.1, `versionCode` 19):
       - `src/utils/shareTexts.js`: las 3 menciones de kuanto.online.
       - `app.json`: quitar el `intentFilters` de `https://kuanto.online/app` (la verificación
         nunca funcionó: no hay `assetlinks.json`).
       - `src/app/+native-intent.js`: quitar el manejo de enlaces de kuanto.online.
       - `src/constants/config.js`: el enlace de iOS cae a `https://kuanto.online`.
       - `app.json`: `version` **3.0.1** y `android.versionCode` **19**.
       - `npm run lint` y tests.
   - AAB 19 compilado y firmado el 23 dic: `C:\kuanto-build-cache\releases\3.0.1-19-20261223-2136\kuanto-3.0.1-19.aab`, con su mapa JS.
     La build release no se ha abierto aún en un teléfono. Compilar con `TEMP` y `TMP` en
     `C:\kuanto-build-cache\tmp` (si no, Gradle falla con "loopback connection").
6. [ ] `npm run build:android:local` → subir el AAB a **Prueba interna**, probar en el Honor
       y después promoverlo a **Producción**. Guardar el AAB y su mapa en `releases/`.
7. [ ] (Opcional) Estrenar el aviso de actualización propio: en Supabase, tabla
       `kuanto_android_updates`, insertar la 19 (ver `ACTUALIZACIONES-ANDROID.md`) y poner
       `enabled = true` **solo cuando la 19 ya esté disponible en Play**.

### Paso 3. Versión 20: reactivar R8. **Antes de feb 2027**

Play marca "La optimización del código DEX está por debajo de nuestro umbral: ofuscación 1 %".
Por debajo del 25 % puede afectar la visibilidad y la publicación desde feb 2027. El dueño
decidió el 23 dic dejarlo fuera de la 19 y hacerlo en la 20, **en enero**. R8 se desactivó porque
cerraba la app al abrir (`NoSuchMethodException: androidx.work.impl.WorkDatabase_Impl.<init>`).

1. [ ] Quitar `./plugins/withDisableReleaseMinify` de `app.json` **y** la comprobación que
       hace fallar la build si R8 está activo, en `scripts/build-android-local.ps1` y en
       `scripts/build-android-local.sh`.
2. [ ] Añadir reglas keep para WorkManager/Room y AdMob (por config plugin o
       `expo-build-properties`; no editar `android/` a mano). Consultar la documentación vigente.
3. [ ] Build, **Prueba interna**, y probar en el Honor: que abra, notificaciones y tareas en
       segundo plano, anuncios y Crashlytics (el plugin sube el archivo de desofuscación solo).
4. [ ] Publicar y confirmar en Play que sube el porcentaje de optimización DEX.

### Sin fecha

- Recomendación de Play: "APIs obsoletas para la pantalla de borde a borde" (viene de React
  Native y Expo; se resuelve al actualizarlos).
- Revisión visual final en claro y oscuro; probar los avisos sin conexión en un teléfono;
  probar el modo ligero en iPhone; revisar la fragilidad de `BottomSheet.js`.
- En la VM Linux: `nordvpn set lan-discovery off` si ya no se usa ADB por Wi-Fi.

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

## Pendientes antes de publicar la 3.0 (histórico: ya publicada)

- [x] Probar el arreglo del teclado (verificado el 18 dic).
- [x] Modal de actualización opcional u obligatoria y monitoreo con Firebase Crashlytics para Android.
- [x] Aplicar [la migración SQL](../supabase/migrations/20261218000100_kuanto_android_updates.sql) y verificar la lectura de la tabla vacía con la consulta de la app.
- [x] **AAB regenerado el 18 dic** en Linux (3.0.0, `versionCode` 18, firma verificada):
      `~/kuanto-build-cache/releases/3.0.0-18-20261218-1956/app-release.aab`, con su mapa de código JS.
      Es el que se sube a Play. El AAB del 16 dic tiene el crash de R8: **no subirlo**.
- [x] AAB subido a Prueba interna y a Producción (18 dic, en revisión).
- [x] Crashlytics declarado en Seguridad de los datos (18 dic). La política de privacidad va en el paso 2.
- [x] Commit de todo el trabajo y subida a `Aleneytor/kuanto-rebirth` (17 dic).
- [x] Revisión de GPT/Codex de los cambios (18 dic).

## Después de publicar la 3.0 en producción

- **Forzar la actualización de la 2.1.0:** Play Console → Versiones →
  2.1.0 (versionCode 17) → **Herramientas de recuperación → Solicitar a los
  usuarios que actualicen**. Muestra una pantalla completa de Play cada vez que
  abren la app, sin código (la 2.1.0 se publicó como AAB). Puede tardar ~1 día.
  Ayuda: https://support.google.com/googleplay/android-developer/answer/13812041
- El modal propio se encarga de las versiones posteriores a la 3.0.

## iOS (primera versión, en curso)

La hará un amigo del dueño, que tiene la Mac y la cuenta de Apple Developer. Todo lo que hay hecho y
lo que falta está en [`IOS.md`](IOS.md). Los identificadores de AdMob para iOS los pondrá el dueño.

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
