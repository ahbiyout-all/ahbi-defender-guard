import { sanitizeForPowerShell } from '@/utils/security';

function wrapTryCatch(body: string): string {
  return `
    try {
      ${body}
    } catch {
      Write-Output ("::ERROR::" + $_.Exception.Message)
      exit 1
    }
  `.trim();
}

export function getPowerShellCommandForAction(action: string, payload?: any): string {
  switch (action) {
    case 'defender-get-exclusions':
      return wrapTryCatch(`
        $pref = Get-MpPreference -ErrorAction Stop
        $paths = if ($pref -and $pref.ExclusionPath) { @($pref.ExclusionPath) } else { @() }
        $extensions = if ($pref -and $pref.ExclusionExtension) { @($pref.ExclusionExtension) } else { @() }
        $processes = if ($pref -and $pref.ExclusionProcess) { @($pref.ExclusionProcess) } else { @() }
        $res = @{
          paths = $paths
          extensions = $extensions
          processes = $processes
        }
        ConvertTo-Json $res -Compress
      `);

    case 'defender-get-status':
      return `
        try {
          $st = Get-MpComputerStatus -ErrorAction Stop
          $pref = $null
          try { $pref = Get-MpPreference -ErrorAction Stop } catch {}
          $svc = Get-Service -Name WinDefend -ErrorAction SilentlyContinue
          if ($st) {
            $res = @{
              realTimeProtectionEnabled = [bool]$st.RealTimeProtectionEnabled
              disableRealtimeMonitoringPref = if ($pref) { [bool]$pref.DisableRealtimeMonitoring } else { $null }
              antivirusEnabled = [bool]$st.AntivirusEnabled
              tamperProtected = [bool]$st.IsTamperProtected
              behaviorMonitorEnabled = [bool]$st.BehaviorMonitorEnabled
              ioavProtectionEnabled = [bool]$st.IoavProtectionEnabled
              serviceStatus = if ($svc) { [string]$svc.Status } else { '' }
              engineVersion = [string]$st.AMEngineVersion
              signatureVersion = [string]$st.AntivirusSignatureVersion
            }
            ConvertTo-Json $res -Compress
          } else {
            Write-Output "{}"
          }
        } catch {
          Write-Output "{}"
        }
      `.trim();

    case 'defender-add-exclusion': {
      const type = payload?.type;
      const value = sanitizeForPowerShell(String(payload?.value || ''));
      if (!value) return '';
      if (type === 'path') return wrapTryCatch(`Add-MpPreference -ExclusionPath "${value}" -ErrorAction Stop`);
      if (type === 'extension') return wrapTryCatch(`Add-MpPreference -ExclusionExtension "${value}" -ErrorAction Stop`);
      if (type === 'process') return wrapTryCatch(`Add-MpPreference -ExclusionProcess "${value}" -ErrorAction Stop`);
      return '';
    }

    case 'defender-remove-exclusion': {
      const type = payload?.type;
      const value = sanitizeForPowerShell(String(payload?.value || ''));
      if (!value) return '';
      if (type === 'path') return wrapTryCatch(`Remove-MpPreference -ExclusionPath "${value}" -ErrorAction Stop`);
      if (type === 'extension') return wrapTryCatch(`Remove-MpPreference -ExclusionExtension "${value}" -ErrorAction Stop`);
      if (type === 'process') return wrapTryCatch(`Remove-MpPreference -ExclusionProcess "${value}" -ErrorAction Stop`);
      return '';
    }

    case 'defender-bulk-add': {
      const paths: string[] = Array.isArray(payload?.paths) ? payload.paths : [];
      const extensions: string[] = Array.isArray(payload?.extensions) ? payload.extensions : [];
      const processes: string[] = Array.isArray(payload?.processes) ? payload.processes : [];
      const cmds: string[] = [];

      if (paths.length > 0) {
        const formatted = paths.map((p) => `"${sanitizeForPowerShell(String(p))}"`).join(', ');
        cmds.push(`Add-MpPreference -ExclusionPath @(${formatted}) -ErrorAction Stop`);
      }
      if (extensions.length > 0) {
        const formatted = extensions.map((e) => `"${sanitizeForPowerShell(String(e))}"`).join(', ');
        cmds.push(`Add-MpPreference -ExclusionExtension @(${formatted}) -ErrorAction Stop`);
      }
      if (processes.length > 0) {
        const formatted = processes.map((pr) => `"${sanitizeForPowerShell(String(pr))}"`).join(', ');
        cmds.push(`Add-MpPreference -ExclusionProcess @(${formatted}) -ErrorAction Stop`);
      }
      if (cmds.length === 0) return '';
      return wrapTryCatch(cmds.join('\n      '));
    }

    case 'defender-bulk-remove': {
      const paths: string[] = Array.isArray(payload?.paths) ? payload.paths : [];
      const extensions: string[] = Array.isArray(payload?.extensions) ? payload.extensions : [];
      const processes: string[] = Array.isArray(payload?.processes) ? payload.processes : [];
      const cmds: string[] = [];

      if (paths.length > 0) {
        const formatted = paths.map((p) => `"${sanitizeForPowerShell(String(p))}"`).join(', ');
        cmds.push(`Remove-MpPreference -ExclusionPath @(${formatted}) -ErrorAction Stop`);
      }
      if (extensions.length > 0) {
        const formatted = extensions.map((e) => `"${sanitizeForPowerShell(String(e))}"`).join(', ');
        cmds.push(`Remove-MpPreference -ExclusionExtension @(${formatted}) -ErrorAction Stop`);
      }
      if (processes.length > 0) {
        const formatted = processes.map((pr) => `"${sanitizeForPowerShell(String(pr))}"`).join(', ');
        cmds.push(`Remove-MpPreference -ExclusionProcess @(${formatted}) -ErrorAction Stop`);
      }
      if (cmds.length === 0) return '';
      return wrapTryCatch(cmds.join('\n      '));
    }

    case 'defender-clear-all':
      return wrapTryCatch(`
        $pref = Get-MpPreference -ErrorAction Stop
        if ($pref.ExclusionPath) { Remove-MpPreference -ExclusionPath @($pref.ExclusionPath) -ErrorAction Stop }
        if ($pref.ExclusionExtension) { Remove-MpPreference -ExclusionExtension @($pref.ExclusionExtension) -ErrorAction Stop }
        if ($pref.ExclusionProcess) { Remove-MpPreference -ExclusionProcess @($pref.ExclusionProcess) -ErrorAction Stop }
        Write-Output "CLEARED"
      `);

    case 'system-get-processes':
      return wrapTryCatch(`
        $procs = Get-Process -ErrorAction SilentlyContinue |
          Where-Object { $_.ProcessName -and $_.ProcessName -notin @('Idle', 'System', 'Registry', 'Memory Compression', 'Secure System') } |
          Group-Object ProcessName |
          ForEach-Object {
            $first = $_.Group | Select-Object -First 1
            $exePath = ''
            try { if ($first.Path) { $exePath = [string]$first.Path } } catch {}
            $exeName = if ($exePath) { [System.IO.Path]::GetFileName($exePath) } elseif ($_.Name -match '\.exe$') { $_.Name } else { "$($_.Name).exe" }
            $memSum = ($_.Group | Measure-Object -Property WorkingSet64 -Sum).Sum
            [PSCustomObject]@{
              name = $exeName
              count = $_.Count
              path = $exePath
              memoryMb = if ($memSum) { [math]::Round(([double]$memSum / 1MB), 1) } else { 0 }
            }
          } |
          Sort-Object name
        if (-not $procs) {
          Write-Output "[]"
        } else {
          ConvertTo-Json -InputObject @($procs) -Compress
        }
      `);

    case 'defender-stop-protection': {
      const includeExtra = Boolean(payload?.includeExtra);
      const extraBlock = includeExtra
        ? `try { Set-MpPreference -DisableBehaviorMonitoring $true -DisableIOAVProtection $true -ErrorAction Stop } catch {}`
        : '';
      return wrapTryCatch(`
        Set-MpPreference -DisableRealtimeMonitoring $true -ErrorAction Stop
        ${extraBlock}
        $st = $null
        for ($i = 0; $i -lt 24; $i++) {
          Start-Sleep -Milliseconds 250
          $st = Get-MpComputerStatus -ErrorAction Stop
          if ($st -and -not [bool]$st.RealTimeProtectionEnabled) {
            break
          }
          if ($i -eq 8) {
            try { Set-MpPreference -DisableRealtimeMonitoring $true -ErrorAction SilentlyContinue } catch {}
          }
        }
        if (-not $st) { $st = Get-MpComputerStatus -ErrorAction Stop }
        $pref = $null
        try { $pref = Get-MpPreference -ErrorAction Stop } catch {}
        $svc = Get-Service -Name WinDefend -ErrorAction SilentlyContinue
        $res = @{
          realTimeProtectionEnabled = [bool]$st.RealTimeProtectionEnabled
          disableRealtimeMonitoringPref = if ($pref) { [bool]$pref.DisableRealtimeMonitoring } else { $null }
          antivirusEnabled = [bool]$st.AntivirusEnabled
          tamperProtected = [bool]$st.IsTamperProtected
          behaviorMonitorEnabled = [bool]$st.BehaviorMonitorEnabled
          ioavProtectionEnabled = [bool]$st.IoavProtectionEnabled
          serviceStatus = if ($svc) { [string]$svc.Status } else { '' }
          engineVersion = [string]$st.AMEngineVersion
          signatureVersion = [string]$st.AntivirusSignatureVersion
        }
        ConvertTo-Json $res -Compress
      `);
    }

    case 'defender-start-protection': {
      const includeExtra = Boolean(payload?.includeExtra);
      const extraBlock = includeExtra
        ? `try { Set-MpPreference -DisableBehaviorMonitoring $false -DisableIOAVProtection $false -ErrorAction Stop } catch {}`
        : '';
      return wrapTryCatch(`
        Set-MpPreference -DisableRealtimeMonitoring $false -ErrorAction Stop
        ${extraBlock}
        $st = $null
        for ($i = 0; $i -lt 24; $i++) {
          Start-Sleep -Milliseconds 250
          $st = Get-MpComputerStatus -ErrorAction Stop
          if ($st -and [bool]$st.RealTimeProtectionEnabled) {
            break
          }
          if ($i -eq 8) {
            try { Set-MpPreference -DisableRealtimeMonitoring $false -ErrorAction SilentlyContinue } catch {}
          }
        }
        if (-not $st) { $st = Get-MpComputerStatus -ErrorAction Stop }
        $pref = $null
        try { $pref = Get-MpPreference -ErrorAction Stop } catch {}
        $svc = Get-Service -Name WinDefend -ErrorAction SilentlyContinue
        $res = @{
          realTimeProtectionEnabled = [bool]$st.RealTimeProtectionEnabled
          disableRealtimeMonitoringPref = if ($pref) { [bool]$pref.DisableRealtimeMonitoring } else { $null }
          antivirusEnabled = [bool]$st.AntivirusEnabled
          tamperProtected = [bool]$st.IsTamperProtected
          behaviorMonitorEnabled = [bool]$st.BehaviorMonitorEnabled
          ioavProtectionEnabled = [bool]$st.IoavProtectionEnabled
          serviceStatus = if ($svc) { [string]$svc.Status } else { '' }
          engineVersion = [string]$st.AMEngineVersion
          signatureVersion = [string]$st.AntivirusSignatureVersion
        }
        ConvertTo-Json $res -Compress
      `);
    }

    case 'defender-open-security':
      return wrapTryCatch(`Start-Process "windowsdefender://threatsettings" -ErrorAction Stop`);

    default:
      return '';
  }
}