/// <reference types="vite/client" />

/** Build-time values injected by CI (see .github/workflows/build-android-apk.yml). */
interface ImportMetaEnv {
  /** GitHub Actions run number of the build that produced this APK. */
  readonly VITE_BUILD_NUMBER?: string;
  /** Human version, e.g. 2.0.0-dev. */
  readonly VITE_APP_VERSION?: string;
}
