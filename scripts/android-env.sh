# Entorno compartido de los scripts Android de Kuanto en Linux.
# Se carga con `source` desde dev-android.sh y build-android-local.sh.
#
# Rutas (se pueden cambiar con variables de entorno):
#   KUANTO_ANDROID_SDK  (por defecto ~/Android/Sdk)
#   JAVA_HOME           (por defecto ~/.local/opt/jdk21 si existe)
#   KUANTO_NATIVE_JOBS  compiladores C++ en paralelo (por defecto 3)
#   Node se toma de ~/.local/opt/node si no está en el PATH.

kuanto_fail() { echo "ERROR: $*" >&2; exit 1; }

# SDK, JDK, Node y CMake 3.31.6 con ninja limitado. Deja KUANTO_CMAKE_DIR listo.
kuanto_android_env() {
  local sdk="${KUANTO_ANDROID_SDK:-$HOME/Android/Sdk}"
  [ -d "$sdk" ] || kuanto_fail "No se encontró el Android SDK en $sdk (define KUANTO_ANDROID_SDK)"
  export ANDROID_HOME="$sdk" ANDROID_SDK_ROOT="$sdk"
  # El adb del mismo SDK: dos adb distintos pelean por el puerto 5037.
  export PATH="$ANDROID_HOME/platform-tools:$PATH"

  if [ -z "${JAVA_HOME:-}" ] && [ -d "$HOME/.local/opt/jdk21" ]; then
    export JAVA_HOME="$HOME/.local/opt/jdk21"
  fi
  if [ -n "${JAVA_HOME:-}" ]; then export PATH="$JAVA_HOME/bin:$PATH"; fi

  if ! command -v node >/dev/null 2>&1 && [ -d "$HOME/.local/opt/node/bin" ]; then
    export PATH="$HOME/.local/opt/node/bin:$PATH"
  fi
  command -v node >/dev/null 2>&1 || kuanto_fail "No se encontró Node.js"

  local sdk_cmake_dir="$ANDROID_HOME/cmake/3.31.6"
  [ -x "$sdk_cmake_dir/bin/ninja" ] || kuanto_fail "Falta CMake 3.31.6 en $sdk_cmake_dir. Ver docs/BUILD-ANDROID.md."

  # Ninja lanza por defecto un compilador C++ por núcleo (+2), y cada uno puede
  # usar ~1 GB: en una máquina con poca RAM eso cuelga el equipo. Se usa una
  # copia de CMake cuyo ninja limita los trabajos.
  local jobs="${KUANTO_NATIVE_JOBS:-3}"
  KUANTO_CMAKE_DIR="${XDG_CACHE_HOME:-$HOME/.cache}/kuanto-cmake-3.31.6"
  mkdir -p "$KUANTO_CMAKE_DIR/bin"
  local tool
  for tool in "$sdk_cmake_dir"/bin/*; do
    [ "$(basename "$tool")" = ninja ] || ln -sfn "$tool" "$KUANTO_CMAKE_DIR/bin/$(basename "$tool")"
  done
  [ -e "$KUANTO_CMAKE_DIR/share" ] || ln -sfn "$sdk_cmake_dir/share" "$KUANTO_CMAKE_DIR/share"
  cp "$sdk_cmake_dir/source.properties" "$KUANTO_CMAKE_DIR/source.properties" 2>/dev/null || true
  printf '#!/bin/sh\nexec "%s" -j %s "$@"\n' "$sdk_cmake_dir/bin/ninja" "$jobs" > "$KUANTO_CMAKE_DIR/bin/ninja"
  chmod +x "$KUANTO_CMAKE_DIR/bin/ninja"

  [ -f "$KUANTO_REPO_ROOT/credenciales/google-services.json" ] ||
    kuanto_fail "Falta credenciales/google-services.json (Firebase). No está en Git: cópialo desde el respaldo."
}

# Regenera android/ con los config plugins y escribe local.properties.
# prebuild reescribe los scripts android/ios de package.json: se restauran.
kuanto_prebuild() {
  local backup
  backup="$(mktemp)"
  cp "$KUANTO_REPO_ROOT/package.json" "$backup"
  if ! (cd "$KUANTO_REPO_ROOT" && npx expo prebuild --platform android --no-install); then
    cp "$backup" "$KUANTO_REPO_ROOT/package.json"; rm -f "$backup"
    kuanto_fail "expo prebuild falló"
  fi
  cp "$backup" "$KUANTO_REPO_ROOT/package.json"; rm -f "$backup"

  printf '# Generado por scripts/android-env.sh\nsdk.dir=%s\ncmake.dir=%s\n' "$ANDROID_HOME" "$KUANTO_CMAKE_DIR" \
    > "$KUANTO_REPO_ROOT/android/local.properties"
}
