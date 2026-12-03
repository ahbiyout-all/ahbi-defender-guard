import { sanitizeForPowerShell } from '@/utils/security';

export function getPowerShellCommandForAction(action: string, payload?: any): string {
  switch (action) {
    case 'defender-get-exclusions':
      return `
        $pref = Get-MpPreference -ErrorAction SilentlyContinue
        $paths = if ($pref -and $pref.ExclusionPath) { @($pref.ExclusionPath) } else { @() }
        $extensions = if ($pref -and $pref.ExclusionExtension) { @($pref.ExclusionExtension) } else { @() }
        $processes = if ($pref -and $pref.ExclusionProcess) { @($pref.ExclusionProcess) } else { @() }
        $res = @{
          paths = $paths
          extensions = $extensions
          processes = $processes
        }
        ConvertTo-Json $res -Compress
      `.trim();

    case 'defender-get-status':
      return `
        $st = Get-MpComputerStatus -ErrorAction SilentlyContinue
        if ($st) {
          $res = @{
            realTimeProtectionEnabled = [bool]$st.RealTimeProtectionEnabled
            antivirusEnabled = [bool]$st.AntivirusEnabled
            tamperProtected = [bool]$st.IsTamperProtected
            engineVersion = [string]$st.AMEngineVersion
            signatureVersion = [string]$st.AntivirusSignatureVersion
          }
          ConvertTo-Json $res -Compress
        } else {
          Write-Output "{}"
        }
      `.trim();

    case 'defender-add-exclusion': {
      const type = payload?.type;
      const value = sanitizeForPowerShell(String(payload?.value || ''));
      if (!value) return '';
      if (type === 'path') return `Add-MpPreference -ExclusionPath "${value}" -ErrorAction Stop`;
      if (type === 'extension') return `Add-MpPreference -ExclusionExtension "${value}" -ErrorAction Stop`;
      if (type === 'process') return `Add-MpPreference -ExclusionProcess "${value}" -ErrorAction Stop`;
      return '';
    }

    case 'defender-remove-exclusion': {
      const type = payload?.type;
      const value = sanitizeForPowerShell(String(payload?.value || ''));
      if (!value) return '';
      if (type === 'path') return `Remove-MpPreference -ExclusionPath "${value}" -ErrorAction Stop`;
      if (type === 'extension') return `Remove-MpPreference -ExclusionExtension "${value}" -ErrorAction Stop`;
      if (type === 'process') return `Remove-MpPreference -ExclusionProcess "${value}" -ErrorAction Stop`;
      return '';
    }

    case 'defender-bulk-add': {
      const paths: string[] = Array.isArray(payload?.paths) ? payload.paths : [];
      const extensions: string[] = Array.isArray(payload?.extensions) ? payload.extensions : [];
      const processes: string[] = Array.isArray(payload?.processes) ? payload.processes : [];
      const cmds: string[] = [];

      if (paths.length > 0) {
        const formatted = paths.map((p) => `"${sanitizeForPowerShell(p)}"`).join(', ');
        cmds.push(`Add-MpPreference -ExclusionPath @(${formatted}) -ErrorAction SilentlyContinue`);
      }
      if (extensions.length > 0) {
        const formatted = extensions.map((e) => `"${sanitizeForPowerShell(e)}"`).join(', ');
        cmds.push(`Add-MpPreference -ExclusionExtension @(${formatted}) -ErrorAction SilentlyContinue`);
      }
      if (processes.length > 0) {
        const formatted = processes.map((pr) => `"${sanitizeForPowerShell(pr)}"`).join(', ');
        cmds.push(`Add-MpPreference -ExclusionProcess @(${formatted}) -ErrorAction SilentlyContinue`);
      }
      return cmds.join('; ');
    }

    case 'defender-bulk-remove': {
      const paths: string[] = Array.isArray(payload?.paths) ? payload.paths : [];
      const extensions: string[] = Array.isArray(payload?.extensions) ? payload.extensions : [];
      const processes: string[] = Array.isArray(payload?.processes) ? payload.processes : [];
      const cmds: string[] = [];

      if (paths.length > 0) {
        const formatted = paths.map((p) => `"${sanitizeForPowerShell(p)}"`).join(', ');
        cmds.push(`Remove-MpPreference -ExclusionPath @(${formatted}) -ErrorAction SilentlyContinue`);
      }
      if (extensions.length > 0) {
        const formatted = extensions.map((e) => `"${sanitizeForPowerShell(e)}"`).join(', ');
        cmds.push(`Remove-MpPreference -ExclusionExtension @(${formatted}) -ErrorAction SilentlyContinue`);
      }
      if (processes.length > 0) {
        const formatted = processes.map((pr) => `"${sanitizeForPowerShell(pr)}"`).join(', ');
        cmds.push(`Remove-MpPreference -ExclusionProcess @(${formatted}) -ErrorAction SilentlyContinue`);
      }
      return cmds.join('; ');
    }

    case 'defender-clear-all':
      return `
        $pref = Get-MpPreference -ErrorAction SilentlyContinue
        if ($pref.ExclusionPath) { Remove-MpPreference -ExclusionPath $pref.ExclusionPath -ErrorAction SilentlyContinue }
        if ($pref.ExclusionExtension) { Remove-MpPreference -ExclusionExtension $pref.ExclusionExtension -ErrorAction SilentlyContinue }
        if ($pref.ExclusionProcess) { Remove-MpPreference -ExclusionProcess $pref.ExclusionProcess -ErrorAction SilentlyContinue }
        Write-Output "CLEARED"
      `.trim();

    default:
      return '';
  }
}