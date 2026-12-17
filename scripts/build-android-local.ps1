# Build Android release de Kuanto 3.0, firmado con la clave de subida.
#
#   npm run build:android:local   -> AAB para subir a Google Play (4 arquitecturas)
#   npm run build:android:apk     -> APK de prueba, solo arm64-v8a (más rápido)
#
# Para un APK de prueba con otras arquitecturas (p. ej. un emulador x86_64):
#   powershell -File scripts/build-android-local.ps1 -Apk -Architectures "arm64-v8a,x86_64"
#
# Guía completa y problemas conocidos: docs/BUILD-ANDROID.md
#
# Reutiliza, sin moverlos, los recursos de la build de mobile/:
#   - Firma: C:\kuanto-build-cache\gradle\gradle.properties (KUANTO_UPLOAD_*),
#     que apunta a mobile\credenciales\kuanto-upload.keystore.
#   - Android SDK: mobile\android-sdk (ruta sin acentos).
# Al terminar comprueba que el archivo quedó firmado con la clave de subida
# registrada en Google Play; si no, falla.

param(
  [switch]$Apk,
  # Solo aplica al APK de prueba. El AAB lleva siempre todas las arquitecturas.
  [string]$Architectures = "arm64-v8a"
)

$ErrorActionPreference = "Stop"

# Huella pública (no secreta) de credenciales/kuanto-upload-cert.pem.
$expectedSha256 = "12:37:A6:96:2E:B4:20:30:B1:62:0D:AB:42:3E:17:FF:CB:86:69:9F:42:44:F2:CE:86:52:DF:E6:F2:2C:88:17"

$repoRoot = Split-Path -Parent $PSScriptRoot
$androidDir = Join-Path $repoRoot "android"
$cacheRoot = if ($env:KUANTO_BUILD_CACHE) { $env:KUANTO_BUILD_CACHE } else { "C:\kuanto-build-cache" }
$gradleHome = Join-Path $cacheRoot "gradle"
$signingProps = Join-Path $gradleHome "gradle.properties"

if (-not (Test-Path -LiteralPath $signingProps) -or -not (Select-String -LiteralPath $signingProps -Pattern "^KUANTO_UPLOAD_STORE_FILE=" -Quiet)) {
  throw "No se encontraron las propiedades de firma en $signingProps. Ver docs de mobile (CONTINUAR-AQUI.md)."
}

# Android SDK: SIEMPRE uno en ruta ASCII. El SDK por defecto vive en
# C:\Users\Alejandro Pérez\..., y el enlazador C++ del NDK falla con la "é"
# (símbolos std::__ndk1 sin definir al compilar react-native-worklets), aunque
# ANDROID_HOME use la ruta corta ALEJAN~1: CMake la expande. Se ignora
# ANDROID_HOME a propósito; KUANTO_ANDROID_SDK permite elegir otro.
$sdk = if ($env:KUANTO_ANDROID_SDK) { $env:KUANTO_ANDROID_SDK } else { Join-Path (Split-Path -Parent $repoRoot) "mobile\android-sdk" }
if (-not (Test-Path -LiteralPath $sdk)) { throw "No se encontró el Android SDK en $sdk (define KUANTO_ANDROID_SDK)" }
$env:ANDROID_HOME = (Resolve-Path -LiteralPath $sdk).Path
if ($env:ANDROID_HOME -match '[^\x00-\x7F]') { throw "La ruta del Android SDK tiene caracteres no ASCII: $env:ANDROID_HOME" }
$env:ANDROID_SDK_ROOT = $env:ANDROID_HOME
$env:GRADLE_USER_HOME = (Resolve-Path -LiteralPath $gradleHome).Path
$env:NODE_ENV = "production"

# JDK: el de Android Studio si no hay JAVA_HOME.
if (-not $env:JAVA_HOME) {
  $jbr = "C:\Program Files\Android\Android Studio\jbr"
  if (Test-Path -LiteralPath $jbr) { $env:JAVA_HOME = $jbr }
}

# CMake con ninja >= 1.12: react-native-reanimated genera rutas de objeto de más
# de 260 caracteres, y el ninja de CMake 3.22.1 (el predeterminado de AGP) no
# admite rutas largas aunque Windows las tenga activadas (LongPathsEnabled=1).
# CMake 3.31.6 trae ninja 1.12.1, que sí. Instalar con:
#   sdkmanager --sdk_root=<sdk> "cmake;3.31.6"
$cmakeDir = Join-Path $env:ANDROID_HOME "cmake\3.31.6"
if (-not (Test-Path -LiteralPath (Join-Path $cmakeDir "bin\ninja.exe"))) {
  throw "Falta CMake 3.31.6 en $cmakeDir. Instálalo con sdkmanager: `"cmake;3.31.6`""
}
$longPaths = (Get-ItemProperty "HKLM:\SYSTEM\CurrentControlSet\Control\FileSystem" -ErrorAction SilentlyContinue).LongPathsEnabled
if ($longPaths -ne 1) { throw "Activa las rutas largas de Windows (LongPathsEnabled=1) antes de compilar." }

# 1) Regenerar android/ desde app.json y los config plugins (incluida la firma).
#    prebuild reescribe los scripts android/ios de package.json: se restauran.
$packageJson = Join-Path $repoRoot "package.json"
$packageBackup = [System.IO.File]::ReadAllBytes($packageJson)
Push-Location $repoRoot
try {
  & npx expo prebuild --platform android --no-install
  if ($LASTEXITCODE -ne 0) { throw "expo prebuild falló ($LASTEXITCODE)" }
} finally {
  [System.IO.File]::WriteAllBytes($packageJson, $packageBackup)
  Pop-Location
}

if (-not (Select-String -LiteralPath (Join-Path $androidDir "app\build.gradle") -Pattern "@kuanto-upload-signing" -Quiet)) {
  throw "build.gradle no contiene la firma de Kuanto: revisa plugins/withKuantoUploadSigning.js"
}
# R8 rompe WorkManager al arrancar (ver plugins/withDisableReleaseMinify.js).
if (-not (Select-String -LiteralPath (Join-Path $androidDir "gradle.properties") -Pattern "^android.enableMinifyInReleaseBuilds=false" -Quiet)) {
  throw "La minificación R8 sigue activa: revisa plugins/withDisableReleaseMinify.js"
}

$sdkDirForGradle = $env:ANDROID_HOME -replace "\\", "/"
$cmakeDirForGradle = $cmakeDir -replace "\\", "/"
@("# Generado por scripts/build-android-local.ps1", "sdk.dir=$sdkDirForGradle", "cmake.dir=$cmakeDirForGradle") |
  Set-Content -LiteralPath (Join-Path $androidDir "local.properties") -Encoding ascii

# 2) Compilar.
$task = if ($Apk) { ":app:assembleRelease" } else { ":app:bundleRelease" }
$gradleArgs = @("-p", $androidDir, $task, "--no-daemon", "--console", "plain")
if ($Apk) {
  # Solo para probar: compila menos código nativo y genera un APK más liviano.
  $gradleArgs += "-PreactNativeArchitectures=$Architectures"
  Write-Host "APK de prueba para: $Architectures"
}
& (Join-Path $androidDir "gradlew.bat") @gradleArgs
if ($LASTEXITCODE -ne 0) { throw "Gradle $task falló ($LASTEXITCODE)" }

# 3) Verificar la firma.
if ($Apk) {
  # El APK se firma con el esquema v2/v3 (sin firma JAR): keytool no lo lee,
  # se verifica con apksigner del SDK.
  $output = Join-Path $androidDir "app\build\outputs\apk\release\app-release.apk"
  if (-not (Test-Path -LiteralPath $output)) { throw "No se generó $output" }
  $buildTools = Get-ChildItem -LiteralPath (Join-Path $env:ANDROID_HOME "build-tools") -Directory |
    Sort-Object { [version]($_.Name -replace '[^0-9.].*$', '') } | Select-Object -Last 1
  $apksigner = Join-Path $buildTools.FullName "apksigner.bat"
  $certInfo = & $apksigner verify --print-certs $output 2>&1 | Out-String
  $expectedDigest = ($expectedSha256 -replace ":", "").ToLower()
  if ($LASTEXITCODE -ne 0 -or $certInfo -notmatch "SHA-256 digest: $expectedDigest") {
    throw "El APK NO está firmado con la clave de subida de Kuanto.`n$certInfo"
  }
  $label = "APK"
} else {
  $output = Join-Path $androidDir "app\build\outputs\bundle\release\app-release.aab"
  if (-not (Test-Path -LiteralPath $output)) { throw "No se generó $output" }
  $keytool = if ($env:JAVA_HOME) { Join-Path $env:JAVA_HOME "bin\keytool.exe" } else { "keytool" }
  $certInfo = & $keytool -printcert -jarfile $output 2>&1 | Out-String
  if ($certInfo -notmatch [regex]::Escape($expectedSha256)) {
    throw "El AAB NO está firmado con la clave de subida de Kuanto. No lo subas a Play Console.`n$certInfo"
  }
  $label = "AAB"
}

Write-Host ""
Write-Host "OK: $label firmado con la clave de subida de Kuanto." -ForegroundColor Green
Write-Host $output
