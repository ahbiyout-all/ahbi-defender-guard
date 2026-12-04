import { DefenderExclusions, DefenderStatus, RunningProcessItem } from '@/types';
import { getPowerShellCommandForAction } from './powerShellCommands';
import { safeStorage } from '@/utils/safeStorage';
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
    if (typeof window !== 'undefined' && window.electron?.runPowerShell) {
      return await window.electron.runPowerShell(script);
    }
    return { success: false, error: 'PowerShell bridge unavailable in browser preview.' };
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
        const type = payload?.type as 'path' | 'extension' | 'process';
        const value = String(payload?.value || '').trim();
        if (!value) return { success: false, error: 'Empty exclusion value' };
        const data = getStoredExclusions();
        const key = type === 'path' ? 'paths' : type === 'extension' ? 'extensions' : 'processes';
        if (!data[key].some((v) => v.toLowerCase() === value.toLowerCase())) {
          data[key].push(value);
          saveStoredExclusions(data);
        }
        return { success: true, output: 'Exclusion added' };
      }

      if (action === 'defender-bulk-add') {
        const paths: string[] = Array.isArray(payload?.paths) ? payload.paths : [];
        const extensions: string[] = Array.isArray(payload?.extensions) ? payload.extensions : [];
        const processes: string[] = Array.isArray(payload?.processes) ? payload.processes : [];
        const data = getStoredExclusions();

        paths.forEach((p) => {
          if (p && !data.paths.some((x) => x.toLowerCase() === p.toLowerCase())) data.paths.push(p);
        });
        extensions.forEach((e) => {
          if (e && !data.extensions.some((x) => x.toLowerCase() === e.toLowerCase())) data.extensions.push(e);
        });
        processes.forEach((pr) => {
          if (pr && !data.processes.some((x) => x.toLowerCase() === pr.toLowerCase())) data.processes.push(pr);
        });

        saveStoredExclusions(data);
        return { success: true, output: 'Bulk exclusions added' };
      }

      if (action === 'defender-remove-exclusion') {
        const type = payload?.type as 'path' | 'extension' | 'process';
        const value = String(payload?.value || '').trim();
        const data = getStoredExclusions();
        const key = type === 'path' ? 'paths' : type === 'extension' ? 'extensions' : 'processes';
        data[key] = data[key].filter((v) => v !== value);
        saveStoredExclusions(data);
        return { success: true, output: 'Exclusion removed' };
      }

      if (action === 'defender-bulk-remove') {
        const paths: string[] = Array.isArray(payload?.paths) ? payload.paths : [];
        const extensions: string[] = Array.isArray(payload?.extensions) ? payload.extensions : [];
        const processes: string[] = Array.isArray(payload?.processes) ? payload.processes : [];
        const data = getStoredExclusions();

        const pathRm = new Set(paths);
        const extRm = new Set(extensions);
        const procRm = new Set(processes);

        data.paths = data.paths.filter((p) => !pathRm.has(p));
        data.extensions = data.extensions.filter((e) => !extRm.has(e));
        data.processes = data.processes.filter((pr) => !procRm.has(pr));
        saveStoredExclusions(data);
        return { success: true, output: 'Bulk exclusions removed' };
      }

      if (action === 'defender-clear-all') {
        saveStoredExclusions({ paths: [], extensions: [], processes: [] });
        return { success: true, output: 'All exclusions cleared' };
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

      if (action === 'system-get-processes') {
        return { success: true, output: JSON.stringify(getWebSampleProcesses()) };
      }

      return { success: false, error: `Unsupported action: ${action}` };
    }

    // Desktop runtime (Electron or Tauri): execute real PowerShell Cmdlets
    const psCommand = getPowerShellCommandForAction(action, payload);
    if (!psCommand) {
      return { success: false, error: `No PowerShell command mapped for action: ${action}` };
    }

    if (typeof window !== 'undefined' && window.electron?.executeSystemAction) {
      try {
        return await window.electron.executeSystemAction(action, {
          ...payload,
          cmd: { ps: psCommand, cmd: psCommand }
        });
      } catch (err: any) {
        return { success: false, error: err?.message || String(err) };
      }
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
    const { isSafeExternalUrl } = await import('./updaterService');
    if (!isSafeExternalUrl(url)) return false;

    if (isTauri()) {
      try {
        const res = await invoke<{ success: boolean }>('open_external', { url });
        if (res?.success) return true;
      } catch {
        // fallback below
      }
    }

    if (typeof window !== 'undefined' && window.electron?.openExternal) {
      const res = await window.electron.openExternal(url);
      if (res?.success) return true;
    }

    if (typeof document !== 'undefined') {
      const link = document.createElement('a');
      link.href = url;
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

  openWindowsSecuritySettings: async (): Promise<{ success: boolean; error?: string }> => {
    const res = await systemApi.executeSystemAction('defender-open-security');
    return {
      success: res.success,
      error: res.error || res.output?.replace(/^::ERROR::/, '')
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
