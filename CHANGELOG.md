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

---

## Wave 3 — (in progress) Money, language and printing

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
