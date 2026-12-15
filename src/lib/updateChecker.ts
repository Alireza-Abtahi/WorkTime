/**
 * In-app update check.
 *
 * The APK is not distributed through an app store, so the app asks GitHub for
 * the newest test build. CI publishes every `dev` build to one fixed release
 * (`test-backup-fix`) and stamps the build number into the web bundle, so the
 * comparison is just "is the published build number newer than mine?".
 *
 * Nothing here touches the user's data — it only reads a public release.
 */

const REPO = 'Alireza-Abtahi/WorkTime';
const RELEASE_TAG = 'test-backup-fix';
const RELEASES_URL = `https://api.github.com/repos/${REPO}/releases/tags/${RELEASE_TAG}`;

export interface UpdateInfo {
  /** CI run number that produced the published APK. */
  build: number;
  /** Human version, e.g. 2.0.0-dev. */
  version: string;
  /** Direct APK download URL. */
  downloadUrl: string;
  /** Release publish time, ISO 8601 (may be empty). */
  publishedAt: string;
}

export type UpdateCheckResult =
  | { status: 'available'; latest: UpdateInfo; currentBuild: number }
  | { status: 'current'; latest: UpdateInfo; currentBuild: number }
  | { status: 'unknown'; currentBuild: number };

/** The build number baked in at `npm run build` time by CI (0 outside CI). */
export function getCurrentBuild(): number {
  const raw = import.meta.env.VITE_BUILD_NUMBER;
  const n = Number(raw);
  return Number.isFinite(n) && n > 0 ? Math.floor(n) : 0;
}

/** The version string baked in at build time (falls back to package version). */
export function getCurrentVersion(): string {
  const raw = import.meta.env.VITE_APP_VERSION;
  return typeof raw === 'string' && raw.trim() ? raw.trim() : '2.0.1-dev';
}

function readField(body: string, key: string): string | null {
  const match = new RegExp(`^\\s*${key}\\s*=\\s*(\\S+)`, 'im').exec(body || '');
  return match ? match[1].trim() : null;
}

/**
 * Asks GitHub for the newest published build and compares it with this one.
 * Throws a readable Error when the network or GitHub is unreachable.
 */
export async function checkForUpdate(): Promise<UpdateCheckResult> {
  const currentBuild = getCurrentBuild();

  const response = await fetch(RELEASES_URL, {
    headers: {
      Accept: 'application/vnd.github+json',
      'X-GitHub-Api-Version': '2022-11-28',
    },
  });

  if (!response.ok) {
    throw new Error(`GitHub responded ${response.status}`);
  }

  const release = (await response.json()) as {
    body?: string;
    name?: string;
    tag_name?: string;
    published_at?: string;
    assets?: Array<{
      name: string;
      browser_download_url: string;
      updated_at?: string;
    }>;
  };

  const assets = release.assets ?? [];
  const apk =
    assets.find((a) => a.name === 'WorkLedger.apk') ??
    assets
      .filter((a) => a.name.toLowerCase().endsWith('.apk'))
      .sort((a, b) => (b.updated_at ?? '').localeCompare(a.updated_at ?? ''))[0];

  const build = Number(readField(release.body ?? '', 'build'));

  // Without an APK or a build number there is nothing usable to offer.
  if (!apk || !Number.isFinite(build) || build <= 0) {
    return { status: 'unknown', currentBuild };
  }

  const version =
    readField(release.body ?? '', 'version') ?? release.name ?? release.tag_name ?? '';
  const latest: UpdateInfo = {
    build: Math.floor(build),
    version,
    downloadUrl: apk.browser_download_url,
    publishedAt: release.published_at ?? '',
  };

  // A build installed outside CI (browser preview, AI Studio) has no number;
  // in that case just report what is published instead of nagging.
  const status = currentBuild > 0 && latest.build > currentBuild ? 'available' : 'current';

  return { status, latest, currentBuild };
}
