# Build de DESARROLLO en el teléfono por ADB, con recarga instantánea.
#
#   npm run dev:android
#
# Compila e instala una build debug solo para la arquitectura del teléfono
# conectado y arranca Metro. Después, cada cambio de JavaScript llega al
# teléfono en segundos (Fast Refresh): no hace falta generar más APKs. Solo hay
# que volver a ejecutarlo si cambian dependencias nativas o app.json.
#
# - Se firma con la clave de debug: no se puede instalar encima de una versión
#   release (Play Store o APK firmado). Desinstala esa versión primero.
# - Aplica los mismos arreglos de entorno que build-android-local.ps1 (ver
#   docs/BUILD-ANDROID.md): SDK en ruta sin acentos y CMake 3.31.6.
# - Si ya está instalada y solo cambió JavaScript, basta con `npx expo start`
#   y abrir la app con el cable conectado (adb reverse tcp:8081 tcp:8081).

param(
  # Nombre del dispositivo para `expo run:android --device` (por defecto, el
  # único conectado). Ejemplo: -Device "ELA_LX3"
  [string]$Device = ""
)

$ErrorActionPreference = "Stop"

$repoRoot = Split-Path -Parent $PSScriptRoot
$androidDir = Join-Path $repoRoot "android"

$sdk = if ($env:KUANTO_ANDROID_SDK) { $env:KUANTO_ANDROID_SDK } else { Join-Path (Split-Path -Parent $repoRoot) "mobile\android-sdk" }
if (-not (Test-Path -LiteralPath $sdk)) { throw "No se encontró el Android SDK en $sdk (define KUANTO_ANDROID_SDK)" }
$env:ANDROID_HOME = (Resolve-Path -LiteralPath $sdk).Path
if ($env:ANDROID_HOME -match '[^\x00-\x7F]') { throw "La ruta del Android SDK tiene caracteres no ASCII: $env:ANDROID_HOME" }
$env:ANDROID_SDK_ROOT = $env:ANDROID_HOME
# El adb del mismo SDK: dos adb distintos pelean por el puerto 5037.
$env:PATH = (Join-Path $env:ANDROID_HOME "platform-tools") + ";" + $env:PATH

$cacheRoot = if ($env:KUANTO_BUILD_CACHE) { $env:KUANTO_BUILD_CACHE } else { "C:\kuanto-build-cache" }
$gradleHome = Join-Path $cacheRoot "gradle"
New-Item -ItemType Directory -Force -Path $gradleHome | Out-Null
$env:GRADLE_USER_HOME = (Resolve-Path -LiteralPath $gradleHome).Path

if (-not $env:JAVA_HOME) {
  $jbr = "C:\Program Files\Android\Android Studio\jbr"
  if (Test-Path -LiteralPath $jbr) { $env:JAVA_HOME = $jbr }
}

$cmakeDir = Join-Path $env:ANDROID_HOME "cmake\3.31.6"
if (-not (Test-Path -LiteralPath (Join-Path $cmakeDir "bin\ninja.exe"))) {
  throw "Falta CMake 3.31.6 en $cmakeDir. Ver docs/BUILD-ANDROID.md."
}

# prebuild (si hace falta) y local.properties antes de que Gradle arranque.
# prebuild reescribe los scripts android/ios de package.json: se restauran.
$packageJson = Join-Path $repoRoot "package.json"
$packageBackup = [System.IO.File]::ReadAllBytes($packageJson)
Push-Location $repoRoot
try {
  & npx expo prebuild --platform android --no-install
  if ($LASTEXITCODE -ne 0) { throw "expo prebuild falló ($LASTEXITCODE)" }
} finally {
  [System.IO.File]::WriteAllBytes($packageJson, $packageBackup)
}

$sdkDirForGradle = $env:ANDROID_HOME -replace "\\", "/"
$cmakeDirForGradle = $cmakeDir -replace "\\", "/"
@("# Generado por scripts/dev-android.ps1", "sdk.dir=$sdkDirForGradle", "cmake.dir=$cmakeDirForGradle") |
  Set-Content -LiteralPath (Join-Path $androidDir "local.properties") -Encoding ascii

try {
  # expo run:android compila solo la arquitectura del dispositivo conectado,
  # instala por ADB, hace adb reverse y deja Metro corriendo.
  $runArgs = @("expo", "run:android")
  if ($Device) { $runArgs += @("--device", $Device) }
  & npx @runArgs
} finally {
  # El paso anterior puede volver a tocar package.json.
  [System.IO.File]::WriteAllBytes($packageJson, $packageBackup)
  Pop-Location
}
