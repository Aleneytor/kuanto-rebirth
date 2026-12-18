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
# Rutas y límites de memoria: ver scripts/android-env.sh.

set -euo pipefail

KUANTO_REPO_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
device="${1:-}"
# shellcheck source=android-env.sh
source "$KUANTO_REPO_ROOT/scripts/android-env.sh"

kuanto_android_env
kuanto_prebuild
cd "$KUANTO_REPO_ROOT"

# expo run:android compila solo la arquitectura del dispositivo conectado,
# instala por ADB, hace adb reverse y deja Metro corriendo.
if [ -n "$device" ]; then
  npx expo run:android --device "$device"
else
  npx expo run:android
fi
