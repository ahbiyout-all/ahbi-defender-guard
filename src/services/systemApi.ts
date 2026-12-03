import { DefenderExclusions, DefenderStatus } from '@/types';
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

function getWebDefenderStatus(): DefenderStatus {
  return {
    realTimeProtectionEnabled: true,
    antivirusEnabled: true,
    tamperProtected: true,
    engineVersion: '1.1.24090.11',
    signatureVersion: '1.419.512.0',
    lastSynced: new Date().toLocaleTimeString()
  };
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
