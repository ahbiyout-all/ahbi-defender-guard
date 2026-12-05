import {
  CloudBlockLevelType,
  DefenderExclusions,
  DefenderSecurityConfig,
  DefenderStatus,
  GuardFeatureState,
  MapsReportingLevel,
  RunningProcessItem,
  SampleConsentLevel,
  ThreatDetectionItem
} from '@/types';
import { isSafeExternalUrl } from './updaterService';
import { getPowerShellCommandForAction } from './powerShellCommands';
import { safeStorage } from '@/utils/safeStorage';
import { isValidIpOrCidr } from '@/utils/security';
import { WinpeDialog } from '@/lib/winpeDialog';

const STORAGE_KEY = 'mock_defender_exclusions';

const isTauri = () => {
  return typeof window !== 'undefined' && (window as any).__TAURI_INTERNALS__ !== undefined;
};

const invoke = async <T = unknown>(cmd: string, args?: any): Promise<T> => {
  if (!isTauri()) {
    return Promise.resolve({} as T);
  }
  const { invoke: tauriInvoke } = await import('@tauri-apps/api/core');
  return await tauriInvoke<T>(cmd, args);
};

function getStoredExclusions(): DefenderExclusions {
  const raw = safeStorage.getItem(STORAGE_KEY);
  if (raw) {
    try {
      const parsed = JSON.parse(raw);
      return {
        paths: Array.isArray(parsed?.paths) ? parsed.paths : [],
        extensions: Array.isArray(parsed?.extensions) ? parsed.extensions : [],
        processes: Array.isArray(parsed?.processes) ? parsed.processes : []
      };
    } catch {
      // fallback to defaults
    }
  }
  const initial: DefenderExclusions = {
    paths: ['C:\\Projects\\Workspace', 'D:\\Tools\\Portable'],
    extensions: ['.pdb', '.vhdx'],
    processes: ['node.exe', 'msbuild.exe']
  };
  safeStorage.setItem(STORAGE_KEY, JSON.stringify(initial));
  return initial;
}

function saveStoredExclusions(data: DefenderExclusions): void {
  safeStorage.setItem(STORAGE_KEY, JSON.stringify(data));
}

const MOCK_STATUS_KEY = 'mock_defender_status';

function getWebDefenderStatus(): DefenderStatus {
  const raw = safeStorage.getItem(MOCK_STATUS_KEY);
  if (raw) {
    try {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object') {
        return {
          realTimeProtectionEnabled: Boolean(parsed.realTimeProtectionEnabled),
          disableRealtimeMonitoringPref:
            parsed.disableRealtimeMonitoringPref !== undefined
              ? Boolean(parsed.disableRealtimeMonitoringPref)
              : !Boolean(parsed.realTimeProtectionEnabled),
          antivirusEnabled: parsed.antivirusEnabled !== undefined ? Boolean(parsed.antivirusEnabled) : true,
          tamperProtected: Boolean(parsed.tamperProtected),
          behaviorMonitorEnabled: parsed.behaviorMonitorEnabled !== undefined ? Boolean(parsed.behaviorMonitorEnabled) : true,
          ioavProtectionEnabled: parsed.ioavProtectionEnabled !== undefined ? Boolean(parsed.ioavProtectionEnabled) : true,
          serviceStatus: String(parsed.serviceStatus || 'Running'),
          engineVersion: String(parsed.engineVersion || '1.1.24090.11'),
          signatureVersion: String(parsed.signatureVersion || '1.419.512.0'),
          lastSynced: new Date().toLocaleTimeString([], { hour12: false })
        };
      }
    } catch {
      // fallback to defaults
    }
  }

  return {
    realTimeProtectionEnabled: true,
    disableRealtimeMonitoringPref: false,
    antivirusEnabled: true,
    tamperProtected: false,
    behaviorMonitorEnabled: true,
    ioavProtectionEnabled: true,
    serviceStatus: 'Running',
    engineVersion: '1.1.24090.11',
    signatureVersion: '1.419.512.0',
    lastSynced: new Date().toLocaleTimeString([], { hour12: false })
  };
}

function saveWebDefenderStatus(status: DefenderStatus): void {
  safeStorage.setItem(MOCK_STATUS_KEY, JSON.stringify(status));
}

const MOCK_SECURITY_KEY = 'mock_defender_security_config';

function getWebDefenderSecurityConfig(): DefenderSecurityConfig {
  const status = getWebDefenderStatus();
  const raw = safeStorage.getItem(MOCK_SECURITY_KEY);
  const nowStr = new Date().toISOString().slice(0, 16).replace('T', ' ');
  if (raw) {
    try {
      const p = JSON.parse(raw);
      if (p && typeof p === 'object') {
        return {
          status,
          disableBehaviorMonitoringPref: Boolean(p.disableBehaviorMonitoringPref ?? !status.behaviorMonitorEnabled),
          disableIOAVProtectionPref: Boolean(p.disableIOAVProtectionPref ?? !status.ioavProtectionEnabled),
          mapsReporting: normalizeMapsReporting(p.mapsReporting),
          submitSamplesConsent: normalizeSampleConsent(p.submitSamplesConsent),
          disableBlockAtFirstSeen: Boolean(p.disableBlockAtFirstSeen),
          cloudBlockLevel: normalizeCloudBlockLevel(p.cloudBlockLevel),
          notificationsSuppressed: Boolean(p.notificationsSuppressed),
          controlledFolderAccess: normalizeGuardState(p.controlledFolderAccess),
          protectedFolders: Array.isArray(p.protectedFolders) ? p.protectedFolders : ['C:\\Users\\Developer\\Documents'],
          allowedApps: Array.isArray(p.allowedApps) ? p.allowedApps : [],
          puaProtection: normalizeGuardState(p.puaProtection ?? 'Enabled'),
          networkProtection: normalizeGuardState(p.networkProtection ?? 'Disabled'),
          scanAvgCpuLoadFactor: normalizeCpuFactor(p.scanAvgCpuLoadFactor),
          disableArchiveScanning: Boolean(p.disableArchiveScanning),
          disableScriptScanning: Boolean(p.disableScriptScanning),
          disableRemovableDriveScanning: Boolean(p.disableRemovableDriveScanning ?? true),
          disableScanningMappedNetworkDrives: Boolean(p.disableScanningMappedNetworkDrives ?? true),
          disableEmailScanning: Boolean(p.disableEmailScanning ?? true),
          exclusionIpAddresses: Array.isArray(p.exclusionIpAddresses) ? p.exclusionIpAddresses : [],
          signatureLastUpdated: String(p.signatureLastUpdated || nowStr),
          quickScanEndTime: String(p.quickScanEndTime || nowStr),
          fullScanEndTime: typeof p.fullScanEndTime === 'string' ? p.fullScanEndTime : '',
          recentThreats: Array.isArray(p.recentThreats) ? p.recentThreats : []
        };
      }
    } catch {
      // fallback below
    }
  }

  return {
    status,
    disableBehaviorMonitoringPref: !status.behaviorMonitorEnabled,
    disableIOAVProtectionPref: !status.ioavProtectionEnabled,
    mapsReporting: 'Advanced',
    submitSamplesConsent: 'SendSafeSamples',
    disableBlockAtFirstSeen: false,
    cloudBlockLevel: 'Default',
    notificationsSuppressed: false,
    controlledFolderAccess: 'Disabled',
    protectedFolders: ['C:\\Users\\Developer\\Documents'],
    allowedApps: [],
    puaProtection: 'Enabled',
    networkProtection: 'Disabled',
    scanAvgCpuLoadFactor: 50,
    disableArchiveScanning: false,
    disableScriptScanning: false,
    disableRemovableDriveScanning: true,
    disableScanningMappedNetworkDrives: true,
    disableEmailScanning: true,
    exclusionIpAddresses: [],
    signatureLastUpdated: nowStr,
    quickScanEndTime: nowStr,
    fullScanEndTime: '',
    recentThreats: []
  };
}

function normalizeCpuFactor(val: unknown): number {
  if (val === undefined || val === null || val === '') return 50;
  const num = Number(val);
  if (!Number.isFinite(num)) return 50;
  const rounded = Math.round(num);
  if (rounded === 0) return 0;
  return Math.min(100, Math.max(5, rounded));
}

function saveWebDefenderSecurityConfig(cfg: DefenderSecurityConfig): void {
  saveWebDefenderStatus(cfg.status);
  safeStorage.setItem(MOCK_SECURITY_KEY, JSON.stringify(cfg));
}

function normalizeMapsReporting(val: unknown): MapsReportingLevel {
  const s = String(val ?? '').trim();
  if (s === '0' || /^disabled$/i.test(s)) return 'Disabled';
  if (s === '1' || /^basic$/i.test(s)) return 'Basic';
  return 'Advanced';
}

function normalizeSampleConsent(val: unknown): SampleConsentLevel {
  const s = String(val ?? '').trim();
  if (s === '0' || /^alwaysprompt$/i.test(s)) return 'AlwaysPrompt';
  if (s === '2' || /^neversend$/i.test(s)) return 'NeverSend';
  if (s === '3' || /^sendallsamples$/i.test(s)) return 'SendAllSamples';
  return 'SendSafeSamples';
}

function normalizeCloudBlockLevel(val: unknown): CloudBlockLevelType {
  const s = String(val ?? '').trim();
  if (s === '2' || /^high$/i.test(s)) return 'High';
  if (s === '4' || /^highplus$/i.test(s)) return 'HighPlus';
  if (s === '6' || /^zerotolerance$/i.test(s)) return 'ZeroTolerance';
  return 'Default';
}

function normalizeGuardState(val: unknown): GuardFeatureState {
  const s = String(val ?? '').trim();
  if (s === '1' || /^enabled$/i.test(s)) return 'Enabled';
  if (s === '2' || /^auditmode$/i.test(s)) return 'AuditMode';
  return 'Disabled';
}

function getWebSampleProcesses(): RunningProcessItem[] {
  return [
    { name: 'Code.exe', count: 6, path: 'C:\\Users\\Developer\\AppData\\Local\\Programs\\Microsoft VS Code\\Code.exe', memoryMb: 482.4 },
    { name: 'docker.exe', count: 2, path: 'C:\\Program Files\\Docker\\Docker\\resources\\bin\\docker.exe', memoryMb: 128.6 },
    { name: 'explorer.exe', count: 1, path: 'C:\\Windows\\explorer.exe', memoryMb: 94.2 },
    { name: 'git.exe', count: 2, path: 'C:\\Program Files\\Git\\cmd\\git.exe', memoryMb: 36.8 },
    { name: 'msedgewebview2.exe', count: 5, path: 'C:\\Program Files (x86)\\Microsoft\\EdgeWebView\\Application\\msedgewebview2.exe', memoryMb: 312.5 },
    { name: 'node.exe', count: 4, path: 'C:\\Program Files\\nodejs\\node.exe', memoryMb: 264.1 },
    { name: 'powershell.exe', count: 1, path: 'C:\\Windows\\System32\\WindowsPowerShell\\v1.0\\powershell.exe', memoryMb: 68.0 },
    { name: 'python.exe', count: 2, path: 'C:\\Users\\Developer\\AppData\\Local\\Programs\\Python\\Python312\\python.exe', memoryMb: 185.3 },
    { name: 'rust-analyzer.exe', count: 1, path: 'C:\\Users\\Developer\\.cargo\\bin\\rust-analyzer.exe', memoryMb: 410.7 }
  ];
}

export const systemApi = {
  isDesktopRuntime: (): boolean => {
    return isTauri() || (typeof window !== 'undefined' && Boolean(window.electron));
  },

  getRuntimeFlavor: (): 'tauri' | 'electron' | 'web' => {
    if (isTauri()) return 'tauri';
    if (typeof window !== 'undefined' && Boolean(window.electron)) return 'electron';
    return 'web';
  },

  runPowerShell: async (script: string): Promise<{ success: boolean; output?: string; error?: string }> => {
    if (isTauri()) {
      try {
        return await invoke<{ success: boolean; output?: string; error?: string }>('run_powershell', { script });
      } catch (err: any) {
        return { success: false, error: err?.message || String(err) };
      }
    }
    return { success: false, error: 'Direct PowerShell execution is restricted in this runtime.' };
  },

  executeSystemAction: async (
    action: string,
    payload?: any
  ): Promise<{ success: boolean; output?: string; error?: string }> => {
    // Web preview fallback with persistent localStorage
    if (!isTauri() && (typeof window === 'undefined' || !window.electron)) {
      if (action === 'defender-get-exclusions') {
        return { success: true, output: JSON.stringify(getStoredExclusions()) };
      }

      if (action === 'defender-get-status') {
        return { success: true, output: JSON.stringify(getWebDefenderStatus()) };
      }

      if (action === 'defender-add-exclusion') {
        const type = payload?.type;
        if (type !== 'path' && type !== 'extension' && type !== 'process') {
          return { success: false, error: 'Invalid exclusion category.' };
        }
        const value = String(payload?.value || '').trim();
        if (!value) return { success: false, error: 'Empty exclusion value' };
        const data = getStoredExclusions();
        const key = type === 'path' ? 'paths' : type === 'extension' ? 'extensions' : 'processes';
        if (!data[key].some((v) => v.toLowerCase() === value.toLowerCase())) {
          data[key].push(value);
          saveStoredExclusions(data);
        }
        return {
          success: true,
          output: JSON.stringify({ exclusions: data, status: getWebDefenderStatus() })
        };
      }

      if (action === 'defender-bulk-add') {
        const paths: string[] = Array.isArray(payload?.paths) ? payload.paths : [];
        const extensions: string[] = Array.isArray(payload?.extensions) ? payload.extensions : [];
        const processes: string[] = Array.isArray(payload?.processes) ? payload.processes : [];
        const data = getStoredExclusions();

        paths.forEach((p) => {
          const v = String(p || '').trim();
          if (v && !data.paths.some((x) => x.toLowerCase() === v.toLowerCase())) data.paths.push(v);
        });
        extensions.forEach((e) => {
          const v = String(e || '').trim();
          if (v && !data.extensions.some((x) => x.toLowerCase() === v.toLowerCase())) data.extensions.push(v);
        });
        processes.forEach((pr) => {
          const v = String(pr || '').trim();
          if (v && !data.processes.some((x) => x.toLowerCase() === v.toLowerCase())) data.processes.push(v);
        });

        saveStoredExclusions(data);
        return {
          success: true,
          output: JSON.stringify({ exclusions: data, status: getWebDefenderStatus() })
        };
      }

      if (action === 'defender-remove-exclusion') {
        const type = payload?.type;
        if (type !== 'path' && type !== 'extension' && type !== 'process') {
          return { success: false, error: 'Invalid exclusion category.' };
        }
        const valueLower = String(payload?.value || '').trim().toLowerCase();
        const data = getStoredExclusions();
        const key = type === 'path' ? 'paths' : type === 'extension' ? 'extensions' : 'processes';
        data[key] = data[key].filter((v) => v.toLowerCase() !== valueLower);
        saveStoredExclusions(data);
        return {
          success: true,
          output: JSON.stringify({ exclusions: data, status: getWebDefenderStatus() })
        };
      }

      if (action === 'defender-bulk-remove') {
        const paths: string[] = Array.isArray(payload?.paths) ? payload.paths : [];
        const extensions: string[] = Array.isArray(payload?.extensions) ? payload.extensions : [];
        const processes: string[] = Array.isArray(payload?.processes) ? payload.processes : [];
        const data = getStoredExclusions();

        const pathRm = new Set(paths.map((p) => String(p || '').trim().toLowerCase()).filter(Boolean));
        const extRm = new Set(extensions.map((e) => String(e || '').trim().toLowerCase()).filter(Boolean));
        const procRm = new Set(processes.map((pr) => String(pr || '').trim().toLowerCase()).filter(Boolean));

        data.paths = data.paths.filter((p) => !pathRm.has(p.toLowerCase()));
        data.extensions = data.extensions.filter((e) => !extRm.has(e.toLowerCase()));
        data.processes = data.processes.filter((pr) => !procRm.has(pr.toLowerCase()));
        saveStoredExclusions(data);
        return {
          success: true,
          output: JSON.stringify({ exclusions: data, status: getWebDefenderStatus() })
        };
      }

      if (action === 'defender-clear-all') {
        const empty: DefenderExclusions = { paths: [], extensions: [], processes: [] };
        saveStoredExclusions(empty);
        return {
          success: true,
          output: JSON.stringify({ exclusions: empty, status: getWebDefenderStatus() })
        };
      }

      if (action === 'defender-stop-protection') {
        const current = getWebDefenderStatus();
        const includeExtra = Boolean(payload?.includeExtra);
        const updated: DefenderStatus = {
          ...current,
          realTimeProtectionEnabled: false,
          disableRealtimeMonitoringPref: true,
          behaviorMonitorEnabled: includeExtra ? false : current.behaviorMonitorEnabled,
          ioavProtectionEnabled: includeExtra ? false : current.ioavProtectionEnabled,
          lastSynced: new Date().toLocaleTimeString([], { hour12: false })
        };
        saveWebDefenderStatus(updated);
        return { success: true, output: JSON.stringify(updated) };
      }

      if (action === 'defender-start-protection') {
        const current = getWebDefenderStatus();
        const includeExtra = Boolean(payload?.includeExtra);
        const updated: DefenderStatus = {
          ...current,
          realTimeProtectionEnabled: true,
          disableRealtimeMonitoringPref: false,
          behaviorMonitorEnabled: includeExtra ? true : current.behaviorMonitorEnabled,
          ioavProtectionEnabled: includeExtra ? true : current.ioavProtectionEnabled,
          lastSynced: new Date().toLocaleTimeString([], { hour12: false })
        };
        saveWebDefenderStatus(updated);
        return { success: true, output: JSON.stringify(updated) };
      }

      if (action === 'defender-open-security') {
        return { success: false, error: 'Windows Security settings shortcut is only available on Windows desktop.' };
      }

      if (action === 'defender-get-security-config') {
        return { success: true, output: JSON.stringify(getWebDefenderSecurityConfig()) };
      }

      if (action === 'defender-set-preference') {
        const cfg = getWebDefenderSecurityConfig();
        const key = String(payload?.key || '');
        const val = payload?.value;

        if (key === 'DisableRealtimeMonitoring') {
          const disabled = Boolean(val);
          cfg.status.realTimeProtectionEnabled = !disabled;
          cfg.status.disableRealtimeMonitoringPref = disabled;
        } else if (key === 'DisableBehaviorMonitoring') {
          const disabled = Boolean(val);
          cfg.status.behaviorMonitorEnabled = !disabled;
          cfg.disableBehaviorMonitoringPref = disabled;
        } else if (key === 'DisableIOAVProtection') {
          const disabled = Boolean(val);
          cfg.status.ioavProtectionEnabled = !disabled;
          cfg.disableIOAVProtectionPref = disabled;
        } else if (key === 'DisableBlockAtFirstSeen') {
          cfg.disableBlockAtFirstSeen = Boolean(val);
        } else if (key === 'DisableArchiveScanning') {
          cfg.disableArchiveScanning = Boolean(val);
        } else if (key === 'DisableScriptScanning') {
          cfg.disableScriptScanning = Boolean(val);
        } else if (key === 'DisableRemovableDriveScanning') {
          cfg.disableRemovableDriveScanning = Boolean(val);
        } else if (key === 'DisableScanningMappedNetworkDrivesForFullScan') {
          cfg.disableScanningMappedNetworkDrives = Boolean(val);
        } else if (key === 'DisableEmailScanning') {
          cfg.disableEmailScanning = Boolean(val);
        } else if (key === 'MAPSReporting') {
          cfg.mapsReporting = normalizeMapsReporting(val);
        } else if (key === 'SubmitSamplesConsent') {
          cfg.submitSamplesConsent = normalizeSampleConsent(val);
        } else if (key === 'CloudBlockLevel') {
          cfg.cloudBlockLevel = normalizeCloudBlockLevel(val);
        } else if (key === 'EnableControlledFolderAccess') {
          cfg.controlledFolderAccess = normalizeGuardState(val);
        } else if (key === 'PUAProtection') {
          cfg.puaProtection = normalizeGuardState(val);
        } else if (key === 'EnableNetworkProtection') {
          cfg.networkProtection = normalizeGuardState(val);
        } else if (key === 'ScanAvgCPULoadFactor') {
          cfg.scanAvgCpuLoadFactor = normalizeCpuFactor(val);
        } else {
          return { success: false, error: `Unsupported preference key: ${key}` };
        }

        cfg.status.lastSynced = new Date().toLocaleTimeString([], { hour12: false });
        saveWebDefenderSecurityConfig(cfg);
        return { success: true, output: JSON.stringify(cfg) };
      }

      if (action === 'defender-set-notification-policy') {
        const cfg = getWebDefenderSecurityConfig();
        cfg.notificationsSuppressed = Boolean(payload?.suppress);
        cfg.status.lastSynced = new Date().toLocaleTimeString([], { hour12: false });
        saveWebDefenderSecurityConfig(cfg);
        return { success: true, output: JSON.stringify(cfg) };
      }

      if (action === 'defender-manage-cfa-list') {
        const cfg = getWebDefenderSecurityConfig();
        const listType = String(payload?.listType || '');
        const op = payload?.operation === 'remove' ? 'remove' : 'add';
        const val = String(payload?.value || '').trim().replace(/^["']+|["']+$/g, '').trim();
        if (!val) return { success: false, error: 'Empty value.' };

        if (listType === 'exclusionIp' && !isValidIpOrCidr(val)) {
          return { success: false, error: 'Invalid IPv4 / IPv6 / CIDR address.' };
        }

        const keyMap: Record<string, 'protectedFolders' | 'allowedApps' | 'exclusionIpAddresses'> = {
          protectedFolder: 'protectedFolders',
          allowedApp: 'allowedApps',
          exclusionIp: 'exclusionIpAddresses'
        };
        const targetKey = keyMap[listType];
        if (!targetKey) return { success: false, error: `Unsupported list type: ${listType}` };

        if (op === 'add') {
          if (!cfg[targetKey].some((item) => item.toLowerCase() === val.toLowerCase())) {
            cfg[targetKey] = [...cfg[targetKey], val];
          }
        } else {
          cfg[targetKey] = cfg[targetKey].filter((item) => item.toLowerCase() !== val.toLowerCase());
        }
        saveWebDefenderSecurityConfig(cfg);
        return { success: true, output: JSON.stringify(cfg) };
      }

      if (action === 'defender-run-scan') {
        const cfg = getWebDefenderSecurityConfig();
        const scanType = String(payload?.scanType || 'QuickScan');
        const nowStr = new Date().toISOString().slice(0, 16).replace('T', ' ');
        if (scanType === 'QuickScan') cfg.quickScanEndTime = nowStr;
        if (scanType === 'FullScan') cfg.fullScanEndTime = nowStr;
        saveWebDefenderSecurityConfig(cfg);
        return { success: true, output: JSON.stringify(cfg) };
      }

      if (action === 'defender-update-signatures') {
        const cfg = getWebDefenderSecurityConfig();
        cfg.signatureLastUpdated = new Date().toISOString().slice(0, 16).replace('T', ' ');
        saveWebDefenderSecurityConfig(cfg);
        return { success: true, output: JSON.stringify(cfg) };
      }

      if (action === 'defender-clear-threat-history') {
        const cfg = getWebDefenderSecurityConfig();
        cfg.recentThreats = [];
        saveWebDefenderSecurityConfig(cfg);
        return { success: true, output: JSON.stringify(cfg) };
      }

      if (action === 'defender-reset-security-defaults') {
        const prev = getWebDefenderSecurityConfig();
        const resetCfg: DefenderSecurityConfig = {
          ...prev,
          status: {
            ...prev.status,
            realTimeProtectionEnabled: true,
            disableRealtimeMonitoringPref: false,
            behaviorMonitorEnabled: true,
            ioavProtectionEnabled: true,
            lastSynced: new Date().toLocaleTimeString([], { hour12: false })
          },
          disableBehaviorMonitoringPref: false,
          disableIOAVProtectionPref: false,
          mapsReporting: 'Advanced',
          submitSamplesConsent: 'SendSafeSamples',
          disableBlockAtFirstSeen: false,
          cloudBlockLevel: 'Default',
          notificationsSuppressed: false,
          controlledFolderAccess: 'Disabled',
          puaProtection: 'Enabled',
          networkProtection: 'Disabled',
          scanAvgCpuLoadFactor: 50,
          disableArchiveScanning: false,
          disableScriptScanning: false,
          disableRemovableDriveScanning: true,
          disableScanningMappedNetworkDrives: true,
          disableEmailScanning: true
        };
        saveWebDefenderSecurityConfig(resetCfg);
        return { success: true, output: JSON.stringify(resetCfg) };
      }

      if (action === 'system-get-processes') {
        return { success: true, output: JSON.stringify(getWebSampleProcesses()) };
      }

      return { success: false, error: `Unsupported action: ${action}` };
    }

    // Electron desktop runtime: send structured action/payload only (PowerShell built in main process)
    if (typeof window !== 'undefined' && window.electron?.executeSystemAction) {
      try {
        return await window.electron.executeSystemAction(action, payload);
      } catch (err: any) {
        return { success: false, error: err?.message || String(err) };
      }
    }

    // Tauri desktop runtime: build PowerShell Cmdlet command and execute via Tauri backend
    const psCommand = getPowerShellCommandForAction(action, payload);
    if (!psCommand) {
      return { success: false, error: `No PowerShell command mapped for action: ${action}` };
    }

    return await systemApi.runPowerShell(psCommand);
  },

  showOpenDialog: async (options: any): Promise<{ canceled: boolean; filePaths: string[] }> => {
    if (isTauri()) {
      try {
        const { open } = await import('@tauri-apps/plugin-dialog');
        const selected = await open({
          directory: options.properties?.includes('openDirectory'),
          multiple: options.properties?.includes('multiSelections'),
          filters: options.filters?.map((f: any) => ({ name: f.name, extensions: f.extensions }))
        });
        if (selected === null) return { canceled: true, filePaths: [] };
        return { canceled: false, filePaths: Array.isArray(selected) ? selected : [selected] };
      } catch {
        return { canceled: true, filePaths: [] };
      }
    }

    if (typeof window !== 'undefined' && window.electron?.showOpenDialog) {
      return await window.electron.showOpenDialog(options);
    }

    const res = await WinpeDialog.explorer({
      title: options.title,
      defaultPath: options.defaultPath,
      properties: options.properties,
      filters: options.filters,
      isSave: false
    });
    return {
      canceled: res.canceled,
      filePaths: res.filePaths || []
    };
  },

  checkIsAdmin: async (): Promise<boolean> => {
    if (isTauri()) {
      try {
        const adminRes = await invoke<boolean>('check_is_admin');
        if (typeof adminRes === 'boolean') return adminRes;
      } catch {
        return true;
      }
    }
    if (typeof window !== 'undefined' && window.electron?.checkIsAdmin) {
      try {
        return await window.electron.checkIsAdmin();
      } catch {
        return true;
      }
    }
    return true;
  },

  restartAsAdmin: async (): Promise<boolean> => {
    if (isTauri()) {
      try {
        const res = await invoke<{ success: boolean }>('restart_as_admin');
        return Boolean(res?.success);
      } catch {
        return false;
      }
    }
    if (typeof window !== 'undefined' && window.electron?.restartAsAdmin) {
      const res = await window.electron.restartAsAdmin();
      return Boolean(res?.success);
    }
    return true;
  },

  openExternalUrl: async (url: string): Promise<boolean> => {
    const cleaned = String(url || '').trim();
    if (!isSafeExternalUrl(cleaned)) return false;

    if (isTauri()) {
      try {
        const res = await invoke<{ success: boolean }>('open_external', { url: cleaned });
        return Boolean(res?.success);
      } catch {
        return false;
      }
    }

    if (typeof window !== 'undefined' && window.electron?.openExternal) {
      try {
        const res = await window.electron.openExternal(cleaned);
        return Boolean(res?.success);
      } catch {
        return false;
      }
    }

    if (typeof document !== 'undefined') {
      const link = document.createElement('a');
      link.href = cleaned;
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      return true;
    }

    return false;
  },

  extractJsonFromOutput: <T = any>(rawOutput?: string): T | null => {
    if (!rawOutput) return null;
    const trimmed = rawOutput.replace(/^\uFEFF/, '').trim();
    if (!trimmed) return null;
    try {
      return JSON.parse(trimmed) as T;
    } catch {
      const jsonLine = trimmed
        .split(/\r?\n/)
        .map((line) => line.trim())
        .find((line) => line.startsWith('{') || line.startsWith('['));
      if (!jsonLine) return null;
      try {
        return JSON.parse(jsonLine) as T;
      } catch {
        return null;
      }
    }
  },

  isPortableRuntime: async (): Promise<boolean> => {
    if (typeof window !== 'undefined' && window.electron?.getPath) {
      try {
        const p = await window.electron.getPath('portable-file');
        return Boolean(p);
      } catch {
        return false;
      }
    }
    return false;
  },

  saveTextFile: async (
    defaultFilename: string,
    content: string,
    filters?: { name: string; extensions: string[] }[],
    mime = 'text/plain;charset=utf-8'
  ): Promise<{ success: boolean; canceled?: boolean; path?: string; error?: string }> => {
    if (isTauri()) {
      try {
        const { save } = await import('@tauri-apps/plugin-dialog');
        const selectedPath = await save({
          defaultPath: defaultFilename,
          filters: filters?.map((f) => ({ name: f.name, extensions: f.extensions }))
        });
        if (!selectedPath) {
          return { success: false, canceled: true };
        }
        const sepIdx = Math.max(selectedPath.lastIndexOf('\\'), selectedPath.lastIndexOf('/'));
        const folder = sepIdx > 0 ? selectedPath.slice(0, sepIdx) : undefined;
        const filename = sepIdx >= 0 ? selectedPath.slice(sepIdx + 1) : selectedPath;
        const res = await invoke<{ success: boolean; output?: string; error?: string }>('save_file', {
          filename,
          content,
          folder
        });
        return { success: Boolean(res?.success), path: res?.output, error: res?.error };
      } catch (err: any) {
        return { success: false, error: err?.message || String(err) };
      }
    }

    if (typeof window !== 'undefined' && window.electron?.showSaveDialog && window.electron?.saveFile) {
      try {
        const dialogRes = await window.electron.showSaveDialog({
          defaultPath: defaultFilename,
          filters
        });
        if (dialogRes.canceled || !dialogRes.filePath) {
          return { success: false, canceled: true };
        }
        const target = dialogRes.filePath;
        const sepIdx = Math.max(target.lastIndexOf('\\'), target.lastIndexOf('/'));
        const folder = sepIdx > 0 ? target.slice(0, sepIdx) : undefined;
        const filename = sepIdx >= 0 ? target.slice(sepIdx + 1) : target;
        return await window.electron.saveFile({ filename, content, folder });
      } catch (err: any) {
        return { success: false, error: err?.message || String(err) };
      }
    }

    if (typeof document !== 'undefined') {
      const needsBom = !defaultFilename.toLowerCase().endsWith('.json') && !content.startsWith('\uFEFF');
      const blob = new Blob([(needsBom ? '\uFEFF' : '') + content], { type: mime });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = defaultFilename;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
      return { success: true, path: defaultFilename };
    }

    return { success: false, error: 'File export unavailable in current runtime.' };
  },

  getRunningProcesses: async (): Promise<{
    success: boolean;
    processes: RunningProcessItem[];
    error?: string;
  }> => {
    const res = await systemApi.executeSystemAction('system-get-processes');
    if (!res.success || !res.output) {
      return {
        success: false,
        processes: [],
        error: res.error || res.output?.replace(/^::ERROR::/, '') || 'Failed to query running processes.'
      };
    }

    try {
      const parsed = systemApi.extractJsonFromOutput<any>(res.output);
      if (!parsed) {
        return { success: true, processes: [] };
      }
      const list = Array.isArray(parsed) ? parsed : [parsed];
      const normalized: RunningProcessItem[] = list
        .filter((item) => item && typeof item.name === 'string' && item.name.trim().length > 0)
        .map((item) => ({
          name: String(item.name).trim(),
          count: Math.max(1, Number(item.count) || 1),
          path: typeof item.path === 'string' && item.path.trim() ? item.path.trim() : undefined,
          memoryMb: typeof item.memoryMb === 'number' && !Number.isNaN(item.memoryMb) ? item.memoryMb : undefined
        }))
        .sort((a, b) => a.name.localeCompare(b.name));
      return { success: true, processes: normalized };
    } catch (err: any) {
      return {
        success: false,
        processes: [],
        error: err?.message || 'Failed to parse running process list.'
      };
    }
  },

  normalizeDefenderStatus: (raw: any): DefenderStatus | null => {
    if (!raw || typeof raw !== 'object' || Object.keys(raw).length === 0) return null;
    return {
      realTimeProtectionEnabled: Boolean(raw.realTimeProtectionEnabled),
      disableRealtimeMonitoringPref:
        raw.disableRealtimeMonitoringPref !== undefined && raw.disableRealtimeMonitoringPref !== null
          ? Boolean(raw.disableRealtimeMonitoringPref)
          : undefined,
      antivirusEnabled: raw.antivirusEnabled !== undefined ? Boolean(raw.antivirusEnabled) : true,
      tamperProtected: Boolean(raw.tamperProtected),
      behaviorMonitorEnabled:
        raw.behaviorMonitorEnabled !== undefined ? Boolean(raw.behaviorMonitorEnabled) : undefined,
      ioavProtectionEnabled:
        raw.ioavProtectionEnabled !== undefined ? Boolean(raw.ioavProtectionEnabled) : undefined,
      serviceStatus: typeof raw.serviceStatus === 'string' && raw.serviceStatus ? raw.serviceStatus : undefined,
      engineVersion: String(raw.engineVersion || ''),
      signatureVersion: String(raw.signatureVersion || ''),
      lastSynced: new Date().toLocaleTimeString([], { hour12: false })
    };
  },

  extractExclusionsSnapshot: (
    rawOutput?: string
  ): { exclusions: DefenderExclusions; status?: DefenderStatus } | null => {
    const parsed = systemApi.extractJsonFromOutput<any>(rawOutput);
    if (!parsed || typeof parsed !== 'object' || !parsed.exclusions) return null;
    const toStrArr = (v: unknown): string[] => {
      if (!v) return [];
      if (Array.isArray(v)) return v.filter((i): i is string => typeof i === 'string' && i.trim() !== '');
      if (typeof v === 'string' && v.trim()) return [v.trim()];
      return [];
    };
    const rawExcl = parsed.exclusions;
    const exclusions: DefenderExclusions = {
      paths: toStrArr(rawExcl.paths ?? rawExcl.Paths),
      extensions: toStrArr(rawExcl.extensions ?? rawExcl.Extensions),
      processes: toStrArr(rawExcl.processes ?? rawExcl.Processes)
    };
    const status = parsed.status ? systemApi.normalizeDefenderStatus(parsed.status) || undefined : undefined;
    return { exclusions, status };
  },

  refreshDefenderStatus: async (): Promise<DefenderStatus | null> => {
    const res = await systemApi.executeSystemAction('defender-get-status');
    if (!res.success || !res.output) return null;
    const parsed = systemApi.extractJsonFromOutput<any>(res.output);
    return systemApi.normalizeDefenderStatus(parsed);
  },

  setDefenderProtection: async (
    enable: boolean,
    includeExtra = true
  ): Promise<{
    success: boolean;
    status?: DefenderStatus;
    blockedByTamper?: boolean;
    pendingTransition?: boolean;
    blockedByPolicy?: boolean;
    error?: string;
  }> => {
    const action = enable ? 'defender-start-protection' : 'defender-stop-protection';
    const res = await systemApi.executeSystemAction(action, { includeExtra });

    if (!res.success) {
      const errMsg = res.error || res.output?.replace(/^::ERROR::/, '') || 'Operation failed.';
      const latest = await systemApi.refreshDefenderStatus().catch(() => null);
      return {
        success: false,
        status: latest || undefined,
        blockedByTamper: Boolean(latest?.tamperProtected),
        error: errMsg
      };
    }

    const parsed = systemApi.extractJsonFromOutput<any>(res.output);
    const status = systemApi.normalizeDefenderStatus(parsed) || (await systemApi.refreshDefenderStatus()) || undefined;

    if (!enable && status && status.realTimeProtectionEnabled) {
      return {
        success: false,
        status,
        blockedByTamper: status.tamperProtected,
        pendingTransition: status.disableRealtimeMonitoringPref === true,
        blockedByPolicy: !status.tamperProtected && status.disableRealtimeMonitoringPref === false
      };
    }

    if (enable && status && !status.realTimeProtectionEnabled) {
      return {
        success: false,
        status,
        blockedByTamper: status.tamperProtected,
        pendingTransition: status.disableRealtimeMonitoringPref === false,
        blockedByPolicy: !status.tamperProtected && status.disableRealtimeMonitoringPref === true
      };
    }

    return {
      success: true,
      status
    };
  },

  openWindowsSecuritySettings: async (
    target: 'threatsettings' | 'threat' | 'ransomwareprotection' | 'protectionhistory' = 'threatsettings'
  ): Promise<{ success: boolean; error?: string }> => {
    const res = await systemApi.executeSystemAction('defender-open-security', { target });
    return {
      success: res.success,
      error: res.error || res.output?.replace(/^::ERROR::/, '')
    };
  },

  normalizeDefenderSecurityConfig: (raw: any): DefenderSecurityConfig | null => {
    if (!raw || typeof raw !== 'object' || !raw.status) return null;
    const status = systemApi.normalizeDefenderStatus(raw.status);
    if (!status) return null;

    const toStrArr = (v: unknown): string[] => {
      if (!Array.isArray(v)) return [];
      return v.filter((i): i is string => typeof i === 'string' && i.trim().length > 0);
    };

    const threats: ThreatDetectionItem[] = Array.isArray(raw.recentThreats)
      ? raw.recentThreats.map((t: any, idx: number) => ({
          id: String(t?.id || idx),
          name: String(t?.name || 'Unknown Threat'),
          severity: typeof t?.severity === 'string' ? t.severity : undefined,
          time: typeof t?.time === 'string' ? t.time : undefined,
          resources: toStrArr(t?.resources),
          actionSuccess: t?.actionSuccess !== undefined ? Boolean(t.actionSuccess) : undefined
        }))
      : [];

    return {
      status,
      disableBehaviorMonitoringPref:
        raw.disableBehaviorMonitoringPref !== undefined ? Boolean(raw.disableBehaviorMonitoringPref) : undefined,
      disableIOAVProtectionPref:
        raw.disableIOAVProtectionPref !== undefined ? Boolean(raw.disableIOAVProtectionPref) : undefined,
      mapsReporting: normalizeMapsReporting(raw.mapsReporting),
      submitSamplesConsent: normalizeSampleConsent(raw.submitSamplesConsent),
      disableBlockAtFirstSeen: Boolean(raw.disableBlockAtFirstSeen),
      cloudBlockLevel: normalizeCloudBlockLevel(raw.cloudBlockLevel),
      notificationsSuppressed: Boolean(raw.notificationsSuppressed),
      controlledFolderAccess: normalizeGuardState(raw.controlledFolderAccess),
      protectedFolders: toStrArr(raw.protectedFolders),
      allowedApps: toStrArr(raw.allowedApps),
      puaProtection: normalizeGuardState(raw.puaProtection),
      networkProtection: normalizeGuardState(raw.networkProtection),
      scanAvgCpuLoadFactor: normalizeCpuFactor(raw.scanAvgCpuLoadFactor),
      disableArchiveScanning: Boolean(raw.disableArchiveScanning),
      disableScriptScanning: Boolean(raw.disableScriptScanning),
      disableRemovableDriveScanning: Boolean(raw.disableRemovableDriveScanning),
      disableScanningMappedNetworkDrives: Boolean(raw.disableScanningMappedNetworkDrives),
      disableEmailScanning: Boolean(raw.disableEmailScanning),
      exclusionIpAddresses: toStrArr(raw.exclusionIpAddresses),
      signatureLastUpdated: typeof raw.signatureLastUpdated === 'string' ? raw.signatureLastUpdated : undefined,
      quickScanEndTime: typeof raw.quickScanEndTime === 'string' ? raw.quickScanEndTime : undefined,
      fullScanEndTime: typeof raw.fullScanEndTime === 'string' ? raw.fullScanEndTime : undefined,
      recentThreats: threats
    };
  },

  getDefenderSecurityConfig: async (): Promise<{
    success: boolean;
    config?: DefenderSecurityConfig;
    error?: string;
  }> => {
    const res = await systemApi.executeSystemAction('defender-get-security-config');
    if (!res.success || !res.output) {
      return {
        success: false,
        error: res.error || res.output?.replace(/^::ERROR::/, '') || 'Failed to read Defender security settings.'
      };
    }
    const parsed = systemApi.extractJsonFromOutput<any>(res.output);
    const config = systemApi.normalizeDefenderSecurityConfig(parsed);
    if (!config) {
      return { success: false, error: 'Failed to parse Defender security settings JSON.' };
    }
    return { success: true, config };
  },

  setDefenderPreference: async (
    key: string,
    value: boolean | string | number
  ): Promise<{
    success: boolean;
    config?: DefenderSecurityConfig;
    blockedByTamper?: boolean;
    blockedByPolicy?: boolean;
    error?: string;
  }> => {
    const res = await systemApi.executeSystemAction('defender-set-preference', { key, value });
    if (!res.success) {
      const latest = await systemApi.getDefenderSecurityConfig().catch(() => null);
      return {
        success: false,
        config: latest?.config,
        blockedByTamper: Boolean(latest?.config?.status.tamperProtected),
        error: res.error || res.output?.replace(/^::ERROR::/, '') || 'Preference update failed.'
      };
    }
    const parsed = systemApi.extractJsonFromOutput<any>(res.output);
    const config = systemApi.normalizeDefenderSecurityConfig(parsed) || (await systemApi.getDefenderSecurityConfig()).config;

    if (config) {
      let mismatched = false;
      if (key === 'DisableRealtimeMonitoring') {
        mismatched = config.status.realTimeProtectionEnabled !== !Boolean(value);
      } else if (key === 'DisableBehaviorMonitoring') {
        mismatched = config.status.behaviorMonitorEnabled !== !Boolean(value);
      } else if (key === 'DisableIOAVProtection') {
        mismatched = config.status.ioavProtectionEnabled !== !Boolean(value);
      } else if (key === 'DisableBlockAtFirstSeen') {
        mismatched = config.disableBlockAtFirstSeen !== Boolean(value);
      } else if (key === 'DisableArchiveScanning') {
        mismatched = config.disableArchiveScanning !== Boolean(value);
      } else if (key === 'DisableScriptScanning') {
        mismatched = config.disableScriptScanning !== Boolean(value);
      } else if (key === 'DisableRemovableDriveScanning') {
        mismatched = config.disableRemovableDriveScanning !== Boolean(value);
      } else if (key === 'DisableScanningMappedNetworkDrivesForFullScan') {
        mismatched = config.disableScanningMappedNetworkDrives !== Boolean(value);
      } else if (key === 'DisableEmailScanning') {
        mismatched = config.disableEmailScanning !== Boolean(value);
      } else if (key === 'MAPSReporting') {
        mismatched = config.mapsReporting !== value;
      } else if (key === 'SubmitSamplesConsent') {
        mismatched = config.submitSamplesConsent !== value;
      } else if (key === 'CloudBlockLevel') {
        mismatched = config.cloudBlockLevel !== value;
      } else if (key === 'EnableControlledFolderAccess') {
        mismatched = config.controlledFolderAccess !== value;
      } else if (key === 'PUAProtection') {
        mismatched = config.puaProtection !== value;
      } else if (key === 'EnableNetworkProtection') {
        mismatched = config.networkProtection !== value;
      } else if (key === 'ScanAvgCPULoadFactor') {
        mismatched = config.scanAvgCpuLoadFactor !== normalizeCpuFactor(value);
      }

      if (mismatched) {
        return {
          success: false,
          config,
          blockedByTamper: config.status.tamperProtected,
          blockedByPolicy: !config.status.tamperProtected
        };
      }
    }

    return { success: true, config };
  },

  setDefenderNotificationPolicy: async (
    suppress: boolean
  ): Promise<{ success: boolean; config?: DefenderSecurityConfig; error?: string }> => {
    const res = await systemApi.executeSystemAction('defender-set-notification-policy', { suppress });
    if (!res.success) {
      return {
        success: false,
        error: res.error || res.output?.replace(/^::ERROR::/, '') || 'Failed to update notification policy.'
      };
    }
    const parsed = systemApi.extractJsonFromOutput<any>(res.output);
    const config =
      systemApi.normalizeDefenderSecurityConfig(parsed) ||
      (await systemApi.getDefenderSecurityConfig().catch(() => ({ config: undefined }))).config;
    return { success: true, config };
  },

  manageDefenderList: async (
    listType: 'protectedFolder' | 'allowedApp' | 'exclusionIp',
    operation: 'add' | 'remove',
    value: string
  ): Promise<{ success: boolean; config?: DefenderSecurityConfig; error?: string }> => {
    const res = await systemApi.executeSystemAction('defender-manage-cfa-list', { listType, operation, value });
    if (!res.success) {
      return {
        success: false,
        error: res.error || res.output?.replace(/^::ERROR::/, '') || 'Failed to update Defender list.'
      };
    }
    const parsed = systemApi.extractJsonFromOutput<any>(res.output);
    const config =
      systemApi.normalizeDefenderSecurityConfig(parsed) ||
      (await systemApi.getDefenderSecurityConfig().catch(() => ({ config: undefined }))).config;
    return { success: true, config };
  },

  runDefenderScan: async (
    scanType: 'QuickScan' | 'FullScan' | 'CustomScan' | 'OfflineScan',
    scanPath?: string
  ): Promise<{ success: boolean; config?: DefenderSecurityConfig; error?: string }> => {
    const res = await systemApi.executeSystemAction('defender-run-scan', { scanType, scanPath });
    if (!res.success) {
      return {
        success: false,
        error: res.error || res.output?.replace(/^::ERROR::/, '') || 'Failed to execute Defender scan.'
      };
    }
    const parsed = systemApi.extractJsonFromOutput<any>(res.output);
    const config =
      systemApi.normalizeDefenderSecurityConfig(parsed) ||
      (await systemApi.getDefenderSecurityConfig().catch(() => ({ config: undefined }))).config;
    return { success: true, config };
  },

  updateDefenderSignatures: async (): Promise<{
    success: boolean;
    config?: DefenderSecurityConfig;
    error?: string;
  }> => {
    const res = await systemApi.executeSystemAction('defender-update-signatures');
    if (!res.success) {
      return {
        success: false,
        error: res.error || res.output?.replace(/^::ERROR::/, '') || 'Failed to update Defender signatures.'
      };
    }
    const parsed = systemApi.extractJsonFromOutput<any>(res.output);
    const config =
      systemApi.normalizeDefenderSecurityConfig(parsed) ||
      (await systemApi.getDefenderSecurityConfig().catch(() => ({ config: undefined }))).config;
    return { success: true, config };
  },

  clearDefenderThreatHistory: async (): Promise<{
    success: boolean;
    config?: DefenderSecurityConfig;
    error?: string;
  }> => {
    const res = await systemApi.executeSystemAction('defender-clear-threat-history');
    if (!res.success) {
      return {
        success: false,
        error: res.error || res.output?.replace(/^::ERROR::/, '') || 'Failed to clear threat history.'
      };
    }
    const parsed = systemApi.extractJsonFromOutput<any>(res.output);
    const config =
      systemApi.normalizeDefenderSecurityConfig(parsed) ||
      (await systemApi.getDefenderSecurityConfig().catch(() => ({ config: undefined }))).config;
    return { success: true, config };
  },

  resetDefenderSecurityDefaults: async (): Promise<{
    success: boolean;
    config?: DefenderSecurityConfig;
    partialBlocked?: boolean;
    partialBlockedByTamper?: boolean;
    unappliedItems?: { ko: string; en: string }[];
    error?: string;
  }> => {
    const res = await systemApi.executeSystemAction('defender-reset-security-defaults');
    if (!res.success) {
      const latest = await systemApi.getDefenderSecurityConfig().catch(() => null);
      return {
        success: false,
        config: latest?.config,
        error: res.error || res.output?.replace(/^::ERROR::/, '') || 'Failed to reset Defender defaults.'
      };
    }

    const parsed = systemApi.extractJsonFromOutput<any>(res.output);
    const config = systemApi.normalizeDefenderSecurityConfig(parsed) || (await systemApi.getDefenderSecurityConfig()).config;
    const unappliedItems: { ko: string; en: string }[] = [];

    if (config) {
      if (!config.status.realTimeProtectionEnabled) unappliedItems.push({ ko: '실시간 보호', en: 'Real-Time Protection' });
      if (config.status.behaviorMonitorEnabled === false) unappliedItems.push({ ko: '동작 모니터링', en: 'Behavior Monitoring' });
      if (config.status.ioavProtectionEnabled === false) unappliedItems.push({ ko: 'IOAV 검사', en: 'IOAV Inspection' });
      if (config.mapsReporting !== 'Advanced') unappliedItems.push({ ko: '클라우드 전송 보호', en: 'Cloud Protection' });
      if (config.submitSamplesConsent !== 'SendSafeSamples') unappliedItems.push({ ko: '자동 샘플 전송', en: 'Sample Submission' });
      if (config.disableBlockAtFirstSeen) unappliedItems.push({ ko: '첫 발견 시 차단', en: 'Block at First Seen' });
      if (config.cloudBlockLevel !== 'Default') unappliedItems.push({ ko: '클라우드 차단 강도', en: 'Cloud Block Level' });
      if (config.notificationsSuppressed) unappliedItems.push({ ko: '알림 억제 정책', en: 'Notification Suppression' });
      if (config.controlledFolderAccess !== 'Disabled') unappliedItems.push({ ko: '제어된 폴더 액세스', en: 'Controlled Folder Access' });
      if (config.puaProtection !== 'Enabled') unappliedItems.push({ ko: 'PUA 차단', en: 'PUA Protection' });
      if (config.networkProtection !== 'Disabled') unappliedItems.push({ ko: '네트워크 보호', en: 'Network Protection' });
      if (config.scanAvgCpuLoadFactor !== 50) unappliedItems.push({ ko: '검사 CPU 제한', en: 'Scan CPU Limit' });
      if (config.disableArchiveScanning) unappliedItems.push({ ko: '압축 파일 검사', en: 'Archive Scanning' });
      if (config.disableScriptScanning) unappliedItems.push({ ko: '스크립트 검사', en: 'Script Scanning' });
      if (!config.disableRemovableDriveScanning) unappliedItems.push({ ko: '이동식 드라이브 검사', en: 'Removable Drive Scanning' });
      if (!config.disableScanningMappedNetworkDrives) unappliedItems.push({ ko: '네트워크 드라이브 검사', en: 'Network Drive Scanning' });
      if (!config.disableEmailScanning) unappliedItems.push({ ko: '이메일 검사', en: 'Email Scanning' });
    }

    return {
      success: true,
      config,
      partialBlocked: unappliedItems.length > 0,
      partialBlockedByTamper: Boolean(config?.status.tamperProtected) && unappliedItems.length > 0,
      unappliedItems
    };
  },

  getRuntimeAppVersion: async (): Promise<string | null> => {
    if (isTauri()) {
      try {
        const ver = await invoke<string>('get_app_version');
        if (typeof ver === 'string' && ver.trim()) return ver.trim();
      } catch {
        return null;
      }
    }
    if (typeof window !== 'undefined' && window.electron?.getAppVersion) {
      try {
        return await window.electron.getAppVersion();
      } catch {
        return null;
      }
    }
    return null;
  }
};
