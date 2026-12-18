/**
 * Firma de subida de Google Play para com.aleneytor.app.
 *
 * android/ se regenera en cada prebuild (CNG), así que la firma no puede
 * escribirse a mano en build.gradle: este plugin la vuelve a aplicar siempre.
 *
 * Las credenciales NO viven en el repo. Gradle las lee como propiedades:
 *   KUANTO_UPLOAD_STORE_FILE, KUANTO_UPLOAD_KEY_ALIAS,
 *   KUANTO_UPLOAD_STORE_PASSWORD, KUANTO_UPLOAD_KEY_PASSWORD
 * definidas en C:\kuanto-build-cache\gradle\gradle.properties (Windows) o en
 * ~/kuanto-build-cache/gradle/gradle.properties (Linux). scripts/build-android-local.ps1
 * apunta GRADLE_USER_HOME a esa carpeta; scripts/build-android-local.sh las pasa
 * como variables ORG_GRADLE_PROJECT_*.
 *
 * Si faltan, las builds de depuración siguen funcionando, pero cualquier tarea
 * release falla con un error claro: nunca se produce un AAB firmado con la
 * clave de debug, que Google Play rechazaría.
 */
const { withAppBuildGradle } = require('expo/config-plugins');

const MARKER = '// @kuanto-upload-signing';

const SIGNING_CHECK = `${MARKER}
def kuantoUploadKeys = [
    "KUANTO_UPLOAD_STORE_FILE",
    "KUANTO_UPLOAD_KEY_ALIAS",
    "KUANTO_UPLOAD_STORE_PASSWORD",
    "KUANTO_UPLOAD_KEY_PASSWORD"
]
def hasKuantoUploadSigning = kuantoUploadKeys.every { key -> project.hasProperty(key) && project.property(key).toString().trim() }

gradle.taskGraph.whenReady { graph ->
    def releaseTask = graph.allTasks.find { it.project == project && it.name ==~ /(bundle|assemble|package|install)Release/ }
    if (releaseTask == null) return
    if (!hasKuantoUploadSigning) {
        throw new GradleException("Build release sin firma de subida de Kuanto. Faltan las propiedades " + kuantoUploadKeys.join(", ") + ". Usa scripts/build-android-local.ps1 (Windows) o scripts/build-android-local.sh (Linux).")
    }
    if (!file(project.property("KUANTO_UPLOAD_STORE_FILE")).isFile()) {
        throw new GradleException("No existe el keystore de subida: " + project.property("KUANTO_UPLOAD_STORE_FILE"))
    }
}
`;

const RELEASE_SIGNING_CONFIG = `
        release {
            if (hasKuantoUploadSigning) {
                storeFile file(project.property("KUANTO_UPLOAD_STORE_FILE"))
                storePassword project.property("KUANTO_UPLOAD_STORE_PASSWORD")
                keyAlias project.property("KUANTO_UPLOAD_KEY_ALIAS")
                keyPassword project.property("KUANTO_UPLOAD_KEY_PASSWORD")
            }
        }`;

function replaceOnce(source, pattern, replacement, what) {
  if (!pattern.test(source)) {
    throw new Error(`[withKuantoUploadSigning] No se encontró ${what} en android/app/build.gradle. La plantilla de Expo cambió: revisa el plugin.`);
  }
  return source.replace(pattern, replacement);
}

function applySigning(gradle) {
  if (gradle.includes(MARKER)) return gradle;

  let result = replaceOnce(
    gradle,
    /^(def projectRoot = .*\n)/m,
    `$1\n${SIGNING_CHECK}`,
    'la línea "def projectRoot"',
  );
  // Configuración release justo después del bloque debug de signingConfigs.
  result = replaceOnce(
    result,
    /(signingConfigs \{\s*\n\s*debug \{[^}]*\})/,
    `$1${RELEASE_SIGNING_CONFIG}`,
    'el bloque signingConfigs.debug',
  );
  // El buildType release deja de usar la clave de debug.
  result = replaceOnce(
    result,
    /(buildTypes \{[\s\S]*?release \{[\s\S]*?)signingConfig signingConfigs\.debug/,
    '$1signingConfig hasKuantoUploadSigning ? signingConfigs.release : signingConfigs.debug',
    'el signingConfig del buildType release',
  );
  return result;
}

module.exports = function withKuantoUploadSigning(config) {
  return withAppBuildGradle(config, (mod) => {
    if (mod.modResults.language !== 'groovy') {
      throw new Error('[withKuantoUploadSigning] Solo se admite build.gradle en Groovy.');
    }
    mod.modResults.contents = applySigning(mod.modResults.contents);
    return mod;
  });
};

module.exports.applySigning = applySigning;
