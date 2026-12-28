export interface AppVersionInfo {
  version: string;
  buildId: string;
  webUpdateMode: 'webview_live';
  minNativeVersionCode: number | null;
  requiresNativeUpdate: boolean;
  serverTime: string;
}

/**
 * Pure check deciding whether a fetched server version differs from the
 * currently loaded client build ID. Never throws on missing/empty strings.
 */
export function hasNewWebBuild(
  initialBuildId: string | null | undefined,
  remote: Pick<AppVersionInfo, 'buildId'> | null | undefined
): boolean {
  if (!initialBuildId || !remote?.buildId) return false;
  return initialBuildId.trim() !== remote.buildId.trim();
}

/**
 * Pure comparison checking if an Android WebView client (optional numeric
 * versionCode query/header) falls below a server-configured minimum APK code.
 */
export function isNativeApkOutdated(
  clientVersionCode: number | null | undefined,
  minNativeVersionCode: number | null | undefined
): boolean {
  if (
    typeof clientVersionCode !== 'number' ||
    !Number.isFinite(clientVersionCode) ||
    typeof minNativeVersionCode !== 'number' ||
    !Number.isFinite(minNativeVersionCode)
  ) {
    return false;
  }
  return clientVersionCode < minNativeVersionCode;
}
