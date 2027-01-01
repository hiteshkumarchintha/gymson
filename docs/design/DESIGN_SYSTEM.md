---
name: "Neo-Brutalist Nutrition Tracker"
description: "A high-contrast, tactile Neo-Brutalist design system for a private, offline-first Android nutrition, hydration, and weight tracking application."
---

## Overview

The Neo-Brutalist Nutrition Tracker pairs an expressive, editorial Neo-Brutalist aesthetic with calm, high-clarity nutritional data. Built for gym enthusiasts and everyday individuals tracking calories, macros, hydration, and weight offline on Android, the interface feels like a carefully art-directed fitness tool—never a generic calorie counter or cluttered spreadsheet.

- **Brand Personality:** Direct, trustworthy, tactile, and disciplined.
- **Design Style:** Polished Neo-Brutalism—warm cream canvas, crisp near-black borders, flat solid surfaces, hard-edged offset shadows, bold geometric display figures, and restrained, purposeful accent fills.
- **Core Constraints:** Mobile-first Android (390px baseline), light and dark themes as first-class experiences, zero gradients, zero backdrop blur or glassmorphism, and strict visual distinction between missing data and zero values.

## Colors

The palette anchors on a warm cream canvas (`#FFF8EF`) and near-black ink (`#1D1B16`) in light mode, transitioning to deep warm charcoal (`#15130E`) and soft cream ink (`#E8E2D8`) in dark mode. Vibrant accent containers—lime green, electric orange, soft lavender, sky blue, and warm yellow—carry semantic data roles rather than decorative fills.

- **Primary (Lime):** Primary progress, calorie target completion, and positive actions.
- **Secondary (Orange):** Secondary emphasis, active navigation highlights, and protein/energy callouts.
- **Tertiary (Lavender):** Supporting macronutrient categories (e.g., fat or fiber) and secondary charts.
- **Sky (Blue):** Hydration tracking and water intake controls, visually separated from calorie metrics.
- **Sun (Yellow):** Occasional highlight surfaces, streak/goal callouts, and illustrative-data notices.
- **Error:** Destructive actions, validation errors, and over-target warnings. Never used decoratively.

```yaml
colors:
  accent-lime: "#9EEB25"
  accent-orange: "#FE6A34"
  accent-lavender: "#DACFFF"
  accent-blue: "#C0E8FF"
  accent-yellow: "#FFE264"
  light:
    primary: "#426900"
    on-primary: "#FFFFFF"
    primary-container: "#9EEB25"
    on-primary-container: "#416700"
    secondary: "#AB3500"
    on-secondary: "#FFFFFF"
    secondary-container: "#FE6A34"
    on-secondary-container: "#5D1900"
    tertiary: "#625595"
    on-tertiary: "#FFFFFF"
    tertiary-container: "#DACFFF"
    on-tertiary-container: "#605393"
    error: "#BA1A1A"
    on-error: "#FFFFFF"
    error-container: "#FFDAD6"
    on-error-container: "#93000A"
    background: "#FFF8EF"
    on-background: "#1D1B16"
    surface: "#FFF8EF"
    surface-dim: "#DFD9D0"
    surface-bright: "#FFF8EF"
    surface-container-lowest: "#FFFFFF"
    surface-container-low: "#F9F3E9"
    surface-container: "#F3EDE3"
    surface-container-high: "#EEE7DE"
    surface-container-highest: "#E8E2D8"
    on-surface: "#1D1B16"
    surface-variant: "#DDE6CA"
    on-surface-variant: "#414A35"
    outline: "#1D1B16"
    outline-variant: "#727A63"
    inverse-surface: "#33302A"
    inverse-on-surface: "#F6F0E6"
    inverse-primary: "#90DB08"
    shadow: "#1D1B16"
    scrim: "#000000"
    sky: "#006686"
    on-sky: "#FFFFFF"
    sky-container: "#C0E8FF"
    on-sky-container: "#001E2B"
    sun: "#6F5D00"
    on-sun: "#FFFFFF"
    sun-container: "#FFE264"
    on-sun-container: "#221B00"
  dark:
    primary: "#D7FFA1"
    on-primary: "#203600"
    primary-container: "#9EEB25"
    on-primary-container: "#416700"
    secondary: "#FFB59D"
    on-secondary: "#5D1900"
    secondary-container: "#B83900"
    on-secondary-container: "#FFDDD2"
    tertiary: "#F6EFFF"
    on-tertiary: "#332664"
    tertiary-container: "#DACFFF"
    on-tertiary-container: "#605393"
    error: "#FFB4AB"
    on-error: "#690005"
    error-container: "#93000A"
    on-error-container: "#FFDAD6"
    background: "#15130E"
    on-background: "#E8E2D8"
    surface: "#15130E"
    surface-dim: "#15130E"
    surface-bright: "#3C3932"
    surface-container-lowest: "#100E09"
    surface-container-low: "#1D1B16"
    surface-container: "#221F19"
    surface-container-high: "#2C2A23"
    surface-container-highest: "#37352E"
    on-surface: "#E8E2D8"
    surface-variant: "#414A35"
    on-surface-variant: "#C1CAAF"
    outline: "#E8E2D8"
    outline-variant: "#8B947B"
    inverse-surface: "#E8E2D8"
    inverse-on-surface: "#33302A"
    inverse-primary: "#426900"
    shadow: "#000000"
    scrim: "#000000"
    sky: "#6FD2FF"
    on-sky: "#003547"
    sky-container: "#004D66"
    on-sky-container: "#C0E8FF"
    sun: "#E1C64B"
    on-sun: "#3A3000"
    sun-container: "#534600"
    on-sun-container: "#FFE264"
```

## Typography

A three-role typographic hierarchy pairs **Space Grotesk** for bold, architectural headlines and large calorie/macro figures, **Geist** for crisp, highly legible UI copy and meal lists, and **Space Mono** for tabular gram quantities, millilitre water totals, and nutrient Provenance tags.

- Always apply `tabular-nums` (`font-variant-numeric: tabular-nums`) to nutritional values, calories, gram weights, percentages, and dates.
- Avoid excessive all-caps text; use sentence case for labels and actions.
- On mobile viewports (`390px`), use the `-mobile` counterparts for display and large headline tokens.

```yaml
typography:
  display-lg:
    fontFamily: "Space Grotesk"
    fontSize: 40px
    fontWeight: 700
    lineHeight: 44px
    letterSpacing: -1px
  display-lg-mobile:
    fontFamily: "Space Grotesk"
    fontSize: 32px
    fontWeight: 700
    lineHeight: 36px
    letterSpacing: -0.75px
  headline-lg:
    fontFamily: "Space Grotesk"
    fontSize: 28px
    fontWeight: 700
    lineHeight: 32px
    letterSpacing: -0.5px
  headline-md:
    fontFamily: "Space Grotesk"
    fontSize: 20px
    fontWeight: 700
    lineHeight: 26px
    letterSpacing: -0.25px
  title-md:
    fontFamily: "Space Grotesk"
    fontSize: 16px
    fontWeight: 700
    lineHeight: 22px
    letterSpacing: 0px
  body-lg:
    fontFamily: "Geist"
    fontSize: 16px
    fontWeight: 500
    lineHeight: 24px
    letterSpacing: 0px
  body-md:
    fontFamily: "Geist"
    fontSize: 14px
    fontWeight: 400
    lineHeight: 20px
    letterSpacing: 0px
  label-lg:
    fontFamily: "Geist"
    fontSize: 14px
    fontWeight: 600
    lineHeight: 20px
    letterSpacing: 0.1px
  label-sm:
    fontFamily: "Geist"
    fontSize: 12px
    fontWeight: 600
    lineHeight: 16px
    letterSpacing: 0.2px
  mono-md:
    fontFamily: "Space Mono"
    fontSize: 13px
    fontWeight: 700
    lineHeight: 18px
    letterSpacing: 0px
  mono-sm:
    fontFamily: "Space Mono"
    fontSize: 12px
    fontWeight: 400
    lineHeight: 16px
    letterSpacing: 0px
```

## Layout & Spacing

The application uses a **Fluid Grid** tailored for Android mobile viewports (`390px` baseline) with generous `16px` horizontal page margins, `12px`–`16px` vertical rhythm between cards, and a persistent `72px` bottom navigation bar across the five primary destinations (Daily Nutrition, Weekly Nutrition, Weight Tracker, Food Library, Profile & Settings).

- **Spacing Scale:** Built on a strict `4px` base unit (`4px`, `8px`, `12px`, `16px`, `24px`, `32px`).
- **Touch Targets:** All interactive controls (buttons, meal rows, quick-add water chips, bottom nav items) maintain a minimum `48px` touch height.
- **Safe Areas:** Account for Android status bar top spacing and bottom navigation clearance so content never hides behind persistent chrome.

```yaml
spacing:
  gutter-xs: 4px
  gutter-sm: 8px
  gutter-md: 12px
  gutter-lg: 16px
  gutter-xl: 24px
  section: 32px
  page-margin: 16px
```

## Elevation & Depth

Hierarchy is communicated through **bold 2px solid borders** and **hard-edged offset shadows** (`shadow-[3px_3px_0px_0px_#1D1B16]` on primary cards and CTAs, `shadow-[2px_2px_0px_0px_#1D1B16]` on compact chips and buttons).

- **No soft blur shadows:** Never use diffuse drop shadows or `backdrop-blur`.
- **No gradients:** Surfaces are strictly flat, solid-color fills.
- **Restraint:** Reserve the strongest `4px` or `3px` offset shadows for primary hero metric cards, active buttons, and floating/selected states. Secondary nested rows use clean `1.5px` or `2px` borders without heavy offset shadows to prevent visual clutter.

## Shapes

The shape language balances crisp Neo-Brutalist geometry with approachable, tactile corners. A restrained set of radii prevents arbitrary mixing:

- **`sm` (`4px`):** Small badges, preparation tags (`Raw` / `Cooked`), and progress bar tracks.
- **`DEFAULT` (`8px`):** Buttons, inputs, quick-add chips, and nested meal items.
- **`md` (`12px`):** Primary cards, metric containers, and bottom sheets.
- **`full` (`9999px`):** Pill indicators and circular icon buttons.

```yaml
rounded:
  sm: 4px
  DEFAULT: 8px
  md: 12px
  lg: 16px
  full: 9999px
```

## Motion & Micro-interaction

Interactions feel crisp, mechanical, and immediate—like pressing a physical key. When a button or card is pressed, its hard offset shadow collapses (`translate-x-[2px] translate-y-[2px]`) in `100ms`.

```yaml
motion:
  press-snap:
    duration: 100ms
    delay: 0ms
    timingFunction: cubic-bezier(0.2, 0, 0, 1)
  sheet-enter:
    duration: 220ms
    delay: 0ms
    timingFunction: cubic-bezier(0.2, 0, 0, 1)
  sheet-exit:
    duration: 160ms
    delay: 0ms
    timingFunction: cubic-bezier(0.4, 0, 1, 1)
```

## Voice & Content Strategy

- **Tone:** Calm, factual, and encouraging without hype or guilt. Never shame users for overages or missed days.
- **Capitalisation:** Sentence case for headings, buttons, and meal labels (e.g., "Log food", "Add 250 ml", "Remaining calories").
- **Units & Formatting:** Always display food quantities in grams (`g`) and water in millilitres (`ml`). Support fractional grams where entered.
- **Data Honesty:** Clearly distinguish verified records from user-created records. Missing nutrient values must display `—` or `Unknown`, never `0`. Missing log days must be labeled as unlogged, never `0 kcal`.

## Components

Component implementations live as individual HTML sticker sheet files in
`components/`. Each file contains the canonical, styled HTML components with
`<!-- COMPONENT: name -->` comment markers. Read each file before use.

- **Badge** → `@components/badge.html` — `badge-numeric`, `badge-dot`
- **Button** → `@components/button.html` — `button-primary`, `button-icon`, `button-with-icon`
- **Card** → `@components/card.html` — `card-elevated`, `card-action`, `card-interactive`, `card-interactive-2`
- **Chip** → `@components/chip.html` — `chip-action`, `chip-input`, `chip-with-icon`
- **Typography** → `@components/typography.html` — `typography-display`, `typography-body`, `typography-label`

## Do's and Don'ts

- **Do** give highest visual priority on the Daily Nutrition dashboard to Calories Remaining/Consumed and Protein, Carbs, and Fat.
- **Do** keep Hydration visually distinct from calorie and macro calculations.
- **Do** pair color accents with clear text labels or icons so status is never communicated by color alone.
- **Don't** use gradients, glassmorphism, `backdrop-blur`, or soft diffuse shadows.
- **Don't** include out-of-scope features: no login/account, no cloud sync, no AI food recognition or AI assistant, no workout tracking, no vitamin/mineral tracking, and no PDF/CSV/Excel exports.
