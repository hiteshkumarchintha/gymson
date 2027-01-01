# Gymson handoff

State on 1 January 2027.

## Summary

All five tabs and every flow in the SRS are built: onboarding, food logging, library, recipes, saved
meals, water, weekly analytics, weight, reminders, backup and dataset updates. It has been tested with
automated tests, in a browser and in Expo Go on an Android phone. The first APK was built with Expo's cloud
service (`preview` profile). It has not run on an iPhone.

## Modules

| Module | Screens | Main files |
|---|---|---|
| Onboarding and profile | `onboarding`, `profile-edit`, `(tabs)/profile` | `features/profile`, `domain/targets.ts`, `db/profile-repository.ts` |
| Daily log | `(tabs)/index`, `edit-entry`, `water` | `db/log-repository.ts`, `db/water-repository.ts` |
| Food logging | `log-food` | `features/food`, `db/food-repository.ts` |
| Library | `(tabs)/library`, `food/[id]`, `food-form`, `recipe-form`, `meal-form` | `db/food-repository.ts`, `domain/food-records.ts` |
| Weekly | `(tabs)/weekly` | `domain/weekly.ts` |
| Weight | `(tabs)/weight` | `features/weight`, `domain/weight.ts`, `db/weight-repository.ts` |
| Reminders | `reminders` | `domain/reminders.ts`, `services/notifications.ts`, `services/reminder-sync.ts` |
| Backup | `backup`, first onboarding step | `domain/backup-format.ts`, `db/backup-repository.ts`, `services/backup-file.ts` |
| Food data | `advanced` | `db/dataset-repository.ts`, `services/usda-api.ts`, `services/dataset-updates.ts`, `services/background-updates.ts` |

`features/use-startup.ts` runs food setup, due updates and reminder planning behind the first screen.

## Migrations

| Version | Change |
|---|---|
| 1 | First schema |
| 2 | Adds search, category, source and recipe-yield columns to `foods`; adds `food_recents` and `weight_entries`. Copies `weight_log` into `weight_entries`, which allows several weigh-ins a day. `weight_log` stays in place, unused |

## Checks

| Check | Result |
|---|---|
| `npm run typecheck`, `npm run lint` | Passed |
| `npm test` | 67 tests passed, database tests on real SQLite |
| `npx expo-doctor` | 20 of 20 |
| Android, iOS and web JavaScript bundles | Built |
| Browser at 320, 390 and 1024 px, light and dark | Main flows worked, including live USDA search and an encrypted backup and restore |
| Android phone | Runs in Expo Go; APK built and handed to the owner for testing, no detailed results recorded |
| iPhone, emulator, simulator | **Not tested** |

Only phones can prove these, so test them first: notifications and their permission prompt, camera and
photo picker, sharing and choosing backup files, background updates, and how long the first-launch food
setup takes.

## Known issues and open decisions

1. Some default numbers have no scientific source. See the last table in `NUTRITION_DEFAULTS.md`.
2. Confirm the app ID `com.gymson.app` before sharing an APK. Changing it later makes a separate app.
3. This computer has no Android SDK, so an APK needs Android Studio or a cloud build. See the README.
4. USDA has no record for pesarattu, pongal, uttapam, ragi or jaggery.
5. Online packaged foods are mostly US products. Foods listed per 100 ml are left out, because the app works in grams.
6. `npm audit --omit=dev` reports 7 advisories (5 moderate, 2 high) in indirect dependencies. Do not run
   `npm audit fix --force`: it changes the Expo version.
7. The USDA key entered in the app is stored unencrypted in the local database. It is left out of backups.
8. Expo Go for Android cannot create notification channels ([expo/expo#53907](https://github.com/expo/expo/issues/53907)).
   `services/notifications.ts` ignores that failure in Expo Go only, and reminders use the fallback channel.
9. `.npmrc` sets `legacy-peer-deps=true`, because the lockfile was made with it. Without it `npm ci` fails on Expo's build servers.
   `eas.json` pins Node 24.22.3, the version used in development.

## Lessons

- Load screen data with `useDbQuery`, not `useFocusEffect`, which misses the first focus after onboarding.
- Routes outside a `Stack.Protected` guard become the first screen for new users.
- Browsers may not send USDA's `X-Api-Key` header. The app uses Basic auth, which also keeps the key out of URLs.
- Keep ESLint on version 9. Version 10 crashed with Expo's lint config.

## Next step

Use the APK daily for a week or two and fix what comes up. Before a public release, have a dietitian review
the unsourced defaults and write a privacy policy.
