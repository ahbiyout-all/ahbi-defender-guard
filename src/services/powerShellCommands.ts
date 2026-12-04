import { isValidIpOrCidr, sanitizeForPowerShell } from '@/utils/security';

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

const DEFENDER_SECURITY_SNAPSHOT_SCRIPT = `
  $st = Get-MpComputerStatus -ErrorAction Stop
  $pref = Get-MpPreference -ErrorAction Stop
  $svc = Get-Service -Name WinDefend -ErrorAction SilentlyContinue
  $notifSuppress = $false
  try {
    $uxReg = Get-ItemProperty -Path 'HKLM:\\SOFTWARE\\Policies\\Microsoft\\Windows Defender\\UX Configuration' -Name 'Notification_Suppress' -ErrorAction SilentlyContinue
    if ($uxReg -and [int]$uxReg.Notification_Suppress -eq 1) { $notifSuppress = $true }
  } catch {}
  $threats = @()
  try {
    $catalog = @{}
    $allThreats = Get-MpThreat -ErrorAction SilentlyContinue
    if ($allThreats) {
      foreach ($t in @($allThreats)) {
        $catalog[[string]$t.ThreatID] = $t
      }
    }
    $detections = Get-MpThreatDetection -ErrorAction SilentlyContinue | Sort-Object InitialDetectionTime -Descending | Select-Object -First 15
    if ($detections) {
      foreach ($d in @($detections)) {
        if (-not $d) { continue }
        $tInfo = $catalog[[string]$d.ThreatID]
        $tName = if ($tInfo -and $tInfo.ThreatName) { [string]$tInfo.ThreatName } else { "Threat #$($d.ThreatID)" }
        $tSev = if ($tInfo -and $tInfo.SeverityID -ne $null) { [string]$tInfo.SeverityID } else { '' }
        $tRes = if ($d.Resources) { @($d.Resources | ForEach-Object { [string]$_ }) | Select-Object -First 3 } else { @() }
        $tTime = if ($d.InitialDetectionTime) { ([datetime]$d.InitialDetectionTime).ToString('yyyy-MM-dd HH:mm') } else { '' }
        $threats += @{
          id = [string]$d.DetectionID
          name = $tName
          severity = $tSev
          time = $tTime
          resources = $tRes
          actionSuccess = [bool]$d.ActionSuccess
        }
      }
    }
  } catch {}
  $sigUpdated = if ($st.AntivirusSignatureLastUpdated) { ([datetime]$st.AntivirusSignatureLastUpdated).ToString('yyyy-MM-dd HH:mm') } else { '' }
  $quickEnd = if ($st.QuickScanEndTime) { ([datetime]$st.QuickScanEndTime).ToString('yyyy-MM-dd HH:mm') } else { '' }
  $fullEnd = if ($st.FullScanEndTime) { ([datetime]$st.FullScanEndTime).ToString('yyyy-MM-dd HH:mm') } else { '' }
  $res = @{
    status = @{
      realTimeProtectionEnabled = [bool]$st.RealTimeProtectionEnabled
      disableRealtimeMonitoringPref = [bool]$pref.DisableRealtimeMonitoring
      antivirusEnabled = [bool]$st.AntivirusEnabled
      tamperProtected = [bool]$st.IsTamperProtected
      behaviorMonitorEnabled = [bool]$st.BehaviorMonitorEnabled
      ioavProtectionEnabled = [bool]$st.IoavProtectionEnabled
      serviceStatus = if ($svc) { [string]$svc.Status } else { '' }
      engineVersion = [string]$st.AMEngineVersion
      signatureVersion = [string]$st.AntivirusSignatureVersion
    }
    disableBehaviorMonitoringPref = [bool]$pref.DisableBehaviorMonitoring
    disableIOAVProtectionPref = [bool]$pref.DisableIOAVProtection
    mapsReporting = [string]$pref.MAPSReporting
    submitSamplesConsent = [string]$pref.SubmitSamplesConsent
    disableBlockAtFirstSeen = [bool]$pref.DisableBlockAtFirstSeen
    cloudBlockLevel = [string]$pref.CloudBlockLevel
    notificationsSuppressed = $notifSuppress
    controlledFolderAccess = [string]$pref.EnableControlledFolderAccess
    protectedFolders = if ($pref.ControlledFolderAccessProtectedFolders) { @($pref.ControlledFolderAccessProtectedFolders) } else { @() }
    allowedApps = if ($pref.ControlledFolderAccessAllowedApplications) { @($pref.ControlledFolderAccessAllowedApplications) } else { @() }
    puaProtection = [string]$pref.PUAProtection
    networkProtection = [string]$pref.EnableNetworkProtection
    scanAvgCpuLoadFactor = if ($pref.ScanAvgCPULoadFactor -ne $null) { [int]$pref.ScanAvgCPULoadFactor } else { 50 }
    disableArchiveScanning = [bool]$pref.DisableArchiveScanning
    disableScriptScanning = [bool]$pref.DisableScriptScanning
    disableRemovableDriveScanning = [bool]$pref.DisableRemovableDriveScanning
    disableScanningMappedNetworkDrives = [bool]$pref.DisableScanningMappedNetworkDrivesForFullScan
    disableEmailScanning = [bool]$pref.DisableEmailScanning
    exclusionIpAddresses = if ($pref.ExclusionIpAddress) { @($pref.ExclusionIpAddress) } else { @() }
    signatureLastUpdated = $sigUpdated
    quickScanEndTime = $quickEnd
    fullScanEndTime = $fullEnd
    recentThreats = $threats
  }
  ConvertTo-Json $res -Depth 4 -Compress
`;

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

    case 'defender-open-security': {
      const target = String(payload?.target || 'threatsettings');
      const allowedTargets = new Set(['threatsettings', 'threat', 'ransomwareprotection', 'protectionhistory']);
      const safeTarget = allowedTargets.has(target) ? target : 'threatsettings';
      return wrapTryCatch(`Start-Process "windowsdefender://${safeTarget}" -ErrorAction Stop`);
    }

    case 'defender-get-security-config':
      return wrapTryCatch(DEFENDER_SECURITY_SNAPSHOT_SCRIPT);

    case 'defender-set-preference': {
      const key = String(payload?.key || '');
      const val = payload?.value;
      const boolKeys = new Set([
        'DisableRealtimeMonitoring',
        'DisableBehaviorMonitoring',
        'DisableIOAVProtection',
        'DisableBlockAtFirstSeen',
        'DisableArchiveScanning',
        'DisableScriptScanning',
        'DisableRemovableDriveScanning',
        'DisableScanningMappedNetworkDrivesForFullScan',
        'DisableEmailScanning'
      ]);
      const enumMap: Record<string, Set<string>> = {
        MAPSReporting: new Set(['Disabled', 'Basic', 'Advanced']),
        SubmitSamplesConsent: new Set(['AlwaysPrompt', 'SendSafeSamples', 'NeverSend', 'SendAllSamples']),
        CloudBlockLevel: new Set(['Default', 'High', 'HighPlus', 'ZeroTolerance']),
        EnableControlledFolderAccess: new Set(['Disabled', 'Enabled', 'AuditMode']),
        PUAProtection: new Set(['Disabled', 'Enabled', 'AuditMode']),
        EnableNetworkProtection: new Set(['Disabled', 'Enabled', 'AuditMode'])
      };

      if (boolKeys.has(key)) {
        const psBool = Boolean(val) ? '$true' : '$false';
        if (key === 'DisableRealtimeMonitoring') {
          const wantDisabled = Boolean(val);
          return wrapTryCatch(`
            Set-MpPreference -DisableRealtimeMonitoring ${psBool} -ErrorAction Stop
            for ($i = 0; $i -lt 24; $i++) {
              Start-Sleep -Milliseconds 250
              $chk = Get-MpComputerStatus -ErrorAction Stop
              if ($chk -and ([bool]$chk.RealTimeProtectionEnabled -eq ${wantDisabled ? '$false' : '$true'})) {
                break
              }
              if ($i -eq 8) {
                try { Set-MpPreference -DisableRealtimeMonitoring ${psBool} -ErrorAction SilentlyContinue } catch {}
              }
            }
            ${DEFENDER_SECURITY_SNAPSHOT_SCRIPT}
          `);
        }
        return wrapTryCatch(`
          Set-MpPreference -${key} ${psBool} -ErrorAction Stop
          Start-Sleep -Milliseconds 300
          ${DEFENDER_SECURITY_SNAPSHOT_SCRIPT}
        `);
      }

      if (key in enumMap && typeof val === 'string' && enumMap[key].has(val)) {
        return wrapTryCatch(`
          Set-MpPreference -${key} ${val} -ErrorAction Stop
          Start-Sleep -Milliseconds 300
          ${DEFENDER_SECURITY_SNAPSHOT_SCRIPT}
        `);
      }

      if (key === 'ScanAvgCPULoadFactor') {
        const rawNum = Number(val);
        const pct = !Number.isFinite(rawNum)
          ? 50
          : Math.round(rawNum) === 0
            ? 0
            : Math.min(100, Math.max(5, Math.round(rawNum)));
        return wrapTryCatch(`
          Set-MpPreference -ScanAvgCPULoadFactor ${pct} -ErrorAction Stop
          Start-Sleep -Milliseconds 250
          ${DEFENDER_SECURITY_SNAPSHOT_SCRIPT}
        `);
      }

      return '';
    }

    case 'defender-set-notification-policy': {
      const suppressVal = payload?.suppress ? 1 : 0;
      return wrapTryCatch(`
        $regPath = 'HKLM:\\SOFTWARE\\Policies\\Microsoft\\Windows Defender\\UX Configuration'
        if (-not (Test-Path $regPath)) {
          New-Item -Path $regPath -Force -ErrorAction Stop | Out-Null
        }
        New-ItemProperty -Path $regPath -Name 'Notification_Suppress' -Value ${suppressVal} -PropertyType DWord -Force -ErrorAction Stop | Out-Null
        Start-Sleep -Milliseconds 200
        ${DEFENDER_SECURITY_SNAPSHOT_SCRIPT}
      `);
    }

    case 'defender-manage-cfa-list': {
      const listType = String(payload?.listType || '');
      const operation = payload?.operation === 'remove' ? 'Remove-MpPreference' : 'Add-MpPreference';
      const rawValue = String(payload?.value || '').trim().replace(/^["']+|["']+$/g, '').trim();
      if (!rawValue) return '';

      if (listType === 'exclusionIp') {
        if (!isValidIpOrCidr(rawValue)) return '';
        const safeIp = sanitizeForPowerShell(rawValue);
        return wrapTryCatch(`
          ${operation} -ExclusionIpAddress "${safeIp}" -ErrorAction Stop
          Start-Sleep -Milliseconds 200
          ${DEFENDER_SECURITY_SNAPSHOT_SCRIPT}
        `);
      }

      const safeVal = sanitizeForPowerShell(rawValue);
      if (!safeVal) return '';

      if (listType === 'protectedFolder') {
        return wrapTryCatch(`
          ${operation} -ControlledFolderAccessProtectedFolders "${safeVal}" -ErrorAction Stop
          Start-Sleep -Milliseconds 200
          ${DEFENDER_SECURITY_SNAPSHOT_SCRIPT}
        `);
      }

      if (listType === 'allowedApp') {
        return wrapTryCatch(`
          ${operation} -ControlledFolderAccessAllowedApplications "${safeVal}" -ErrorAction Stop
          Start-Sleep -Milliseconds 200
          ${DEFENDER_SECURITY_SNAPSHOT_SCRIPT}
        `);
      }

      return '';
    }

    case 'defender-run-scan': {
      const scanType = String(payload?.scanType || 'QuickScan');
      if (scanType === 'QuickScan') {
        return wrapTryCatch(`
          Start-MpScan -ScanType QuickScan -ErrorAction Stop
          ${DEFENDER_SECURITY_SNAPSHOT_SCRIPT}
        `);
      }
      if (scanType === 'FullScan') {
        return wrapTryCatch(`
          Start-Process "$PSHOME\\powershell.exe" -ArgumentList '-NoProfile -ExecutionPolicy Bypass -Command "Start-MpScan -ScanType FullScan"' -WindowStyle Minimized -ErrorAction Stop
          ${DEFENDER_SECURITY_SNAPSHOT_SCRIPT}
        `);
      }
      if (scanType === 'CustomScan') {
        const cleanedPath = String(payload?.scanPath || '').trim().replace(/^["']+|["']+$/g, '').trim();
        const safePath = sanitizeForPowerShell(cleanedPath);
        if (!safePath) return '';
        return wrapTryCatch(`
          Start-MpScan -ScanType CustomScan -ScanPath "${safePath}" -ErrorAction Stop
          ${DEFENDER_SECURITY_SNAPSHOT_SCRIPT}
        `);
      }
      if (scanType === 'OfflineScan') {
        return wrapTryCatch(`
          Start-MpWDOScan -ErrorAction Stop
          ${DEFENDER_SECURITY_SNAPSHOT_SCRIPT}
        `);
      }
      return '';
    }

    case 'defender-update-signatures':
      return wrapTryCatch(`
        Update-MpSignature -ErrorAction Stop
        Start-Sleep -Milliseconds 300
        ${DEFENDER_SECURITY_SNAPSHOT_SCRIPT}
      `);

    case 'defender-clear-threat-history':
      return wrapTryCatch(`
        Remove-MpThreat -ErrorAction Stop
        Start-Sleep -Milliseconds 250
        ${DEFENDER_SECURITY_SNAPSHOT_SCRIPT}
      `);

    case 'defender-reset-security-defaults':
      return wrapTryCatch(`
        try { Set-MpPreference -DisableRealtimeMonitoring $false -ErrorAction SilentlyContinue } catch {}
        try { Set-MpPreference -DisableBehaviorMonitoring $false -ErrorAction SilentlyContinue } catch {}
        try { Set-MpPreference -DisableIOAVProtection $false -ErrorAction SilentlyContinue } catch {}
        try { Set-MpPreference -MAPSReporting Advanced -ErrorAction SilentlyContinue } catch {}
        try { Set-MpPreference -SubmitSamplesConsent SendSafeSamples -ErrorAction SilentlyContinue } catch {}
        try { Set-MpPreference -DisableBlockAtFirstSeen $false -ErrorAction SilentlyContinue } catch {}
        try { Set-MpPreference -CloudBlockLevel Default -ErrorAction SilentlyContinue } catch {}
        try { Set-MpPreference -EnableControlledFolderAccess Disabled -ErrorAction SilentlyContinue } catch {}
        try { Set-MpPreference -PUAProtection Enabled -ErrorAction SilentlyContinue } catch {}
        try { Set-MpPreference -EnableNetworkProtection Disabled -ErrorAction SilentlyContinue } catch {}
        try { Set-MpPreference -ScanAvgCPULoadFactor 50 -ErrorAction SilentlyContinue } catch {}
        try { Set-MpPreference -DisableArchiveScanning $false -ErrorAction SilentlyContinue } catch {}
        try { Set-MpPreference -DisableScriptScanning $false -ErrorAction SilentlyContinue } catch {}
        try { Set-MpPreference -DisableRemovableDriveScanning $true -ErrorAction SilentlyContinue } catch {}
        try { Set-MpPreference -DisableScanningMappedNetworkDrivesForFullScan $true -ErrorAction SilentlyContinue } catch {}
        try { Set-MpPreference -DisableEmailScanning $true -ErrorAction SilentlyContinue } catch {}
        try {
          $regPath = 'HKLM:\\SOFTWARE\\Policies\\Microsoft\\Windows Defender\\UX Configuration'
          if (Test-Path $regPath) {
            Remove-ItemProperty -Path $regPath -Name 'Notification_Suppress' -ErrorAction SilentlyContinue
          }
        } catch {}
        for ($i = 0; $i -lt 24; $i++) {
          Start-Sleep -Milliseconds 250
          $chk = Get-MpComputerStatus -ErrorAction SilentlyContinue
          if ($chk -and [bool]$chk.RealTimeProtectionEnabled) { break }
          if ($i -eq 8) {
            try { Set-MpPreference -DisableRealtimeMonitoring $false -ErrorAction SilentlyContinue } catch {}
          }
        }
        ${DEFENDER_SECURITY_SNAPSHOT_SCRIPT}
      `);

    default:
      return '';
  }
}