#!/usr/bin/env bash
# Build de DESARROLLO en el teléfono por ADB, con recarga instantánea (Linux).
# Equivalente de scripts/dev-android.ps1 para Linux/macOS.
#
#   npm run dev:android:linux            # o: bash scripts/dev-android.sh
#   bash scripts/dev-android.sh ELA_LX3  # elegir dispositivo
#
# Compila e instala una build debug solo para la arquitectura del teléfono
# conectado y arranca Metro. Después, cada cambio de JavaScript llega al
# teléfono en segundos (Fast Refresh). Solo hay que volver a ejecutarlo si
# cambian dependencias nativas o app.json. Si ya está instalada y solo cambió
# JavaScript, basta con `npx expo start` con el cable conectado.
#
# Se firma con la clave de debug: no se puede instalar encima de una versión
# release (Play Store o APK firmado). Desinstala esa versión primero.
#
# Rutas (se pueden cambiar con variables de entorno):
#   KUANTO_ANDROID_SDK  (por defecto ~/Android/Sdk)
#   JAVA_HOME           (por defecto ~/.local/opt/jdk21 si existe)
#   Node se toma de ~/.local/opt/node si no está en el PATH.

set -euo pipefail

repo_root="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
device="${1:-}"

sdk="${KUANTO_ANDROID_SDK:-$HOME/Android/Sdk}"
[ -d "$sdk" ] || { echo "No se encontró el Android SDK en $sdk (define KUANTO_ANDROID_SDK)" >&2; exit 1; }
export ANDROID_HOME="$sdk" ANDROID_SDK_ROOT="$sdk"
# El adb del mismo SDK: dos adb distintos pelean por el puerto 5037.
export PATH="$ANDROID_HOME/platform-tools:$PATH"

if [ -z "${JAVA_HOME:-}" ] && [ -d "$HOME/.local/opt/jdk21" ]; then
  export JAVA_HOME="$HOME/.local/opt/jdk21"
fi
[ -n "${JAVA_HOME:-}" ] && export PATH="$JAVA_HOME/bin:$PATH"

if ! command -v node >/dev/null 2>&1 && [ -d "$HOME/.local/opt/node/bin" ]; then
  export PATH="$HOME/.local/opt/node/bin:$PATH"
fi
command -v node >/dev/null 2>&1 || { echo "No se encontró Node.js" >&2; exit 1; }

sdk_cmake_dir="$ANDROID_HOME/cmake/3.31.6"
[ -x "$sdk_cmake_dir/bin/ninja" ] || { echo "Falta CMake 3.31.6 en $sdk_cmake_dir. Ver docs/BUILD-ANDROID.md." >&2; exit 1; }

# Ninja lanza por defecto un compilador C++ por núcleo (+2), y cada uno puede
# usar ~1 GB: en una máquina con poca RAM eso cuelga el equipo. Se usa una copia
# de CMake cuyo ninja limita los trabajos (KUANTO_NATIVE_JOBS, por defecto 3).
native_jobs="${KUANTO_NATIVE_JOBS:-3}"
cmake_dir="${XDG_CACHE_HOME:-$HOME/.cache}/kuanto-cmake-3.31.6"
mkdir -p "$cmake_dir/bin"
for tool in "$sdk_cmake_dir"/bin/*; do
  [ "$(basename "$tool")" = ninja ] || ln -sfn "$tool" "$cmake_dir/bin/$(basename "$tool")"
done
[ -e "$cmake_dir/share" ] || ln -sfn "$sdk_cmake_dir/share" "$cmake_dir/share"
cp "$sdk_cmake_dir/source.properties" "$cmake_dir/source.properties" 2>/dev/null || true
printf '#!/bin/sh\nexec "%s" -j %s "$@"\n' "$sdk_cmake_dir/bin/ninja" "$native_jobs" > "$cmake_dir/bin/ninja"
chmod +x "$cmake_dir/bin/ninja"

[ -f "$repo_root/credenciales/google-services.json" ] || {
  echo "Falta credenciales/google-services.json (Firebase). No está en Git: cópialo desde el respaldo." >&2
  exit 1
}

cd "$repo_root"

# prebuild reescribe los scripts android/ios de package.json: se restauran.
package_backup="$(mktemp)"
cp package.json "$package_backup"
restore_package() { cp "$package_backup" package.json; rm -f "$package_backup"; }
trap restore_package EXIT

npx expo prebuild --platform android --no-install
cp "$package_backup" package.json

printf '# Generado por scripts/dev-android.sh\nsdk.dir=%s\ncmake.dir=%s\n' "$ANDROID_HOME" "$cmake_dir" \
  > android/local.properties

# expo run:android compila solo la arquitectura del dispositivo conectado,
# instala por ADB, hace adb reverse y deja Metro corriendo.
if [ -n "$device" ]; then
  npx expo run:android --device "$device"
else
  npx expo run:android
fi
