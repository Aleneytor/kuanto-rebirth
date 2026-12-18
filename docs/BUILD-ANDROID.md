# Build Android de Kuanto 3.0 (nirvansoul)

Guía para compilar el APK o el AAB firmados en esta máquina Windows, y para
recrear el entorno si se pierde. Todo lo que aparece aquí se descubrió con
builds fallidas: **no saltes pasos**.

> Primera build exitosa: 16 de diciembre de 2026. `versionCode` 18, versión
> 3.0.0. Tarda ~20 min la primera vez y ~5–10 min las siguientes.

## Uso diario

```powershell
cd C:\Projects\Kuanto\nirvansoul
npm run build:android:apk     # APK de prueba, solo arm64-v8a (Honor y casi todo teléfono)
npm run build:android:local   # AAB para subir a Google Play (4 arquitecturas)
```

El APK de prueba solo incluye `arm64-v8a`: compila mucho menos código nativo y
pesa menos. Para otro dispositivo, por ejemplo un emulador x86_64:

```powershell
powershell -File scripts/build-android-local.ps1 -Apk -Architectures "arm64-v8a,x86_64"
```

Ese APK **no** se sube a Play: Play recibe el AAB, que lleva las 4 arquitecturas.

| Comando | Archivo generado |
|---|---|
| `build:android:apk` | `android\app\build\outputs\apk\release\app-release.apk` |
| `build:android:local` | `android\app\build\outputs\bundle\release\app-release.aab` |

El script (`scripts/build-android-local.ps1`) hace todo:

1. Comprueba que existan la firma, el SDK, CMake 3.31.6 y las rutas largas de Windows.
2. Regenera `android/` con `expo prebuild`, aplica los plugins de firma y de R8,
   y comprueba que ambos quedaron aplicados.
3. Compila con Gradle.
4. Verifica que el archivo quedó firmado con la clave de subida
   (SHA-256 `12:37:A6:96:…:2C:88:17`). Si no lo está, **falla**.

Solo es válido si termina con `OK: APK/AAB firmado con la clave de subida de Kuanto.`

## Linux (VM de desarrollo, desde el 18 dic 2026)

```bash
npm run build:android:local:linux   # AAB para Google Play (4 arquitecturas)
npm run build:android:apk:linux     # APK de prueba, solo arm64-v8a
npm run dev:android:linux           # build de desarrollo por ADB
```

Hace lo mismo que el script de Windows: regenera `android/`, comprueba que la
firma y la desactivación de R8 quedaron aplicadas, compila y verifica la huella
SHA-256 de la clave de subida. Además guarda una copia del archivo y del mapa
de código JS en `~/kuanto-build-cache/releases/<versión>-<versionCode>-<fecha>/`,
para leer las trazas JS de Crashlytics.

| Qué | Dónde |
|---|---|
| Scripts | `scripts/build-android-local.sh`, `scripts/dev-android.sh`, y `scripts/android-env.sh` (entorno compartido) |
| Propiedades de firma | `~/kuanto-build-cache/gradle/gradle.properties` (otra carpeta con `KUANTO_BUILD_CACHE`) |
| Keystore | `~/kuanto-build-cache/credenciales/kuanto-upload.keystore` |
| Android SDK | `~/Android/Sdk` (`KUANTO_ANDROID_SDK`), con NDK 27.1.12297006 y CMake 3.31.6 |
| JDK 21 y Node | `~/.local/opt/jdk21` y `~/.local/opt/node` si no hay otros en el PATH |
| Límites de memoria de Gradle | `~/.gradle/gradle.properties` |

Diferencias con Windows:
- **`GRADLE_USER_HOME` no cambia.** El script lee solo las cuatro claves
  `KUANTO_UPLOAD_*` y se las pasa a Gradle como variables
  `ORG_GRADLE_PROJECT_*`, que no aparecen en la lista de procesos. Así se
  conservan la caché de `~/.gradle` y sus límites de memoria.
- **La VM tiene ~10 GB de RAM y se colgó por falta de memoria** en la primera
  build. `~/.gradle/gradle.properties` limita Gradle (3 GB, 2 workers, Kotlin
  dentro del proceso) y los scripts limitan los compiladores C++ en paralelo
  (`KUANTO_NATIVE_JOBS`, 3 por defecto). Si la memoria vuelve a faltar, usa
  `KUANTO_NATIVE_JOBS=2 npm run build:android:local:linux`.
- No hacen falta los arreglos de la "é" ni de las rutas largas, pero se usa
  CMake 3.31.6 igual que en Windows.

## Desarrollo rápido en el teléfono (sin generar APKs)

Para probar cambios día a día, **no generes APKs**: usa una build de desarrollo.

```powershell
npm run dev:android            # o: npm run dev:android -- -Device "ELA_LX3"
```

- La primera vez compila una build *debug* solo para la arquitectura del
  teléfono (unos 8–10 min), la instala por ADB y deja **Metro** corriendo.
- Después, cada cambio de JavaScript llega al teléfono en 1–2 s (Fast
  Refresh). Solo hay que recompilar si cambian dependencias nativas o `app.json`.
- Si la build de desarrollo ya está instalada y solo cambió JS, basta con
  `npx expo start` y abrir la app con el cable conectado.
- La build debug se firma con la clave de debug: **desinstala antes** cualquier
  Kuanto release del teléfono (Play Store o APK firmado). Android no deja
  instalar una sobre otra, y desinstalar borra los datos locales.
- `scripts/dev-android.ps1` aplica los mismos arreglos que la build de
  producción (SDK sin acentos, CMake 3.31.6, adb del mismo SDK).
- Los anuncios en debug son siempre de prueba (`__DEV__`).

Los APK firmados (`build:android:apk`) quedan para una prueba final de
release, y el AAB para subir a Play.

## Antes de subir a Google Play

- Incrementa `android.versionCode` en `app.json`. Play rechaza un número repetido:
  la 2.1.0 publicada es la 17 y la primera build de la 3.0 usó el 18.
- Sube el **AAB**, no el APK.

## Probar el APK en un teléfono

El APK está firmado con la **clave de subida**. La versión que se instala desde
Google Play está firmada con la **clave de firma de Google** (Play App Signing).
Son distintas, así que:

- En un teléfono que tiene Kuanto de la Play Store, el APK **no se instala
  encima** (error de firma o "App no instalada"). Hay que **desinstalar** Kuanto
  primero, y eso borra los datos locales (datos de pago, ajustes).
- Para probar **sin desinstalar**, sube el AAB a *Prueba interna* o a
  *Compartir apps internamente* en Play Console. Así Google lo firma con su clave.

## Por qué la build es así: rutas en Windows

El usuario de Windows es `Alejandro Pérez`. La **"é"** y las rutas largas
rompen herramientas nativas de Android. El script ya resuelve todo lo que sigue;
esta sección existe para no volver a investigarlo.

### Problema 1: la "é" rompe el enlazador C++ del NDK

- **Síntoma:** `ld.lld: error: undefined symbol: std::__ndk1::...` al compilar
  `react-native-worklets` (`buildCMakeRelWithDebInfo ... FAILED`).
- **Causa:** el SDK por defecto está en `C:\Users\Alejandro Pérez\AppData\Local\Android\Sdk`.
  Aunque `ANDROID_HOME` use la ruta corta `ALEJAN~1`, CMake la expande a la ruta
  con "é".
- **Solución:** usar siempre el SDK de **`C:\Projects\Kuanto\mobile\android-sdk`**,
  que tiene una ruta sin acentos. El script **ignora `ANDROID_HOME` a propósito**.
  Para usar otro SDK, define `KUANTO_ANDROID_SDK` con una ruta sin acentos.

### Problema 2: rutas de más de 260 caracteres

- **Síntoma:** `ninja: error: mkdir(CMakeFiles/reanimated.dir/...): No such file or directory`
  en `react-native-reanimated`.
- **Causa:** reanimated genera carpetas de ~263 caracteres. El `ninja` de
  CMake 3.22.1 (el que AGP usa por defecto) no admite rutas largas.
- **Solución:** **CMake 3.31.6**, que trae ninja 1.12.1 con soporte de rutas
  largas, más `LongPathsEnabled=1` en Windows. El script lo fija en
  `android/local.properties` mediante `cmake.dir`.
- **No funciona:** montar el proyecto con `subst K:`. Expo no encuentra
  `package.json` si el proyecto está en la raíz de una unidad. Si se monta la
  carpeta superior, las rutas vuelven a pasar de 260.

### Problema 3: imágenes con extensión falsa

- **Síntoma:** `AAPT: error: file failed to compile` en `mergeReleaseResources`,
  con un archivo de `assets/`.
- **Causa:** un WebP o JPEG con extensión `.png`. Expo Go lo acepta, pero la
  build release no.
- **Solución:** convertir la imagen al formato real de su extensión. En diciembre
  de 2026 pasó con los logos de bancos `0105`, `0128`, `0168` y `0601`.
  Para revisar todo `assets/` de una vez:

  ```bash
  python -c "import os;from PIL import Image;e={'.png':'PNG','.jpg':'JPEG','.jpeg':'JPEG','.webp':'WEBP'};[print(p,f) for r,_,fs in os.walk('assets') for n in fs if (x:=os.path.splitext(n)[1].lower()) in e for p in [os.path.join(r,n)] if (f:=Image.open(p).format)!=e[x]]"
  ```

### Problema 4: firma silenciosa con la clave de debug

- **Riesgo:** la plantilla de Expo firma el release con `debug.keystore`. Play
  rechaza ese AAB, y un APK así no sirve para actualizar.
- **Solución:** `plugins/withKuantoUploadSigning.js` reescribe la firma en
  `build.gradle` en cada prebuild. Si faltan las credenciales, cualquier tarea
  release **falla** con un mensaje claro. No edites `android/` a mano: se
  regenera.

### Problema 5: R8 cierra la app al abrir

- **Síntoma:** la app compila pero se cierra al abrirla, o se queda en el
  splash. En el log aparece
  `NoSuchMethodException: androidx.work.impl.WorkDatabase_Impl.<init> []` y
  nombres ofuscados (`gc0`, `vk`).
- **Causa:** la plantilla de Expo SDK 58 activa R8
  (`android.enableMinifyInReleaseBuilds=true`). R8 elimina constructores que
  WorkManager (AdMob, `expo-background-task`) usa por reflexión. La 2.1.0
  publicada (SDK 54) se compiló sin R8.
- **Solución:** `plugins/withDisableReleaseMinify.js` desactiva R8 y el script
  falla si sigue activo. Para volver a activarlo, hay que probar a fondo un APK
  release y agregar reglas de *keep* en `proguard-rules.pro`.

### Si una build falla a medias

Las cachés nativas guardan rutas absolutas. Si cambias de SDK, de CMake o de
ruta, bórralas antes de reintentar. Todas se regeneran solas:

```bash
cd /c/Projects/Kuanto/nirvansoul
rm -rf android
find node_modules -maxdepth 4 -type d \( -name .cxx -o -path '*/android/build' \) -prune -exec rm -rf {} +
```

## Recrear el entorno desde cero

Haz esto en una máquina nueva o si se pierde algo. Marca cada punto.

1. **Clave de subida:** `C:\Projects\Kuanto\mobile\credenciales\kuanto-upload.keystore`,
   alias `kuanto-upload`. Hay un respaldo en
   `C:\Users\Alejandro Pérez\Documents\Kuanto-CLAVES-RESPALDO\`, con su contraseña
   en `LEEME-CLAVES.txt`. La contraseña también está en
   `mobile/docs/CONTINUAR-AQUI.md`. **No la copies a este repositorio.**
2. **Propiedades de firma:** crea `C:\kuanto-build-cache\gradle\gradle.properties`
   con lo siguiente. Este archivo está **fuera de todo repositorio y del respaldo**:
   llévalo si cambias de máquina.

   ```properties
   KUANTO_UPLOAD_STORE_FILE=C:/Projects/Kuanto/mobile/credenciales/kuanto-upload.keystore
   KUANTO_UPLOAD_KEY_ALIAS=kuanto-upload
   KUANTO_UPLOAD_STORE_PASSWORD=<contraseña del keystore>
   KUANTO_UPLOAD_KEY_PASSWORD=<la misma contraseña>
   org.gradle.workers.max=1
   org.gradle.parallel=false
   ```

   El script apunta `GRADLE_USER_HOME` a `C:\kuanto-build-cache\gradle`. Para
   usar otra carpeta, define `KUANTO_BUILD_CACHE`.
3. **Android SDK en ruta sin acentos:** `C:\Projects\Kuanto\mobile\android-sdk`.
   Debe incluir `platforms`, `build-tools`, el NDK `27.1.12297006` y las licencias
   aceptadas. Gradle descarga solo lo que falte de plataforma y build-tools.
4. **CMake 3.31.6** en ese SDK:

   ```powershell
   $env:JAVA_HOME = "C:\Program Files\Android\Android Studio\jbr"
   C:\Projects\Kuanto\mobile\android-sdk\cmdline-tools\latest\bin\sdkmanager.bat --sdk_root=C:\Projects\Kuanto\mobile\android-sdk "cmake;3.31.6"
   ```

5. **Rutas largas de Windows** (PowerShell como administrador, y luego reiniciar):

   ```powershell
   Set-ItemProperty "HKLM:\SYSTEM\CurrentControlSet\Control\FileSystem" LongPathsEnabled 1
   ```

6. **JDK:** el de Android Studio (`C:\Program Files\Android\Android Studio\jbr`,
   JDK 21). El script lo usa si `JAVA_HOME` está vacío.
7. **Firebase:** `nirvansoul/credenciales/google-services.json` (está en
   `.gitignore`; hay copia en `mobile/credenciales` y en el respaldo).
8. `npm ci` en `nirvansoul`. Luego `npm run build:android:apk`.

## Probar con el Honor por ADB

El teléfono de pruebas es un Honor ELA-LX3 (Android 15, `arm64-v8a`), con la
depuración USB activada. Usa el `adb` del SDK de mobile:

```bash
ADB=/c/Projects/Kuanto/mobile/android-sdk/platform-tools/adb.exe
$ADB devices -l                                   # debe aparecer ELA-LX3
$ADB -s <serial> install -r nirvansoul/android/app/build/outputs/apk/release/app-release.apk
$ADB -s <serial> logcat -c
$ADB -s <serial> shell monkey -p com.aleneytor.app -c android.intent.category.LAUNCHER 1
$ADB -s <serial> logcat -d | grep -E "FATAL EXCEPTION|AndroidRuntime|ReactNativeJS"
```

- Si ADB se cuelga o devuelve `cannot connect to daemon` / error 10048, hay dos
  servidores peleando por el puerto 5037 (BlueStacks suele causarlo). Detén
  el `adb.exe` colgado y ejecuta `adb start-server`.
- BlueStacks se conecta y desconecta todo el tiempo: no sirve para leer logs.

## Comprobar un archivo a mano

```bash
# AAB (firma JAR)
"/c/Program Files/Android/Android Studio/jbr/bin/keytool.exe" -printcert -jarfile app-release.aab
# APK (firma v2/v3: keytool no la ve)
/c/Projects/Kuanto/mobile/android-sdk/build-tools/36.1.0/apksigner.bat verify --print-certs app-release.apk
```

La huella SHA-256 correcta es
`12:37:A6:96:2E:B4:20:30:B1:62:0D:AB:42:3E:17:FF:CB:86:69:9F:42:44:F2:CE:86:52:DF:E6:F2:2C:88:17`.
