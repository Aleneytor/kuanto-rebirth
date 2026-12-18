#!/usr/bin/env bash
# Build Android release de Kuanto, firmado con la clave de subida (Linux).
# Equivalente de scripts/build-android-local.ps1.
#
#   npm run build:android:local:linux   -> AAB para subir a Google Play (4 arquitecturas)
#   npm run build:android:apk:linux     -> APK de prueba, solo arm64-v8a
#   bash scripts/build-android-local.sh --apk --arch "arm64-v8a,x86_64"
#
# Guía completa y problemas conocidos: docs/BUILD-ANDROID.md
#
# Firma: lee KUANTO_UPLOAD_* de ~/kuanto-build-cache/gradle/gradle.properties
# (otra carpeta con KUANTO_BUILD_CACHE) y se las pasa a Gradle como variables
# ORG_GRADLE_PROJECT_*: no aparecen en la lista de procesos. A diferencia del
# script de Windows, GRADLE_USER_HOME no cambia, para conservar la caché de
# ~/.gradle y sus límites de memoria.
#
# Al terminar comprueba que el archivo quedó firmado con la clave de subida
# registrada en Google Play (si no, falla) y guarda una copia junto con el
# mapa de código JS en ~/kuanto-build-cache/releases/.

set -euo pipefail

# Huella pública (no secreta) de credenciales/kuanto-upload-cert.pem.
EXPECTED_SHA256="12:37:A6:96:2E:B4:20:30:B1:62:0D:AB:42:3E:17:FF:CB:86:69:9F:42:44:F2:CE:86:52:DF:E6:F2:2C:88:17"

KUANTO_REPO_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
# shellcheck source=android-env.sh
source "$KUANTO_REPO_ROOT/scripts/android-env.sh"

apk=false
# Solo aplica al APK de prueba. El AAB lleva siempre todas las arquitecturas.
architectures="arm64-v8a"
while [ $# -gt 0 ]; do
  case "$1" in
    --apk) apk=true ;;
    --arch) shift; architectures="${1:?Falta la lista de arquitecturas}" ;;
    *) kuanto_fail "Opción desconocida: $1 (usa --apk y --arch)" ;;
  esac
  shift
done

# ── Firma ────────────────────────────────────────────────────────────
cache_root="${KUANTO_BUILD_CACHE:-$HOME/kuanto-build-cache}"
signing_props="$cache_root/gradle/gradle.properties"
[ -f "$signing_props" ] || kuanto_fail "No se encontraron las propiedades de firma en $signing_props. Ver docs/BUILD-ANDROID.md."

# Solo las cuatro claves de firma; el resto del archivo se ignora.
while IFS= read -r line || [ -n "$line" ]; do
  line="${line%$'\r'}"
  case "$line" in
    KUANTO_UPLOAD_STORE_FILE=*|KUANTO_UPLOAD_KEY_ALIAS=*|KUANTO_UPLOAD_STORE_PASSWORD=*|KUANTO_UPLOAD_KEY_PASSWORD=*)
      export "ORG_GRADLE_PROJECT_${line%%=*}=${line#*=}" ;;
  esac
done < "$signing_props"
for key in KUANTO_UPLOAD_STORE_FILE KUANTO_UPLOAD_KEY_ALIAS KUANTO_UPLOAD_STORE_PASSWORD KUANTO_UPLOAD_KEY_PASSWORD; do
  var="ORG_GRADLE_PROJECT_$key"
  [ -n "${!var:-}" ] || kuanto_fail "Falta $key en $signing_props"
done
[ -f "$ORG_GRADLE_PROJECT_KUANTO_UPLOAD_STORE_FILE" ] ||
  kuanto_fail "No existe el keystore de subida: $ORG_GRADLE_PROJECT_KUANTO_UPLOAD_STORE_FILE"

kuanto_android_env
export NODE_ENV=production

# ── 1) Regenerar android/ desde app.json y los config plugins ─────────
kuanto_prebuild
android_dir="$KUANTO_REPO_ROOT/android"
grep -q "@kuanto-upload-signing" "$android_dir/app/build.gradle" ||
  kuanto_fail "build.gradle no contiene la firma de Kuanto: revisa plugins/withKuantoUploadSigning.js"
# R8 rompe WorkManager al arrancar (ver plugins/withDisableReleaseMinify.js).
grep -q "^android.enableMinifyInReleaseBuilds=false" "$android_dir/gradle.properties" ||
  kuanto_fail "La minificación R8 sigue activa: revisa plugins/withDisableReleaseMinify.js"

# ── 2) Compilar ──────────────────────────────────────────────────────
if $apk; then
  task=":app:assembleRelease"
  output="$android_dir/app/build/outputs/apk/release/app-release.apk"
  gradle_args=("-PreactNativeArchitectures=$architectures")
  echo "APK de prueba para: $architectures"
else
  task=":app:bundleRelease"
  output="$android_dir/app/build/outputs/bundle/release/app-release.aab"
  gradle_args=()
fi
# No verificar por error un archivo de una build anterior.
rm -f "$output"
(cd "$android_dir" && ./gradlew "$task" --no-daemon --console plain "${gradle_args[@]}") ||
  kuanto_fail "Gradle $task falló"
[ -f "$output" ] || kuanto_fail "No se generó $output"

# ── 3) Verificar la firma ────────────────────────────────────────────
if $apk; then
  # El APK se firma con el esquema v2/v3 (sin firma JAR): keytool no lo lee.
  build_tools="$(ls -d "$ANDROID_HOME"/build-tools/*/ | sort -V | tail -1)"
  cert_info="$("$build_tools/apksigner" verify --print-certs "$output" 2>&1)" ||
    kuanto_fail "apksigner no pudo verificar el APK:
$cert_info"
  expected_digest="$(echo "$EXPECTED_SHA256" | tr -d ':' | tr 'A-F' 'a-f')"
  grep -q "SHA-256 digest: $expected_digest" <<<"$cert_info" ||
    kuanto_fail "El APK NO está firmado con la clave de subida de Kuanto.
$cert_info"
  label="APK"
else
  cert_info="$(keytool -printcert -jarfile "$output" 2>&1)" || true
  grep -qF "$EXPECTED_SHA256" <<<"$cert_info" ||
    kuanto_fail "El AAB NO está firmado con la clave de subida de Kuanto. No lo subas a Play Console.
$cert_info"
  label="AAB"
fi

# ── 4) Guardar una copia con el mapa de código JS ────────────────────
# Crashlytics muestra las trazas JS minificadas: el mapa permite leerlas.
version="$(cd "$KUANTO_REPO_ROOT" && node -p "const a=require('./app.json').expo; a.version+'-'+a.android.versionCode")"
archive="$cache_root/releases/$version-$(date +%Y%m%d-%H%M)"
mkdir -p "$archive"
cp "$output" "$archive/"
sourcemap="$android_dir/app/build/generated/sourcemaps/react/release/index.android.bundle.map"
if [ -f "$sourcemap" ]; then
  cp "$sourcemap" "$archive/"
else
  echo "AVISO: no se encontró el mapa de código JS en $sourcemap" >&2
fi

echo
echo "OK: $label firmado con la clave de subida de Kuanto."
echo "$output"
echo "Copia y mapa de código: $archive"
