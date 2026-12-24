This is an Expo/React Native mobile application. Prioritize mobile-first patterns, performance, and cross-platform compatibility.

## Expo has changed — do not trust your training data

Expo ships breaking changes every SDK release. APIs you remember are likely renamed, moved, or removed. Before writing any code that touches an Expo, EAS, or React Native API:

1. Read the major version of the `expo` package in `package.json`.
2. Fetch the matching versioned docs: `https://docs.expo.dev/versions/v<major>.0.0/`
3. For anything else, fetch https://docs.expo.dev/llms.txt — an index of all Expo docs with corrections to common LLM misconceptions. Follow its links to the specific page you need; never answer from memory.

## Commands

Use `bunx` instead of `npx` if the project uses bun (`bun.lock` present).

```bash
npx expo install <package>  # ALWAYS use instead of npm/yarn/pnpm/bun add — resolves SDK-compatible versions
npx expo start              # start the dev server
npx expo lint               # lint
npx tsc --noEmit            # typecheck
npx expo-doctor             # diagnose dependency and config issues
npx expo install --fix      # fix incompatible package versions
```

Run lint and typecheck before declaring any task done.

## Navigation & Routing

- Use **Expo Router** for all navigation. Routes live in `src/app/` — every file there is a screen, `_layout.tsx` files define navigators. Keep non-route code (components, hooks, utils) outside `src/app/`.
- Import `Link`, `router`, and `useLocalSearchParams` from `expo-router`.
- Docs: https://docs.expo.dev/router/introduction.md

## Building with EAS

Use EAS to build, sign, and submit the app in the cloud (`eas build`, `eas submit`) and to ship over-the-air updates (`eas update`) — no local Xcode or Android Studio required. Run EAS CLI as `bunx eas-cli <command>` in Bun projects, or `npx eas-cli@latest <command>` otherwise; substitute that for bare `eas` in docs examples.
Docs: https://docs.expo.dev/eas/index.md

## Rules

- If `ios/` and `android/` directories do not exist, they are generated (Continuous Native Generation). Never create or edit them by hand — configure native behavior in `app.json` and config plugins.
- Expo Go only includes its bundled native modules. After adding a library with native code, the app needs a development build: `npx expo run:ios|android` locally, or `eas build --profile development`.
- Prefer recommended Expo modules over third-party libraries, and check your available skills before adding dependencies. Docs: https://docs.expo.dev/versions/latest/index.md

## Kuanto: where we left off

Start every session by reading `docs/CONTINUAR-AQUI.md` (current status and pending work).
For the iOS version, read `docs/IOS.md` first: what is done, what is missing and what not to touch.

## Android release builds (Kuanto)

Before building, signing, or touching `plugins/withKuantoUploadSigning.js` or
`scripts/build-android-local.ps1`, read `docs/BUILD-ANDROID.md`. This Windows
machine's user path contains "é" and the native build has known, already-solved
pitfalls (SDK path, CMake 3.31.6 for long paths, fake-extension images, silent
debug signing). For day-to-day testing use `npm run dev:android` (debug build over ADB + Fast
Refresh); the owner does not want more test APKs. Build release only with
`npm run build:android:apk` (APK) or `npm run build:android:local` (AAB) on Windows,
or their `:linux` variants (`build:android:apk:linux`, `build:android:local:linux`)
on the Linux VM, where day-to-day testing uses `npm run dev:android:linux`. Do not
use `eas build --local` or raw Gradle.
Never copy, move or edit the upload keystore or its passwords without explicit
permission from the owner.
