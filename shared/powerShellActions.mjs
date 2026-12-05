/**
 * Shared PowerShell command builder and sanitization helpers (ES Module)
 * Loaded by Electron main.js (trusted IPC command generation) and frontend/Tauri service.
 */

export function sanitizeForPowerShell(input) {
  if (!input) return '';
  return String(input)
    .replace(/[\r\n\0\u2028\u2029]/g, '')
    .replace(/[\u201C\u201D\u201E\u2033]/g, '"')
    .replace(/[\u2018\u2019\u201A\u2032]/g, "'")
    .replace(/`/g, '``')
    .replace(/"/g, '`"')
    .replace(/\$/g, '`$');
}

export function isValidIpOrCidr(value) {
  const trimmed = String(value || '').trim();
  if (!trimmed || trimmed.length > 64) return false;
  const ipv4Cidr = /^((25[0-5]|2[0-4]\d|1?\d?\d)\.){3}(25[0-5]|2[0-4]\d|1?\d?\d)(\/([0-9]|[12]\d|3[0-2]))?$/;
  const ipv6Cidr = /^[0-9a-fA-F:]+(\/(12[0-8]|1[01]\d|[1-9]?\d))?$/;
  if (ipv4Cidr.test(trimmed)) return true;
  if (trimmed.includes(':') && ipv6Cidr.test(trimmed) && trimmed.split(':').length >= 3) return true;
  return false;
}

function wrapTryCatch(body) {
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

const DEFENDER_EXCLUSIONS_SNAPSHOT_SCRIPT = `
  Start-Sleep -Milliseconds 100
  $pref = Get-MpPreference -ErrorAction Stop
  $st = $null
  try { $st = Get-MpComputerStatus -ErrorAction SilentlyContinue } catch {}
  $svc = Get-Service -Name WinDefend -ErrorAction SilentlyContinue
  $paths = if ($pref -and $pref.ExclusionPath) { @($pref.ExclusionPath) } else { @() }
  $extensions = if ($pref -and $pref.ExclusionExtension) { @($pref.ExclusionExtension) } else { @() }
  $processes = if ($pref -and $pref.ExclusionProcess) { @($pref.ExclusionProcess) } else { @() }
  $res = @{
    exclusions = @{
      paths = $paths
      extensions = $extensions
      processes = $processes
    }
    status = if ($st) {
      @{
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
    } else { $null }
  }
  ConvertTo-Json $res -Depth 4 -Compress
`;

export function getPowerShellCommandForAction(action, payload) {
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
      const type = payload && payload.type;
      const cleaned = String((payload && payload.value) || '').trim().replace(/^["']+|["']+$/g, '').trim();
      const value = sanitizeForPowerShell(cleaned);
      if (!value) return '';
      if (type === 'path') {
        return wrapTryCatch(`Add-MpPreference -ExclusionPath "${value}" -ErrorAction Stop\n${DEFENDER_EXCLUSIONS_SNAPSHOT_SCRIPT}`);
      }
      if (type === 'extension') {
        return wrapTryCatch(`Add-MpPreference -ExclusionExtension "${value}" -ErrorAction Stop\n${DEFENDER_EXCLUSIONS_SNAPSHOT_SCRIPT}`);
      }
      if (type === 'process') {
        return wrapTryCatch(`Add-MpPreference -ExclusionProcess "${value}" -ErrorAction Stop\n${DEFENDER_EXCLUSIONS_SNAPSHOT_SCRIPT}`);
      }
      return '';
    }

    case 'defender-remove-exclusion': {
      const type = payload && payload.type;
      const cleaned = String((payload && payload.value) || '').trim().replace(/^["']+|["']+$/g, '').trim();
      const value = sanitizeForPowerShell(cleaned);
      if (!value) return '';
      if (type === 'path') {
        return wrapTryCatch(`Remove-MpPreference -ExclusionPath "${value}" -ErrorAction Stop\n${DEFENDER_EXCLUSIONS_SNAPSHOT_SCRIPT}`);
      }
      if (type === 'extension') {
        return wrapTryCatch(`Remove-MpPreference -ExclusionExtension "${value}" -ErrorAction Stop\n${DEFENDER_EXCLUSIONS_SNAPSHOT_SCRIPT}`);
      }
      if (type === 'process') {
        return wrapTryCatch(`Remove-MpPreference -ExclusionProcess "${value}" -ErrorAction Stop\n${DEFENDER_EXCLUSIONS_SNAPSHOT_SCRIPT}`);
      }
      return '';
    }

    case 'defender-bulk-add': {
      const paths = Array.isArray(payload && payload.paths) ? payload.paths : [];
      const extensions = Array.isArray(payload && payload.extensions) ? payload.extensions : [];
      const processes = Array.isArray(payload && payload.processes) ? payload.processes : [];
      const cmds = [];

      if (paths.length > 0) {
        const formatted = paths.map((p) => `"${sanitizeForPowerShell(String(p).trim())}"`).join(', ');
        cmds.push(`Add-MpPreference -ExclusionPath @(${formatted}) -ErrorAction Stop`);
      }
      if (extensions.length > 0) {
        const formatted = extensions.map((e) => `"${sanitizeForPowerShell(String(e).trim())}"`).join(', ');
        cmds.push(`Add-MpPreference -ExclusionExtension @(${formatted}) -ErrorAction Stop`);
      }
      if (processes.length > 0) {
        const formatted = processes.map((pr) => `"${sanitizeForPowerShell(String(pr).trim())}"`).join(', ');
        cmds.push(`Add-MpPreference -ExclusionProcess @(${formatted}) -ErrorAction Stop`);
      }
      if (cmds.length === 0) return '';
      return wrapTryCatch(`${cmds.join('\n      ')}\n${DEFENDER_EXCLUSIONS_SNAPSHOT_SCRIPT}`);
    }

    case 'defender-bulk-remove': {
      const paths = Array.isArray(payload && payload.paths) ? payload.paths : [];
      const extensions = Array.isArray(payload && payload.extensions) ? payload.extensions : [];
      const processes = Array.isArray(payload && payload.processes) ? payload.processes : [];
      const cmds = [];

      if (paths.length > 0) {
        const formatted = paths.map((p) => `"${sanitizeForPowerShell(String(p).trim())}"`).join(', ');
        cmds.push(`Remove-MpPreference -ExclusionPath @(${formatted}) -ErrorAction Stop`);
      }
      if (extensions.length > 0) {
        const formatted = extensions.map((e) => `"${sanitizeForPowerShell(String(e).trim())}"`).join(', ');
        cmds.push(`Remove-MpPreference -ExclusionExtension @(${formatted}) -ErrorAction Stop`);
      }
      if (processes.length > 0) {
        const formatted = processes.map((pr) => `"${sanitizeForPowerShell(String(pr).trim())}"`).join(', ');
        cmds.push(`Remove-MpPreference -ExclusionProcess @(${formatted}) -ErrorAction Stop`);
      }
      if (cmds.length === 0) return '';
      return wrapTryCatch(`${cmds.join('\n      ')}\n${DEFENDER_EXCLUSIONS_SNAPSHOT_SCRIPT}`);
    }

    case 'defender-clear-all':
      return wrapTryCatch(`
        $pref = Get-MpPreference -ErrorAction Stop
        if ($pref.ExclusionPath) { Remove-MpPreference -ExclusionPath @($pref.ExclusionPath) -ErrorAction Stop }
        if ($pref.ExclusionExtension) { Remove-MpPreference -ExclusionExtension @($pref.ExclusionExtension) -ErrorAction Stop }
        if ($pref.ExclusionProcess) { Remove-MpPreference -ExclusionProcess @($pref.ExclusionProcess) -ErrorAction Stop }
        ${DEFENDER_EXCLUSIONS_SNAPSHOT_SCRIPT}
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
            $exeName = if ($exePath) { [System.IO.Path]::GetFileName($exePath) } elseif ($_.Name -match '\\.exe$') { $_.Name } else { "$($_.Name).exe" }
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
      const includeExtra = Boolean(payload && payload.includeExtra);
      const extraBlock = includeExtra
        ? `try { Set-MpPreference -DisableBehaviorMonitoring $true -DisableIOAVProtection $true -ErrorAction Stop } catch {}`
        : '';
      const extraCheck = includeExtra
        ? `
          if ($st -and -not [bool]$st.RealTimeProtectionEnabled) {
            if ($rtpMatchedAt -lt 0) { $rtpMatchedAt = $i }
            if ((-not [bool]$st.BehaviorMonitorEnabled -and -not [bool]$st.IoavProtectionEnabled) -or ($i -ge ($rtpMatchedAt + 4))) {
              break
            }
          }
        `
        : `
          if ($st -and -not [bool]$st.RealTimeProtectionEnabled) {
            break
          }
        `;
      return wrapTryCatch(`
        Set-MpPreference -DisableRealtimeMonitoring $true -ErrorAction Stop
        ${extraBlock}
        $st = $null
        $rtpMatchedAt = -1
        for ($i = 0; $i -lt 24; $i++) {
          Start-Sleep -Milliseconds 250
          $st = Get-MpComputerStatus -ErrorAction Stop
          ${extraCheck}
          if ($i -eq 8 -and $rtpMatchedAt -lt 0) {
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
      const includeExtra = Boolean(payload && payload.includeExtra);
      const extraBlock = includeExtra
        ? `try { Set-MpPreference -DisableBehaviorMonitoring $false -DisableIOAVProtection $false -ErrorAction Stop } catch {}`
        : '';
      const extraCheck = includeExtra
        ? `
          if ($st -and [bool]$st.RealTimeProtectionEnabled) {
            if ($rtpMatchedAt -lt 0) { $rtpMatchedAt = $i }
            if (([bool]$st.BehaviorMonitorEnabled -and [bool]$st.IoavProtectionEnabled) -or ($i -ge ($rtpMatchedAt + 4))) {
              break
            }
          }
        `
        : `
          if ($st -and [bool]$st.RealTimeProtectionEnabled) {
            break
          }
        `;
      return wrapTryCatch(`
        Set-MpPreference -DisableRealtimeMonitoring $false -ErrorAction Stop
        ${extraBlock}
        $st = $null
        $rtpMatchedAt = -1
        for ($i = 0; $i -lt 24; $i++) {
          Start-Sleep -Milliseconds 250
          $st = Get-MpComputerStatus -ErrorAction Stop
          ${extraCheck}
          if ($i -eq 8 -and $rtpMatchedAt -lt 0) {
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
      const target = String((payload && payload.target) || 'threatsettings');
      const allowedTargets = new Set(['threatsettings', 'threat', 'ransomwareprotection', 'protectionhistory']);
      const safeTarget = allowedTargets.has(target) ? target : 'threatsettings';
      return wrapTryCatch(`Start-Process "windowsdefender://${safeTarget}" -ErrorAction Stop`);
    }

    case 'defender-get-security-config':
      return wrapTryCatch(DEFENDER_SECURITY_SNAPSHOT_SCRIPT);

    case 'defender-set-preference': {
      const key = String((payload && payload.key) || '');
      const val = payload ? payload.value : undefined;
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
      const enumMap = {
        MAPSReporting: { Disabled: '0', Basic: '1', Advanced: '2' },
        SubmitSamplesConsent: { AlwaysPrompt: '0', SendSafeSamples: '1', NeverSend: '2', SendAllSamples: '3' },
        CloudBlockLevel: { Default: '0', High: '2', HighPlus: '4', ZeroTolerance: '6' },
        EnableControlledFolderAccess: { Disabled: '0', Enabled: '1', AuditMode: '2' },
        PUAProtection: { Disabled: '0', Enabled: '1', AuditMode: '2' },
        EnableNetworkProtection: { Disabled: '0', Enabled: '1', AuditMode: '2' }
      };
      const tamperSensitiveKeys = new Set([
        'DisableBlockAtFirstSeen',
        'DisableScriptScanning',
        'MAPSReporting',
        'SubmitSamplesConsent'
      ]);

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

        if (key === 'DisableBehaviorMonitoring' || key === 'DisableIOAVProtection') {
          const wantEnabled = !Boolean(val);
          const statusProp = key === 'DisableBehaviorMonitoring' ? 'BehaviorMonitorEnabled' : 'IoavProtectionEnabled';
          return wrapTryCatch(`
            Set-MpPreference -${key} ${psBool} -ErrorAction Stop
            for ($i = 0; $i -lt 16; $i++) {
              Start-Sleep -Milliseconds 150
              $chk = Get-MpComputerStatus -ErrorAction Stop
              if ($chk -and ([bool]$chk.${statusProp} -eq ${wantEnabled ? '$true' : '$false'})) {
                break
              }
            }
            ${DEFENDER_SECURITY_SNAPSHOT_SCRIPT}
          `);
        }

        const tamperExtraSleep = tamperSensitiveKeys.has(key)
          ? `
            $tpChk = $null
            try { $tpChk = Get-MpComputerStatus -ErrorAction SilentlyContinue } catch {}
            if ($tpChk -and [bool]$tpChk.IsTamperProtected) {
              Start-Sleep -Milliseconds 150
            }
          `
          : '';
        return wrapTryCatch(`
          Set-MpPreference -${key} ${psBool} -ErrorAction Stop
          for ($i = 0; $i -lt 8; $i++) {
            Start-Sleep -Milliseconds 150
            $pChk = Get-MpPreference -ErrorAction SilentlyContinue
            if ($pChk -and ($null -ne $pChk.${key}) -and ([bool]$pChk.${key} -eq ${psBool})) {
              break
            }
          }
          ${tamperExtraSleep}
          ${DEFENDER_SECURITY_SNAPSHOT_SCRIPT}
        `);
      }

      if (key in enumMap && typeof val === 'string' && Object.prototype.hasOwnProperty.call(enumMap[key], val)) {
        const numVal = enumMap[key][val];
        const tamperExtraSleep = tamperSensitiveKeys.has(key)
          ? `
            $tpChk = $null
            try { $tpChk = Get-MpComputerStatus -ErrorAction SilentlyContinue } catch {}
            if ($tpChk -and [bool]$tpChk.IsTamperProtected) {
              Start-Sleep -Milliseconds 150
            }
          `
          : '';
        return wrapTryCatch(`
          Set-MpPreference -${key} ${val} -ErrorAction Stop
          for ($i = 0; $i -lt 8; $i++) {
            Start-Sleep -Milliseconds 150
            $pChk = Get-MpPreference -ErrorAction SilentlyContinue
            if ($pChk -and (@('${val}', '${numVal}') -contains [string]$pChk.${key})) {
              break
            }
          }
          ${tamperExtraSleep}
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
          for ($i = 0; $i -lt 6; $i++) {
            Start-Sleep -Milliseconds 150
            $pChk = Get-MpPreference -ErrorAction SilentlyContinue
            if ($pChk -and ($null -ne $pChk.ScanAvgCPULoadFactor) -and ([int]$pChk.ScanAvgCPULoadFactor -eq ${pct})) {
              break
            }
          }
          ${DEFENDER_SECURITY_SNAPSHOT_SCRIPT}
        `);
      }

      return '';
    }

    case 'defender-set-notification-policy': {
      const suppressVal = payload && payload.suppress ? 1 : 0;
      return wrapTryCatch(`
        $regPath = 'HKLM:\\SOFTWARE\\Policies\\Microsoft\\Windows Defender\\UX Configuration'
        if (-not (Test-Path $regPath)) {
          New-Item -Path $regPath -Force -ErrorAction Stop | Out-Null
        }
        New-ItemProperty -Path $regPath -Name 'Notification_Suppress' -Value ${suppressVal} -PropertyType DWord -Force -ErrorAction Stop | Out-Null
        Start-Sleep -Milliseconds 100
        ${DEFENDER_SECURITY_SNAPSHOT_SCRIPT}
      `);
    }

    case 'defender-manage-cfa-list': {
      const listType = String((payload && payload.listType) || '');
      const operation = payload && payload.operation === 'remove' ? 'Remove-MpPreference' : 'Add-MpPreference';
      const rawValue = String((payload && payload.value) || '').trim().replace(/^["']+|["']+$/g, '').trim();
      if (!rawValue) return '';

      if (listType === 'exclusionIp') {
        if (!isValidIpOrCidr(rawValue)) return '';
        const safeIp = sanitizeForPowerShell(rawValue);
        return wrapTryCatch(`
          ${operation} -ExclusionIpAddress "${safeIp}" -ErrorAction Stop
          Start-Sleep -Milliseconds 120
          ${DEFENDER_SECURITY_SNAPSHOT_SCRIPT}
        `);
      }

      const safeVal = sanitizeForPowerShell(rawValue);
      if (!safeVal) return '';

      if (listType === 'protectedFolder') {
        return wrapTryCatch(`
          ${operation} -ControlledFolderAccessProtectedFolders "${safeVal}" -ErrorAction Stop
          Start-Sleep -Milliseconds 120
          ${DEFENDER_SECURITY_SNAPSHOT_SCRIPT}
        `);
      }

      if (listType === 'allowedApp') {
        return wrapTryCatch(`
          ${operation} -ControlledFolderAccessAllowedApplications "${safeVal}" -ErrorAction Stop
          Start-Sleep -Milliseconds 120
          ${DEFENDER_SECURITY_SNAPSHOT_SCRIPT}
        `);
      }

      return '';
    }

    case 'defender-run-scan': {
      const scanType = String((payload && payload.scanType) || 'QuickScan');
      if (scanType === 'QuickScan') {
        return wrapTryCatch(`
          Start-MpScan -ScanType QuickScan -ErrorAction Stop
          Start-Sleep -Milliseconds 150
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
        const cleanedPath = String((payload && payload.scanPath) || '').trim().replace(/^["']+|["']+$/g, '').trim();
        const safePath = sanitizeForPowerShell(cleanedPath);
        if (!safePath) return '';
        return wrapTryCatch(`
          Start-MpScan -ScanType CustomScan -ScanPath "${safePath}" -ErrorAction Stop
          Start-Sleep -Milliseconds 150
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
        $rtpMatchedAt = -1
        for ($i = 0; $i -lt 24; $i++) {
          Start-Sleep -Milliseconds 250
          $chk = Get-MpComputerStatus -ErrorAction SilentlyContinue
          if ($chk -and [bool]$chk.RealTimeProtectionEnabled) {
            if ($rtpMatchedAt -lt 0) { $rtpMatchedAt = $i }
            if (([bool]$chk.BehaviorMonitorEnabled -and [bool]$chk.IoavProtectionEnabled) -or ($i -ge ($rtpMatchedAt + 6))) {
              break
            }
          }
          if ($i -eq 8) {
            if (-not $chk -or -not [bool]$chk.RealTimeProtectionEnabled) {
              try { Set-MpPreference -DisableRealtimeMonitoring $false -ErrorAction SilentlyContinue } catch {}
            }
            if (-not $chk -or -not [bool]$chk.BehaviorMonitorEnabled) {
              try { Set-MpPreference -DisableBehaviorMonitoring $false -ErrorAction SilentlyContinue } catch {}
            }
            if (-not $chk -or -not [bool]$chk.IoavProtectionEnabled) {
              try { Set-MpPreference -DisableIOAVProtection $false -ErrorAction SilentlyContinue } catch {}
            }
          }
        }
        ${DEFENDER_SECURITY_SNAPSHOT_SCRIPT}
      `);

    default:
      return '';
  }
}
