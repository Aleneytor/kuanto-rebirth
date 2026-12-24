# Kuanto para iOS: guía para completar la primera versión

Escrita el **24 de diciembre de 2026** para quien haga la versión de iPhone. La app ya está
publicada en Android; el mismo código sirve para iOS, pero **nunca se ha compilado ni probado en
un iPhone**. Tu objetivo es que compile, probarla, corregir lo que falle y dejarla lista en
App Store Connect. Los identificadores de AdMob los pondrá Alan (el dueño) al final.

## 1. Qué es y qué hay hecho

Kuanto muestra las tasas del dólar BCV, el euro y el USDT en Venezuela, con calculadora, historial,
gráficos, notificaciones y datos de pago para compartir. Está hecha con Expo SDK 58, React Native
0.88, Expo Router y JavaScript. Las tasas salen de Supabase, y la clave que hay en
`src/constants/config.js` es pública a propósito.

**Estado en Android:** la 3.0.0 (18) está aceptada en Google Play. La 3.0.1 (19) está compilada para
subirla. Trae estos cambios, que iOS también tendrá salvo donde se indica:

- Pantalla de carga e icono nuevos.
- Calculadora: al tocar un monto empieza en 0,00, y si no escribes vuelve el anterior.
- Texto más legible en los botones del modo claro, y tasas que se adaptan a la letra grande.
- Transferencias con validación de documento y cuenta de 20 dígitos.
- Política de privacidad dentro de la app (`src/app/privacy.js`).
- Textos al compartir con enlace corto a Google Play.
- Anuncio nativo debajo de las tasas, además del banner. En iOS falta su identificador.
- Aviso de actualización y Crashlytics: **solo Android**. No hay que portarlos.

**Listo para iOS en el código:**

| Qué | Estado |
|---|---|
| JavaScript | El paquete de iOS se genera sin errores |
| Identificador | `com.aleneytor.app` |
| Icono, pantalla de carga y fuentes | Configurados en `app.json` |
| Notificaciones | Código preparado; falta la clave de Apple |
| Firebase | Excluido de iOS en `package.json` (`expo.autolinking.ios.exclude`). No hace falta `GoogleService-Info.plist` |
| Cifrado | `ITSAppUsesNonExemptEncryption: false` ya declarado |
| iPad | Desactivado (`supportsTablet: false`) |

## 2. Preparar la Mac

- Xcode **26.4 o posterior**, abierto una vez para aceptar la licencia e instalar el simulador.
- Node **22.13 o posterior** y CocoaPods (`brew install cocoapods`).
- Expo SDK 58 admite iOS 16.4 o posterior.

```bash
git clone https://github.com/Aleneytor/kuanto-rebirth.git
cd kuanto-rebirth
git switch -c ios
npm ci
npm run lint
node --test tests/*.test.mjs     # deben pasar las 48
npx expo run:ios                 # compila y abre el simulador
npx expo run:ios --device        # en un iPhone conectado
```

- **Para iOS no necesitas ningún archivo secreto.** `credenciales/` y la clave de firma son solo de
  Android. No ejecutes `expo prebuild` sin `--platform ios`: intentaría generar también Android.
- La carpeta `ios/` se genera sola y no va a Git. No la edites a mano: los cambios nativos van en
  `app.json` o en un config plugin. Añade tu equipo en `ios.appleTeamId` de `app.json` para no
  elegirlo en Xcode cada vez.
- Usa `npx expo install <paquete>` para añadir dependencias. Lee también `AGENTS.md`.
- Expo puede cambiar los scripts `ios` y `android` de `package.json`. No subas ese cambio.
- Trabaja en la rama `ios` y abre un pull request. Para subirla, Alan tiene que darte permiso en GitHub.

## 3. Decidir antes de crear nada en Apple

- [ ] **Con qué cuenta de Apple Developer se publica.** El identificador `com.aleneytor.app` y la clave
      de notificaciones quedan ligados a ese equipo, y su nombre sale como vendedor en la App Store.
      Una app se puede transferir después a otra cuenta, pero es más fácil empezar en la definitiva.
      Acordadlo con Alan.
- [ ] **Acceso a Expo.** El proyecto es de la organización `aoraestudio`. Alan debe invitarte desde
      expo.dev. **No cambies `owner` ni `extra.eas.projectId`**: las notificaciones dependen de ellos.
- [ ] **Permiso de rastreo de Apple (ATT).** Hoy la app no lo pide. Alan decide si se añade (ver el punto 6).

## 4. Lo que falta por hacer

### Compilar y corregir
- [ ] Que compile en simulador y en un iPhone real, y pasar la lista de pruebas del punto 5.
- [ ] Añadir `ios.buildNumber` en `app.json` ("1") y subirlo en cada envío a App Store Connect.
- [ ] Revisar los modos en segundo plano. `expo-background-task` declara `fetch` y `processing`, pero la
      app solo lo usa para cancelar una tarea antigua de Android (`src/services/backgroundTask.js`).
      Apple puede rechazar modos que no se usan, así que conviene quitarlos en iOS.

### Notificaciones
- [ ] Crear la clave de notificaciones (APNs) y asociarla al proyecto de Expo:
      `npx eas-cli@latest build:configure -p ios` y luego `npx eas-cli@latest credentials -p ios`.
      Apple solo deja descargar la clave `.p8` una vez: guárdala fuera del repositorio.
- [ ] Probar en un iPhone real el permiso, los recordatorios de USDT y el aviso de nueva tasa del BCV.
      Este último llega por Expo; el token se guarda en Supabase con la plataforma `ios`. Para una
      prueba usa https://expo.dev/notifications con el token del dispositivo. No envíes nada a todos.

### Enlaces de la tienda
- [ ] Al crear la app en App Store Connect, Apple le asigna un Apple ID numérico. Con él, pon
      `APP_STORE_URL` en `src/constants/config.js`: `https://apps.apple.com/app/id<número>`.
- [ ] `SHARE_URL` (`src/utils/shareTexts.js`) lleva a Google Play también desde el iPhone. En iOS debe
      usar `APP_STORE_URL`. Hazlo antes de enviar: Apple puede rechazar menciones a otras tiendas.
- [ ] **Ajustes → Calificar** (`rateApp` en `src/services/appActions.js`): en iOS pide la reseña dentro de la
      app, y Apple puede no mostrar nada. Con `APP_STORE_URL` puesto, mejor que abra la ficha, como en Android.

### App Store Connect
- [ ] Crear la app, con nombre, descripción, palabras clave, categoría, capturas y edad.
- [ ] **URL pública de la política de privacidad**, obligatoria. La actual está en kuanto.online, que
      vence el 12 de enero de 2027. La nueva página es de Alan (Paso 2 de `CONTINUAR-AQUI.md`).
- [ ] Datos de privacidad de la app. Deben coincidir con `src/app/privacy.js`: AdMob (identificador de
      publicidad, ubicación aproximada, interacciones, diagnóstico) y el token de notificaciones.
      Los datos de pago se quedan en el teléfono. En iOS no hay Crashlytics.
- [ ] Subir una compilación a **TestFlight** y probarla antes de enviarla a revisión.

Para generar esa compilación hay dos caminos:

```bash
# A. Xcode
npx expo prebuild --platform ios
open ios/Kuanto.xcworkspace        # Product > Archive > Distribute App

# B. EAS, en la nube (hay que crear eas.json con build:configure)
npx eas-cli@latest build -p ios --profile production
npx eas-cli@latest submit -p ios
```

## 5. Lista de pruebas en iPhone

- [ ] Abre bien en modo claro y oscuro; la pantalla de carga y el icono se ven correctos.
- [ ] Tasas de hoy y próxima tasa, historial, gráfico, brecha y calendario.
- [ ] Calculadora en los dos sentidos, copiar y compartir.
- [ ] Guardar, editar, compartir y borrar un Pago Móvil y una transferencia. El teclado no tapa campos.
- [ ] Los paneles inferiores (`BottomSheet.js`) abren, se arrastran y cierran sin saltos.
- [ ] Abrir en WhatsApp, con y sin WhatsApp instalado.
- [ ] Exportar a Excel.
- [ ] Notificaciones: aceptar, rechazar, activar y desactivar en Ajustes.
- [ ] Sin conexión: muestra lo guardado y se recupera al volver la red.
- [ ] Letra grande del sistema, y un iPhone pequeño y otro con Dynamic Island.
- [ ] «Modo ligero» **no** debe aparecer en Ajustes: es solo de Android.
- [ ] En desarrollo se ven el banner y el anuncio nativo de prueba de Google.

## 6. AdMob: lo configura Alan

**No publiques la app hasta completar esto.** Hoy, en una compilación de producción, el banner de iOS
usa anuncios de prueba y el anuncio nativo no aparece.

1. [ ] En AdMob, crear la app de **iOS** y dos bloques: uno de banner y uno nativo avanzado.
2. [ ] `app.json` → plugin `react-native-google-mobile-ads` → `iosAppId`: el ID de la app (lleva `~`).
       El actual es el de prueba de Google.
3. [ ] `src/constants/config.js` → `ADMOB_BANNER_IOS` y `ADMOB_NATIVE_IOS`: los ID de los bloques (llevan `/`).
4. [ ] En el mismo plugin, añadir `skAdNetworkItems` con la lista vigente que publica Google.
5. [ ] Si se pide el permiso de rastreo: añadir `userTrackingUsageDescription` en el plugin, instalar
       `expo-tracking-transparency` y pedir el permiso **antes** de iniciar los anuncios (`initAds` en
       `src/components/AdBanner.js`). Declararlo también en los datos de privacidad de Apple.
6. [ ] Si se distribuye en Europa o Reino Unido, AdMob exige un mensaje de consentimiento (UMP) que la
       app no tiene. Excluir esos países o implementarlo.
7. [ ] Volver a compilar: `iosAppId` es configuración nativa y no cambia solo con recargar.

El dueño solo quiere el banner y el anuncio nativo. No añadas anuncios a pantalla completa.

## 7. No tocar sin hablar con Alan

- La versión de Android: `android.versionCode`, `plugins/`, `scripts/` y la firma.
- La lógica de tasas (sección «Lógica preservada» del `README.md`) y la base de datos de Supabase.
- El diseño: el dueño quiere conservar el actual.
- Todo cambio en código compartido afecta también a Android: pasa lint y pruebas antes de subirlo.

## Referencias

- [Versiones que exige Expo SDK 58](https://docs.expo.dev/versions/v58.0.0/)
- [Notificaciones con Expo](https://docs.expo.dev/push-notifications/push-notifications-setup/)
- [Credenciales de iOS en EAS](https://docs.expo.dev/app-signing/app-credentials/)
- [Anuncios en React Native](https://docs.page/invertase/react-native-google-mobile-ads)
