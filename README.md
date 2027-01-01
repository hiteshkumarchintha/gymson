# Gymson

A private, offline-first nutrition, hydration and weight tracker for Android, iOS and web.
Built with Expo SDK 58, React Native, TypeScript and SQLite. No accounts, no server.

- Requirements: [docs/SRS.md](docs/SRS.md)
- Design system and screens: [docs/design](docs/design)
- Sources for default numbers: [docs/NUTRITION_DEFAULTS.md](docs/NUTRITION_DEFAULTS.md)
- Current state and open work: [docs/HANDOFF.md](docs/HANDOFF.md)

The SRS names Kotlin, Compose, Room and WorkManager. This project replaces them with
React Native, `expo-sqlite` and `expo-background-task`. The product requirements are unchanged.

## Run

Tested with Node 24.

```
npm install
npm start
```

Scan the QR code with Expo Go, or press `a` for an Android emulator or `w` for web.

| Command | Purpose |
|---|---|
| `npm test` | Unit and database tests |
| `npm run typecheck` | TypeScript |
| `npm run lint` | ESLint |
| `npx expo-doctor` | Checks dependencies and config |
| `node scripts/build-icons.mjs` | Redraws the app icons |

## USDA API key (optional)

Foods are bundled, so logging works offline without a key. A key only affects the online search
for packaged foods and the weekly update check. Without one the app uses USDA's shared `DEMO_KEY`,
which allows a few requests an hour.

Get a [free key](https://fdc.nal.usda.gov/api-key-signup), then either:

- enter it in the app under Profile → Advanced, which keeps it on that device, or
- copy `.env.example` to `.env.local` and set `EXPO_PUBLIC_USDA_API_KEY`. This value is built into
  the app, so anyone who has the app can read it.

## Structure

| Folder | Contents |
|---|---|
| `src/app` | Routes only (Expo Router) |
| `src/components` | Shared UI |
| `src/features` | UI and state for one area |
| `src/domain` | Pure calculations and file formats, no React or database |
| `src/db` | Migrations and queries |
| `src/services` | USDA API, dataset updates, notifications, backup files |
| `src/data` | Bundled USDA foods (generated) |
| `src/theme` | Design tokens, fonts, light and dark themes |

Files ending in `.web.ts` replace the native version in browsers.

## Database

One SQLite file, `gymson.db`.

- `src/db/migrations.ts` is append-only. `PRAGMA user_version` holds the schema version.
- Every change goes through `write()` in `src/db/write.ts`. It runs changes one at a time in a
  transaction, then tells the open screens to reload.
- `null` means an unknown nutrient and is never treated as 0.
- `food_log` keeps the nutrients from the moment of logging. Food corrections, dataset updates and
  deletions never change past days.

## Food data

All bundled foods come from [USDA FoodData Central](https://fdc.nal.usda.gov/) (CC0, public domain):
Foundation Foods, FNDDS and SR Legacy, 13,588 foods in total. This includes Indian dishes such as
idli, dosa, upma, sambar, dal, biryani and chapati. USDA has no record for pesarattu, pongal, uttapam,
ragi or jaggery, so the app does not offer them. Users can add them as custom foods.
ICMR-NIN data is not included because permission to redistribute it has not been confirmed.

To rebuild `src/data`, download the three JSON files from the
[USDA download page](https://fdc.nal.usda.gov/download-datasets), unzip them, and follow the usage
note at the top of `scripts/build-usda-dataset.mjs`.

The app checks weekly for newer Foundation Foods. It validates the whole download before installing it
in one transaction, and keeps the current foods if anything fails. FNDDS and SR Legacy change only with
app updates.

Online requests contain search words, filters and the API key. No personal data is sent.

## Backup and restore

Profile → Backup & restore writes one `.json` file with all personal data, label photos included.
The API key is left out. An optional password encrypts the contents (scrypt and XChaCha20-Poly1305);
a forgotten password cannot be recovered. A restore checks the whole file first, asks before replacing
data, and changes nothing if any record is invalid. A new install can restore from the first
onboarding step.

Android cloud backup is off. On iOS, the system's own iCloud device backup may include the app's data.

## Build an Android APK

**In the cloud.** Needs a free Expo account. Builds run on Expo's servers, so the source code is uploaded.

```
npx eas-cli@latest login
npx eas-cli@latest build --platform android --profile preview
```

The `preview` profile in `eas.json` produces an installable APK. The first run links the project to your
account and creates a signing key. Keep that key: updates must be signed with the same one.

**On your computer.** Needs Android Studio with the Android SDK, and JDK 17 or later.

```
npx expo run:android --variant release
```

This creates the `android` folder, builds, and installs on a connected device or emulator. The APK is in
`android/app/build/outputs/apk/release`. It is signed with a debug key, so use it for testing only.

## Build for iOS

`npx eas-cli@latest build --platform ios` needs a paid Apple Developer account. On a Mac with Xcode,
`npx expo run:ios` works without one.

Raise `version`, `android.versionCode` and `ios.buildNumber` in `app.json` for each release.

## Deploy the web app

```
npx expo export --platform web
```

Upload `dist` to any static host over HTTPS. Send unknown paths to `index.html`, and serve `.wasm` as
`application/wasm`. `expo-sqlite` also recommends `Cross-Origin-Embedder-Policy: credentialless` and
`Cross-Origin-Opener-Policy: same-origin`.

## Platform limits

- **Web:** `expo-sqlite` is alpha there. Data lives in one browser profile, and clearing site data deletes
  it. Keep the app open in one tab. Reminders and background updates are not available.
- **Reminders:** they are local, and the system may delay them by a few minutes to save battery.
  Missed-meal and summary reminders are planned 14 days ahead and renewed whenever the app opens.
- **Background updates:** the system decides when they run. Opening the app catches up on a missed check.
