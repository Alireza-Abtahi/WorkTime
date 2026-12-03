# WorkLedger — Offline Work Time Tracker

WorkLedger is a dark-themed, mobile-first work time tracker built for flexible schedules without automatic lunch break deductions. All data is stored locally on your device (`localStorage` + `IndexedDB`), requires no account or internet connection, and supports CSV export and deduplicated JSON backup/restore.

## Option 1: Install Immediately on Android (Offline PWA)

1. Open the hosted web preview URL in **Chrome on Android**.
2. Tap the **Install App** button inside WorkLedger (or open Chrome's menu `⋮` → **Add to Home screen** / **Install app**).
3. Launch **WorkLedger** from your Android home screen. It runs standalone and works completely offline.

## Option 2: Build an Android APK Automatically on GitHub

This project includes `.github/workflows/build-android-apk.yml`.

1. Create a new repository on GitHub and push all files in this project to the `main` branch.
2. Open the **Actions** tab in your GitHub repository.
3. Wait for the **Build Android APK** workflow to finish (around 2–3 minutes).
4. Download the **WorkLedger-Android-APK** artifact (`app-debug.apk`), transfer it to your phone, and install it.

## Option 3: Local Development & Android Studio Build

```bash
npm install
npm run dev
```

To build locally with Capacitor and Android Studio:

```bash
npm run build
npm install --no-save @capacitor/core @capacitor/cli @capacitor/android
npx cap init "WorkLedger" "app.workledger.tracker" --web-dir dist
npx cap add android
npx cap sync android
npx cap open android
```

Then click **Build → Build Bundle(s) / APK(s) → Build APK(s)** in Android Studio.
