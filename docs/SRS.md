# Nutrition Tracker — Software Requirements Specification (SRS)

**Document version:** 1.0 — Requirements Baseline  
**Project type:** Private, non-commercial Android application  
**Distribution:** Direct APK sharing  
**Primary platform:** Android  
**Future platform:** Responsive Web Application  
**Architecture:** Offline-first, local-only  
**Development principle:** Free and open-source technologies only

---

## 1. Project Overview

Build a premium nutrition and calorie-tracking Android application primarily designed for individuals who want to monitor their daily food intake, calories, macronutrients, hydration and body-weight progress.

The application should be particularly useful for gym enthusiasts, while remaining suitable for anyone interested in weight loss, muscle gain, maintenance or body recomposition.

Users should be able to enter the food they consume and its exact quantity in grams. The application should retrieve reliable nutritional composition data, calculate the corresponding nutritional values and update daily and weekly reports automatically.

The application must prioritize nutritional accuracy, authorized data sources, offline functionality and a clean user experience.

### 1.1 Core objectives

1. Track daily calorie consumption.
2. Automatically calculate food nutrition using verified databases.
3. Track protein, carbohydrates, fats, fiber, sugar and saturated fat.
4. Calculate personalized calorie and macronutrient targets.
5. Track daily hydration.
6. Provide weekly nutritional analytics.
7. Maintain complete historical records.
8. Track body weight and weight trends.
9. Support custom foods and recipes.
10. Work without an internet connection using locally stored data.

## 2. Target Users and Distribution

- Private application for approximately 5–10 people.
- Each person installs the same APK independently.
- One personal profile per installation.
- No login, registration or authentication.
- No centralized user accounts.
- No sharing of personal nutrition records.
- No monetization.
- No Play Store publication requirement.

Each installation must maintain independent local records.

## 3. Application Navigation

The initial Android application should have five primary navigation tabs.

### Tab 1 — Daily Nutrition

The main dashboard should display:

- Selected date.
- Daily calorie target.
- Total calories consumed.
- Remaining calories.
- Protein consumption and target.
- Carbohydrate consumption and target.
- Fat consumption and target.
- Fiber consumption.
- Total sugar and available added/free sugar information.
- Saturated fat.
- Water consumption and hydration target.

Calories, protein, carbohydrates and fats must receive the highest visual priority.

#### Food logging

The user should be able to:

1. Search or enter a food name.
2. Select the matching food record.
3. Select raw or cooked preparation where applicable.
4. Enter the exact quantity in grams.
5. Review the available nutritional breakdown.
6. Confirm and save the food entry.

The application must calculate nutritional values automatically.

Food entries must support:
- Breakfast.
- Lunch.
- Dinner.
- Snacks.

Meals should be updated as the user consumes food.

Users must be able to edit and delete entries, copy previous meals, repeat saved meals and quickly add frequently consumed foods.

### Tab 2 — Weekly Nutrition

Display a Monday–Sunday weekly overview with:

- Daily calorie consumption chart.
- Average daily calories versus target.
- Average protein consumption.
- Average carbohydrate consumption.
- Average fat consumption.
- Average fiber consumption.
- Daily macro breakdown.
- Number of days calorie targets were achieved.
- Number of days protein targets were achieved.
- Comparison with the previous week.
- Missing food-log days.

Days without recorded intake must be classified as missing data, not zero-calorie days.

Monthly analytics may be introduced in a future phase.

### Tab 3 — Weight Tracker

Provide:

- Manual body-weight entry.
- Weekly weight recording as the preferred routine.
- Optional additional weight entries.
- Historical weight records.
- Weekly average weight.
- Weekly weight-change chart.
- Target-weight tracking.
- Comparison with previous weeks.

The application should identify meaningful weight trends rather than react to individual fluctuations.

Based on recorded trends, it may suggest adjustments to calorie targets. Such adjustments must require user approval.

### Tab 4 — Food Library

Maintain a searchable local food database containing:

- Frequently consumed foods.
- Previously searched foods.
- Verified nutritional records.
- Raw and cooked variations.
- Saved meals.
- Custom foods.
- Custom recipes.
- Packaged products.

Users must be able to reuse saved foods without repeatedly searching external databases.

### Tab 5 — Profile and Settings

Include:

- Personal profile.
- Fitness objective.
- Current weight.
- Target weight.
- Height.
- Age.
- Sex.
- Activity level.
- Daily calorie target.
- Protein target.
- Carbohydrate target.
- Fat target.
- Fiber target.
- Hydration target.
- Notification preferences.
- Theme preferences.
- Backup and restoration.
- Advanced settings.

## 4. Food and Nutrition Database

### 4.1 Data-source policy

Use only authoritative, legally accessible and appropriately licensed nutritional databases.

Priority:
1. Authorized Indian food-composition datasets.
2. USDA FoodData Central.
3. Other credible datasets only after licensing and source verification.
4. Verified manufacturer nutrition labels.
5. User-created food records with explicitly supplied nutritional information.

No unauthorized scraping, questionable datasets or unclear redistribution permissions.

USDA FoodData Central is a particularly suitable initial source because its data is public domain under CC0.

ICMR-NIN Indian Food Composition Tables should only be incorporated after obtaining the required permissions.

### 4.2 Food calculation

Food records should retain their nutritional composition per 100 g wherever available.

For a consumed quantity:

**Consumed nutrient = Nutrient per 100 g × Consumed weight / 100**

For example, if a verified food record contains 130 kcal per 100 g, consuming 150 g gives 195 kcal.

Apply this calculation independently to every available nutrient.

### 4.3 Raw and cooked foods

Users must be able to select the preparation state.

Examples:
- Rice, raw.
- Rice, cooked.
- Chicken, raw.
- Chicken, cooked.
- Egg, boiled.
- Egg, fried.

The application must not confuse raw and cooked nutritional records.

### 4.4 Indian food priority

Prioritize common Indian and South Indian foods, including:

- Rice.
- Idli.
- Dosa.
- Upma.
- Pesarattu.
- Dal.
- Sambar.
- Chicken curry.
- Biryani.
- Chapati.
- Paneer.
- Curd.
- Vegetables.
- Pulses.
- Millets.

Coverage must be based on actual authorized records, not invented values.

### 4.5 Mixed dishes and recipes

Support two methods:

1. Search for an existing verified prepared-food record.
2. Create a custom recipe using individual ingredients and their quantities.

Recipe nutritional values should be calculated from verified ingredient records and the final recipe yield or weight.

### 4.6 Packaged foods

Support branded products through verified manufacturer nutrition labels.

Users should be able to:
- Enter product information manually.
- Enter available nutritional values.
- Attach a nutrition-label photograph for reference.
- Save the product for future use.

Support nutritional values per 100 g and per serving.

### 4.7 Custom food records

Users may create personal food records when a verified database match is unavailable.

The application should:
- Allow partial nutrient entry.
- Search for a reliable matching food when possible.
- Complete missing values only when a reliable matching record exists.
- Allow additional manufacturer-label values.
- Preserve unknown values as unknown.
- Never interpret missing values as zero.
- Clearly distinguish user-created records internally from verified database records.

### 4.8 Nutrition source information

Store the source, record identifier, dataset version and relevant provenance internally.

Source information does not need to be displayed on the ordinary daily dashboard.

## 5. Nutritional Metrics

The initial release must track:

| Nutrient | Requirement |
|---|---|
| Calories | Mandatory |
| Protein | Mandatory |
| Carbohydrates | Mandatory |
| Total fat | Mandatory |
| Fiber | Mandatory |
| Total sugar | Mandatory where available |
| Added/free sugar | Track separately where data supports it |
| Saturated fat | Mandatory where available |
| Water | Separate hydration tracker |

Vitamin and mineral tracking is not required in the initial release.

## 6. Nutrition Calculation Engine

### 6.1 Personal onboarding inputs

Collect:

1. Age.
2. Sex.
3. Height.
4. Current weight.
5. Activity level.
6. Fitness objective.
7. Target weight.

### 6.2 Activity levels

Provide five options:

- Sedentary.
- Lightly active.
- Moderately active.
- Very active.
- Extremely active.

Provide clear explanations for each option.

### 6.3 Resting energy calculation

Use the Mifflin–St Jeor equation as the initial default method for estimating resting energy expenditure.

Estimate Total Daily Energy Expenditure (TDEE) using an appropriate activity adjustment.

Both values must be labelled as estimates.

### 6.4 Fitness objectives

Support:

- Weight loss.
- Muscle gain.
- Maintenance.
- Body recomposition.

### 6.5 Calorie targets

Use scientifically supported, conservative recommendations.

- Weight loss: moderate calorie deficit.
- Muscle gain: moderate calorie surplus.
- Maintenance: estimated maintenance calories.
- Body recomposition: individualized starting recommendation, generally around maintenance.

Users must be able to customize targets.

Do not recommend aggressive calorie changes.

### 6.6 Protein targets

Calculate recommended protein intake using body weight and the selected fitness objective.

Use established sports-nutrition evidence, with approximately 1.4–2.0 g/kg/day as a research-supported reference range for many exercising adults.

Allow automatic recommendations and manual adjustment.

### 6.7 Carbohydrate and fat targets

Calculation sequence:

1. Establish calorie target.
2. Calculate protein target.
3. Establish a suitable fat target.
4. Allocate remaining calories to carbohydrates.

Use standard energy conversions:

- Protein: 4 kcal/g.
- Carbohydrates: 4 kcal/g.
- Fat: 9 kcal/g.

Allow manual customization while maintaining appropriate validation.

### 6.8 Fiber and sugar

Use authoritative dietary guidance to establish recommended starting targets.

Distinguish naturally occurring sugars from added/free sugars whenever the food data permits.

Do not use arbitrary numerical recommendations or AI-generated nutritional prescriptions.

All default numerical recommendations must have documented scientific references.

## 7. Hydration Tracking

Provide an independent water tracker.

Features:
- Customizable daily water target.
- Water entry in millilitres.
- Quick-add buttons.
- Total water consumed.
- Remaining daily hydration target.
- Daily hydration history.

Hydration must not contribute to calorie calculations.

## 8. Historical Data Management

Maintain complete historical records.

Users should be able to:
- View previous days.
- Review previous weeks.
- Edit historical food entries.
- Delete entries.
- Review historical weight measurements.
- View previous hydration records.

Historical nutritional records must preserve the values used when the food was originally logged.

New database values should apply to future food entries. Historical records must not be silently recalculated.

## 9. Notifications

Provide optional configurable notifications:

- Meal logging reminders.
- Missed meal-log reminders.
- Hydration reminders.
- Weekly weight-recording reminders.
- End-of-day nutrition summaries.

Notifications must be individually configurable and disableable.

## 10. Local Database and Storage

### 10.1 Technology

Use:
- Kotlin.
- Jetpack Compose.
- Room.
- SQLite.
- Android WorkManager.

Follow modern Android architecture practices with separate UI, domain and data responsibilities.

### 10.2 Local storage

All personal information must remain on the device.

Store:
- User profile.
- Food records.
- Nutrition values.
- Daily food logs.
- Meals.
- Custom recipes.
- Weight history.
- Hydration records.
- Nutrition targets.
- Database update metadata.

No cloud database or cloud synchronization in the initial release.

### 10.3 Offline operation

The application must support:

- Adding previously stored foods.
- Recording exact quantities.
- Calculating nutrition from local records.
- Viewing historical data.
- Recording hydration.
- Recording body weight.

New foods requiring external database lookup may be queued until connectivity is available.

### 10.4 Database updates

Check authorized nutritional data sources weekly.

When a newer release is available:

1. Verify source and licensing.
2. Download the update.
3. Validate its structure and contents.
4. Check for duplicate or invalid records.
5. Apply changes transactionally.
6. Preserve historical logs.
7. Record the database version.
8. Report update success or failure.

Use Wi-Fi or mobile data when internet connectivity is available.

If an update fails, retain the existing database.

Android background scheduling is best-effort, so also check for missed updates when the application is opened.

## 11. Backup and Restoration

Include local backup and restore in the initial release.

Requirements:
- Create backup files containing local application data.
- Allow users to save backup files to an accessible device location.
- Restore from a previous backup.
- Validate backup integrity and version compatibility.
- Avoid accidental overwriting without confirmation.
- Protect backup files from unauthorized access.

## 12. Application Security and Privacy

Implement:

- Android application sandboxing.
- Secure local data handling.
- HTTPS for external database downloads.
- Protected backup files.
- No transmission of personal nutrition records.
- No unnecessary third-party analytics.
- No login or registration requirement.

## 13. Software Updates and Distribution

### 13.1 Distribution

Generate a signed Android APK.

The APK should be directly installable and privately shareable.

No Play Store publication is required.

### 13.2 Application updates

Application updates are separate from nutritional database updates.

For a new application release:
- Build a new signed APK.
- Preserve the application signing identity.
- Increment the version.
- Manually distribute the APK.
- Users manually install the updated release.

### 13.3 Nutrition database updates

These must operate independently on every installation according to Section 10.4.

## 14. UI/UX Requirements

I will be attaching the design system, follow those.

Visual requirements:
- Clean typography.
- Minimal clutter.
- Attractive nutrition charts.
- Progress rings and progress indicators.
- Clear nutritional cards.
- Responsive layouts within Android screen sizes.
- Light mode.
- Dark mode.
- English language.

The Daily tab must prioritize calorie consumption, remaining calories, protein, carbohydrates and fats.

## 15. First-Launch Onboarding

On first installation, display:

1. Welcome screen.
2. Age.
3. Sex.
4. Height.
5. Current weight.
6. Activity level.
7. Fitness objective.
8. Target weight.
9. Recommended calorie target.
10. Recommended macro targets.
11. Customizable hydration target.
12. Dashboard.

Users must be able to update their profile and targets later.

## 16. Advanced Developer Settings

Provide a separate advanced settings section.

Display:
- Application version.
- Nutrition database version.
- Last successful database update.
- Next scheduled update.
- Database update status.
- Update failures.
- Local database size.
- Backup and restoration status.

Keep these details separate from normal nutrition-tracking screens.

## 17. Non-Functional Requirements

The application must be:

- Offline-first.
- Reliable.
- Accurate within the limitations of its source data.
- Responsive.
- Battery-conscious.
- Lightweight.
- Maintainable.
- Secure.
- Compatible with supported Android versions.
- Capable of preserving data through application upgrades.

Food calculations must be deterministic and testable.

All nutrient calculations must correctly handle fractional quantities and rounding.

Database updates must not corrupt existing records.

## 18. Technology and Cost Constraints

All technologies and services must be free and open-source wherever applicable.

No mandatory:
- Paid APIs.
- Paid AI models.
- Cloud hosting.
- Paid database services.
- Subscription services.
- Third-party AI assistants.

The application should not depend on paid infrastructure to perform its core functionality.

USDA data can be used under CC0, subject to proper attribution. Other data sources must pass an explicit licensing review.

## 19. Explicitly Excluded from Initial Release

- iOS application.
- Cloud synchronization.
- Multiple profiles on one device.
- Login and registration.
- Workout tracking.
- AI food recognition or AI nutrition assistant.
- AI-generated nutritional values.
- Vitamin and mineral tracking.
- PDF, CSV and Excel nutrition-report exports.
- Play Store publication.
- Monetization.

## 20. Future Enhancements

Potential future phases:

- Responsive web application.
- Optional cloud synchronization.
- Additional nutritional databases.
- More advanced nutrition analytics.
- Monthly and yearly reports.
- Optional AI-assisted food entry, restricted to verified data.
- Expanded recipe management.

## 21. Acceptance Criteria

The first release is considered functionally complete when:

1. Users can complete onboarding without registration.
2. Calorie and macro targets are calculated using documented methods.
3. Users can log foods using exact gram quantities.
4. Raw and cooked food variations are supported.
5. Nutrition values are retrieved from approved sources.
6. Unknown nutritional values are never fabricated.
7. Custom foods and recipes can be saved.
8. Daily calories and macros update correctly.
9. Weekly averages and comparisons are correct.
10. Fiber and hydration are tracked.
11. Historical records remain intact.
12. Weekly weight tracking works.
13. The application works offline.
14. Authorized database updates are validated and safely applied.
15. Backup and restoration work.
16. No personal nutrition records are transmitted to a server.
17. A signed APK can be installed and privately distributed.
18. The application works without paid services.

## 22. Authoritative Research References

- Mifflin–St Jeor original research: https://pubmed.ncbi.nlm.nih.gov/2305711/
- ISSN Position Stand — Protein and Exercise: https://link.springer.com/article/10.1186/s12970-017-0177-8
- WHO Healthy Diet: https://www.who.int/news-room/fact-sheets/detail/healthy-diet
- USDA FoodData Central: https://fdc.nal.usda.gov/
- USDA API documentation: https://fdc.nal.usda.gov/api-guide/
- Android Architecture Recommendations: https://developer.android.com/topic/architecture/recommendations
- Android WorkManager: https://developer.android.com/develop/background-work/background-tasks/persistent

---

**End of Requirements Baseline — Version 1.0**

This document records the agreed product scope. Exact nutritional defaults, permitted Indian food datasets, supported Android version range and detailed technical implementation must be validated before development begins.