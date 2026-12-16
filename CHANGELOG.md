# WorkLedger — Change History

Every batch of work is logged here so you can always see **how the app got to where it is**.
Entries are ordered newest first. Each one lists what changed and which CI build produced it.

How to read this file:
- **Test APKs** are built from the `dev` branch and published on the
  [`test-backup-fix` release page](https://github.com/Alireza-Abtahi/WorkTime/releases/tag/test-backup-fix).
- **Store-ready APKs** are built from `main` and published on the
  [releases page](https://github.com/Alireza-Abtahi/WorkTime/releases).
- GitHub's own step-by-step history lives in the
  [Commits tab](https://github.com/Alireza-Abtahi/WorkTime/commits/dev).

## Release rule
When you say **"the app is fine"**, two things happen in one go:

1. `dev` is merged into `main`.
2. A version tag (`vX.Y.Z`) is created on `main`, which makes CI build and
   publish a **GitHub Release** with the signed APK attached.

The test lane (`dev`) keeps moving without releases; only approved, tested
builds ever get a release. Version numbers move like this:
- `v2.1.0`, `v2.2.0`… when a wave adds features
- `v2.0.1`, `v2.0.2`… when a wave only fixes things

Releases so far: **v2.0.0** — waves 1–4 · **v2.0.1** — wave 5 fixes.

---

## Wave 6 — Day arrows on the phone

### 6.1 Statistics day arrows were out of place
- On a phone the **previous / next day** buttons wrapped onto their own lines beside the date fields — one above, one below — because that row was allowed to wrap.
- The arrows now sit in the card's title row (the same spot as the week and month arrows), and the three date fields take the full width, so `1405 · Azar · 25` is never squeezed.
- Month names in the picker lost their `09 ·` prefix, which the narrow select used to clip to `Az`.

### 6.2 Arrows now point the right way in Farsi
- In RTL the prev/next buttons swap sides by themselves, but the chevron icons still pointed the left-to-right way.
- They now mirror in Farsi on Statistics, Calendar, the monthly report and the Settings backup row.

---

## Wave 5 — Bug fixes found in testing

Tested on the phone as test build 72, released as **v2.0.1**.

### 5.1 Gregorian dates were showing as Jalali in Farsi
- With the language set to Farsi, the **Gregorian** option still produced Jalali dates (e.g. ۲۴ آذر ۱۴۰۵ instead of ۱۵ دسامبر ۲۰۲۶) — the browser's `fa-IR` locale defaults to the Persian calendar.
- The Gregorian formatters now pin the Gregorian calendar, so the toggle does what it says. Jalali mode keeps its own formatters.

### 5.2 Calendar header said "working days" in English
- The Farsi month header fell back to English because the singular/plural keys were built inside a ternary and the translation check missed them.
- Added both keys, and tightened `scripts/check-i18n.mjs` so keys inside `t(condition ? '…' : '…')` are checked from now on.

### 5.3 Jalali dates now use Persian digits and the Persian comma
- `سهشنبه, 24 آذر 1405` → `سهشنبه، ۲۴ آذر ۱۴۰۵` in the dashboard, calendar, history and statistics.

---

## Wave 4 — Polish: language switch, widgets and updates

### 4.1 Farsi switch now actually switches
- Picking **فارسی** in Settings instantly translated the whole app... except the app shell kept the old language.
- Fixed: the app now shares the same language state as every screen, so the switch flips everything at once (and survives a restart).

### 4.2 Widgets no longer clipped
- The START / END widget was given one row of home-screen space while it needed two, so the buttons were cut off at the bottom.
- Fixed: the widget is now declared as 2 rows tall and can be resized vertically; the buttons always fit.

### 4.3 Controls widget shows today's total
- The START / END widget now shows **Today 3h 20m** above the buttons, so you can read the day's hours without opening the app.

### 4.4 In-app "Check for updates"
- New Settings → **Updates** card showing your current build.
- **Check for updates** asks GitHub for the newest test build; if a newer one exists it offers **Download update**.
- Tapping it opens the download in your browser — install it over the old app and your records stay on the phone.

---

## Wave 3 — Money, language and printing

### 3.5 Persian (Farsi) language, everywhere
- Every screen, button, label, dialog and the printable report can be shown in Farsi.
- Choosing **فارسی** flips the whole layout right-to-left (RTL); English stays the default.
- The choice is saved on the device — you only pick once.
- Jalali month names, weekday names, dates and durations also switch to Farsi.

### 3.4 Printable report checkboxes
- The monthly report now has an "Include in print" row with checkboxes:
  Summary · Income · Side jobs · Daily breakdown.
- Untick any section you don't want on paper (e.g. no income on a shared printout).
- Your checkbox choices are remembered for next time.

### 3.3 Side jobs (separate income)
- New **Side jobs** card on Statistics: date + amount + optional note ("who it was for").
- Monthly total kept completely separate from company pay.
- Side jobs also appear in the monthly report (their own strip, own print checkbox).
- Dollar equivalent shown when a dollar rate is set.

### 3.2 Toman currency + dollar conversion
- Currency now defaults to **تومان** (old `$` default migrated automatically).
- New Settings → Money field: **"1 Dollar = ___ Toman"**.
- When set, income, hourly rate and side jobs show their US-dollar equivalent.
- Setting it to 0 hides all dollar figures.

### 3.1 Income box layout fix
- The "Paid for this month" row no longer overflows its card on narrow phones;
  the input, currency box and real-rate box now stack and wrap cleanly.

### 3.0 Zoom lock
- Pinch-zoom and double-tap zoom are disabled app-wide (`index.html` viewport meta
  plus `touch-action` guard in CSS) so the fixed mobile layout can never be scaled up.

---

## Wave 2 — Settings, goals, features, income (test APK)

- **Settings moved to its own tab** (gear icon); header no longer has a Backup button.
  `BackupExportModal` now holds only backup/report/CSV/JSON/restore/install actions.
- **Income tracking** (Statistics): "Paid for this month" + real hourly rate
  (income ÷ hours actually worked) + overtime worth; shown in the monthly report strip.
- **Work Goals**: daily, weekly (Saturday → Friday) and monthly hour targets, all in Settings.
- **Feature toggles** in Settings: weekly statistics, income tracking, break button,
  live notification, calendar tab, history tab — hide anything you don't use.
- **Widget fix**: widget buttons no longer open the app; they talk to the native layer
  through a queued command receiver (`ClockActionReceiver`).
- **Live notification** permission asked at most once ever.
- **Break/pause** support with paused-from tracking.

## Wave 1 — Backup fix + base app

- Backup/restore fixed for Android: `@capacitor/filesystem@6` writes to
  `Directory.Documents`; PWA still downloads files in the browser.
- Week convention Saturday → Iranian week (Saturday → Friday).
- Permanent release keystore; `dev` = test lane, `main` = release lane;
  versionCode = `10 + CI run number`, dev builds labelled `2.0.0-dev`.

---

*Keystore password is deliberately never stored in this repository.*
