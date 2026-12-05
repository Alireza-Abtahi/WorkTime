# WorkLedger v2 — Offline Work Time Tracker

WorkLedger is a dark-themed, mobile-first work time tracker with entrance/exit timestamp logging (no background timer), full **Gregorian** and **Persian (Jalali / Solar Hijri)** calendar support, and zero automatic lunch break deductions. All data is stored locally on your device (`localStorage` + `IndexedDB`), works completely offline, and supports CSV export and deduplicated JSON backup/restore.

## Option 1: Install Immediately on Android (Offline PWA)

1. Open the hosted web preview URL in **Chrome on Android**.
2. Tap the **Install App** button inside WorkLedger (or open Chrome's menu `⋮` → **Add to Home screen** / **Install app**).
3. Launch **WorkLedger** from your Android home screen. It runs standalone and works completely offline.

## Option 2: Publish v2 & Build the Android APK on GitHub

This project includes `.github/workflows/build-android-apk.yml` configured for **v2 (`2.0.0`)**.

1. Push the updated project files to your GitHub repository (`main` branch).
2. Create and push the `v2` (or `v2.0.0`) tag:
   ```bash
   git add .
   git commit -m "Release v2: Jalali (Solar Hijri) calendar support"
   git tag v2.0.0
   git push origin main --tags
   ```
3. GitHub Actions will build **WorkLedger-v2-Android-APK** (`WorkLedger.apk`) with an auto-incrementing `versionCode` and attach it to the GitHub Release when tagged.

### Seamless In-Place Android Updates (Optional Signing Secrets)

To ensure every future APK update installs directly over the previous version without uninstalling (even months apart), add these **Repository Secrets** in GitHub (**Settings → Secrets and variables → Actions**):

1. Generate a keystore once (on PC, Mac, Linux, or Termux):
   ```bash
   keytool -genkey -v -keystore workledger-release.jks -keyalg RSA -keysize 2048 -validity 10000 -alias workledger
   base64 -w 0 workledger-release.jks   # on macOS: base64 -i workledger-release.jks
   ```
2. Add these 4 GitHub Repository Secrets:
   - `ANDROID_KEYSTORE_BASE64` — the base64 string from above
   - `ANDROID_KEYSTORE_PASSWORD` — your keystore password
   - `ANDROID_KEY_ALIAS` — `workledger`
   - `ANDROID_KEY_PASSWORD` — your key password

If these secrets are not set, the workflow automatically caches the debug keystore between builds for short-term updates.


## Option 3: Local Development & Android Studio Build

```bash
npm install
npm run dev
```

To build locally with Capacitor and Android Studio:

```bash
npm run build
npm install --no-save @capacitor/core@^6.1.2 @capacitor/cli@^6.1.2 @capacitor/android@^6.1.2
npx cap add android
npx cap sync android
npx cap open android
```

Then click **Build → Build Bundle(s) / APK(s) → Build APK(s)** in Android Studio.
