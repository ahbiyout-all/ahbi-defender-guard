import { safeStorage } from '@/utils/safeStorage';

export const GITHUB_OWNER = 'AhBiYout-all';
export const GITHUB_REPO: string =
  typeof __APP_REPO__ !== 'undefined' && __APP_REPO__ ? __APP_REPO__ : 'ahbi-defender-guard';
export const GITHUB_REPO_URL = `https://github.com/${GITHUB_OWNER}/${GITHUB_REPO}`;
export const GITHUB_RELEASES_URL = `${GITHUB_REPO_URL}/releases/latest`;
const GITHUB_API_LATEST_URL = `https://api.github.com/repos/${GITHUB_OWNER}/${GITHUB_REPO}/releases/latest`;

export const APP_VERSION: string =
  typeof __APP_VERSION__ !== 'undefined' && __APP_VERSION__ ? __APP_VERSION__ : '1.6.2';

export const DEVELOPER_INFO = {
  developer: 'AhBiYout',
  githubUser: GITHUB_OWNER,
  copyright: 'Copyright © 2026 AhBiYout. All rights reserved.',
  repoUrl: GITHUB_REPO_URL,
  releasesUrl: GITHUB_RELEASES_URL,
  blogUrl: 'https://ahbiyoutvibe.blogspot.com/',
  orgName: '(주)청운정보시스템',
  orgUrl: 'https://www.cisnet.co.kr'
};

const SKIPPED_VERSION_KEY = 'defender_skipped_update_version';

const ALLOWED_EXTERNAL_HOSTS = new Set([
  'github.com',
  'objects.githubusercontent.com',
  'github-releases.githubusercontent.com',
  'ahbiyoutvibe.blogspot.com',
  'cisnet.co.kr',
  'www.cisnet.co.kr'
]);

export function isSafeExternalUrl(rawUrl: string): boolean {
  try {
    const cleaned = String(rawUrl || '').trim();
    if (!cleaned || /[\s\x00-\x1f\x7f]/.test(cleaned)) return false;
    const parsed = new URL(cleaned);
    return (
      parsed.protocol === 'https:' &&
      !parsed.username &&
      !parsed.password &&
      parsed.port === '' &&
      ALLOWED_EXTERNAL_HOSTS.has(parsed.hostname.toLowerCase())
    );
  } catch {
    return false;
  }
}

export function normalizeVersion(ver: string): string {
  return ver.trim().replace(/^v/i, '');
}

export function compareSemver(a: string, b: string): number {
  const cleanA = normalizeVersion(a).split('-')[0].split('.').map((n) => parseInt(n, 10) || 0);
  const cleanB = normalizeVersion(b).split('-')[0].split('.').map((n) => parseInt(n, 10) || 0);
  const maxLen = Math.max(cleanA.length, cleanB.length, 3);
  for (let i = 0; i < maxLen; i += 1) {
    const va = cleanA[i] || 0;
    const vb = cleanB[i] || 0;
    if (va > vb) return 1;
    if (va < vb) return -1;
  }
  return 0;
}

export function getSkippedVersion(): string | null {
  return safeStorage.getItem(SKIPPED_VERSION_KEY);
}

export function setSkippedVersion(version: string): void {
  safeStorage.setItem(SKIPPED_VERSION_KEY, normalizeVersion(version));
}

export interface UpdateCheckResult {
  status: 'update_available' | 'up_to_date' | 'no_releases' | 'error';
  hasUpdate: boolean;
  currentVersion: string;
  latestVersion: string;
  releaseUrl: string;
  downloadUrl: string;
  assetName?: string;
  releaseNotes?: string;
  publishedAt?: string;
  errorMessage?: string;
}

export async function checkForUpdates(
  currentVerOverride?: string,
  runtimeFlavor: 'tauri' | 'electron' | 'web' = 'electron',
  isPortable = false
): Promise<UpdateCheckResult> {
  const currentVersion = normalizeVersion(currentVerOverride || APP_VERSION);

  try {
    const res = await fetch(GITHUB_API_LATEST_URL, {
      headers: {
        Accept: 'application/vnd.github+json'
      },
      cache: 'no-store'
    });

    if (res.status === 404) {
      return {
        status: 'no_releases',
        hasUpdate: false,
        currentVersion,
        latestVersion: currentVersion,
        releaseUrl: GITHUB_RELEASES_URL,
        downloadUrl: GITHUB_RELEASES_URL
      };
    }

    if (!res.ok) {
      return {
        status: 'error',
        hasUpdate: false,
        currentVersion,
        latestVersion: currentVersion,
        releaseUrl: GITHUB_RELEASES_URL,
        downloadUrl: GITHUB_RELEASES_URL,
        errorMessage: `GitHub API HTTP ${res.status}`
      };
    }

    const data = await res.json();
    const rawTag = String(data?.tag_name || data?.name || currentVersion);
    const latestVersion = normalizeVersion(rawTag);

    const releaseUrl =
      typeof data?.html_url === 'string' && isSafeExternalUrl(data.html_url)
        ? data.html_url
        : GITHUB_RELEASES_URL;

    const assets: any[] = Array.isArray(data?.assets) ? data.assets : [];
    const safeExeAssets = assets.filter(
      (a) =>
        typeof a?.name === 'string' &&
        /\.exe$/i.test(a.name) &&
        typeof a?.browser_download_url === 'string' &&
        isSafeExternalUrl(a.browser_download_url)
    );

    const installerAsset =
      runtimeFlavor === 'tauri'
        ? (isPortable ? safeExeAssets.find((a) => /tauri.*portable.*\.exe$/i.test(a.name)) : undefined) ||
          safeExeAssets.find((a) => /tauri.*setup.*\.exe$/i.test(a.name)) ||
          safeExeAssets.find((a) => /x64-setup.*\.exe$/i.test(a.name)) ||
          safeExeAssets.find((a) => /tauri.*\.exe$/i.test(a.name)) ||
          safeExeAssets.find((a) => /setup.*\.exe$/i.test(a.name)) ||
          safeExeAssets[0]
        : (isPortable ? safeExeAssets.find((a) => /portable.*\.exe$/i.test(a.name) && !/tauri/i.test(a.name)) : undefined) ||
          safeExeAssets.find((a) => /setup.*\.exe$/i.test(a.name) && !/tauri/i.test(a.name)) ||
          safeExeAssets.find((a) => /portable.*\.exe$/i.test(a.name) && !/tauri/i.test(a.name)) ||
          safeExeAssets.find((a) => /setup.*\.exe$/i.test(a.name)) ||
          safeExeAssets[0];

    const downloadUrl = installerAsset?.browser_download_url || releaseUrl;
    const hasUpdate = compareSemver(latestVersion, currentVersion) > 0;

    return {
      status: hasUpdate ? 'update_available' : 'up_to_date',
      hasUpdate,
      currentVersion,
      latestVersion,
      releaseUrl,
      downloadUrl,
      assetName: installerAsset?.name,
      releaseNotes: typeof data?.body === 'string' ? data.body.trim() : '',
      publishedAt: typeof data?.published_at === 'string' ? data.published_at : undefined
    };
  } catch (err: any) {
    return {
      status: 'error',
      hasUpdate: false,
      currentVersion,
      latestVersion: currentVersion,
      releaseUrl: GITHUB_RELEASES_URL,
      downloadUrl: GITHUB_RELEASES_URL,
      errorMessage: err?.message || String(err)
    };
  }
}
