export type Language = 'KO' | 'EN';
export type ThemeMode = 'dark' | 'light';
export type ExclusionCategory = 'path' | 'extension' | 'process';
export type InputMode = 'auto' | ExclusionCategory;
export type ActiveView = 'exclusions' | 'security' | 'presets' | 'powershell' | 'activity';

export type MapsReportingLevel = 'Disabled' | 'Basic' | 'Advanced';
export type SampleConsentLevel = 'AlwaysPrompt' | 'SendSafeSamples' | 'NeverSend' | 'SendAllSamples';
export type CloudBlockLevelType = 'Default' | 'High' | 'HighPlus' | 'ZeroTolerance';
export type GuardFeatureState = 'Disabled' | 'Enabled' | 'AuditMode';

export interface ThreatDetectionItem {
  id: string;
  name: string;
  severity?: string;
  time?: string;
  resources?: string[];
  actionSuccess?: boolean;
}

export interface DefenderSecurityConfig {
  status: DefenderStatus;
  disableBehaviorMonitoringPref?: boolean;
  disableIOAVProtectionPref?: boolean;
  mapsReporting: MapsReportingLevel;
  submitSamplesConsent: SampleConsentLevel;
  disableBlockAtFirstSeen: boolean;
  cloudBlockLevel: CloudBlockLevelType;
  notificationsSuppressed: boolean;
  controlledFolderAccess: GuardFeatureState;
  protectedFolders: string[];
  allowedApps: string[];
  puaProtection: GuardFeatureState;
  networkProtection: GuardFeatureState;
  scanAvgCpuLoadFactor: number;
  disableArchiveScanning: boolean;
  disableScriptScanning: boolean;
  disableRemovableDriveScanning: boolean;
  disableScanningMappedNetworkDrives: boolean;
  disableEmailScanning: boolean;
  exclusionIpAddresses: string[];
  signatureLastUpdated?: string;
  quickScanEndTime?: string;
  fullScanEndTime?: string;
  recentThreats: ThreatDetectionItem[];
}

export interface DefenderExclusions {
  paths: string[];
  extensions: string[];
  processes: string[];
}

export interface RunningProcessItem {
  name: string;
  count: number;
  path?: string;
  memoryMb?: number;
}

export interface DefenderStatus {
  realTimeProtectionEnabled: boolean;
  disableRealtimeMonitoringPref?: boolean;
  antivirusEnabled: boolean;
  tamperProtected: boolean;
  behaviorMonitorEnabled?: boolean;
  ioavProtectionEnabled?: boolean;
  serviceStatus?: string;
  engineVersion: string;
  signatureVersion: string;
  lastSynced: string;
}

export interface ActivityLogItem {
  id: string;
  timestamp: string;
  action:
    | 'add'
    | 'bulk_add'
    | 'remove'
    | 'bulk_remove'
    | 'clear_all'
    | 'sync'
    | 'import'
    | 'export'
    | 'preset'
    | 'defender_start'
    | 'defender_stop'
    | 'security_update'
    | 'scan'
    | 'signature_update';
  summary: string;
  detail?: string;
  status: 'success' | 'error';
}

export interface ExclusionPreset {
  id: string;
  name: { KO: string; EN: string };
  category: { KO: string; EN: string };
  description: { KO: string; EN: string };
  paths: string[];
  extensions: string[];
  processes: string[];
}

declare global {
  const __APP_VERSION__: string;
  const __APP_REPO__: string;

  interface Window {
    electron?: {
      runPowerShell: (command: string) => Promise<{ success: boolean; output?: string; error?: string }>;
      saveFile: (data: { filename: string; content: string; folder?: string }) => Promise<{ success: boolean; path?: string; error?: string }>;
      getPath: (name: string) => Promise<string>;
      showOpenDialog: (options: any) => Promise<{ canceled: boolean; filePaths: string[] }>;
      showSaveDialog: (options: any) => Promise<{ canceled: boolean; filePath?: string }>;
      quitApp: () => void;
      executeSystemAction: (action: string, payload?: any) => Promise<{ success: boolean; output?: string; error?: string; commandUsed?: string }>;
      checkIsAdmin?: () => Promise<boolean>;
      restartAsAdmin: () => Promise<{ success: boolean; error?: string }>;
      minimizeApp: () => void;
      maximizeApp: () => void;
      openExternal?: (url: string) => Promise<{ success: boolean; error?: string }>;
      getAppVersion?: () => Promise<string>;
      platform: string;
    };
  }
}
