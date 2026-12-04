const { app, BrowserWindow, ipcMain, dialog, shell } = require('electron');
const path = require('path');
const fs = require('fs');
const { spawn, execSync } = require('child_process');

app.commandLine.appendSwitch('no-sandbox');
app.commandLine.appendSwitch('disable-gpu');
app.disableHardwareAcceleration();

const isDev = !app.isPackaged;
let appPath = process.cwd();
try {
  appPath = process.env.PORTABLE_EXECUTABLE_DIR || (isDev ? process.cwd() : path.dirname(app.getPath('exe')));
} catch (e) {
  console.error('Failed to get appPath:', e);
}

let win;

function getTempPath() {
  try {
    const p = app.getPath('temp');
    if (fs.existsSync(p)) return p;
  } catch {}
  return appPath;
}

function getPowerShellPath() {
  const paths = [
    'C:\\Windows\\System32\\WindowsPowerShell\\v1.0\\powershell.exe',
    'C:\\Windows\\SysWOW64\\WindowsPowerShell\\v1.0\\powershell.exe',
    'X:\\Windows\\System32\\WindowsPowerShell\\v1.0\\powershell.exe'
  ];
  for (const p of paths) {
    if (fs.existsSync(p)) return p;
  }
  return 'powershell.exe';
}

function executePowerShell(command) {
  return new Promise((resolve) => {
    const fullScript = [
      'chcp 65001 >$null;',
      '[Console]::InputEncoding = [System.Text.Encoding]::UTF8;',
      '[Console]::OutputEncoding = [System.Text.Encoding]::UTF8;',
      '$OutputEncoding = [System.Text.Encoding]::UTF8;',
      command
    ].join('\n');

    const tempDir = getTempPath();
    const tmpFile = path.join(tempDir, `defender_excl_${Date.now()}_${Math.random().toString(36).slice(2, 7)}.ps1`);

    try {
      fs.writeFileSync(tmpFile, '\uFEFF' + fullScript, 'utf8');
    } catch (writeErr) {
      resolve({ success: false, error: `Failed to write temp PowerShell script: ${writeErr.message}` });
      return;
    }

    let ps;
    try {
      ps = spawn(getPowerShellPath(), [
        '-NoProfile',
        '-NoLogo',
        '-ExecutionPolicy', 'Bypass',
        '-NonInteractive',
        '-File', tmpFile
      ], { cwd: fs.existsSync(appPath) ? appPath : process.cwd(), windowsHide: true });
    } catch (spawnErr) {
      resolve({ success: false, error: `Failed to spawn PowerShell: ${spawnErr.message}` });
      return;
    }

    const stdoutChunks = [];
    const stderrChunks = [];
    ps.stdout.on('data', (d) => stdoutChunks.push(d));
    ps.stderr.on('data', (d) => stderrChunks.push(d));

    const cleanup = () => {
      try {
        if (fs.existsSync(tmpFile)) fs.unlinkSync(tmpFile);
      } catch {}
    };

    ps.on('close', (code) => {
      cleanup();
      const stdoutBuf = Buffer.concat(stdoutChunks);
      const stderrBuf = Buffer.concat(stderrChunks);
      const stdout = stdoutBuf.includes(0x00) ? stdoutBuf.toString('utf16le') : stdoutBuf.toString('utf8');
      const stderr = stderrBuf.includes(0x00) ? stderrBuf.toString('utf16le') : stderrBuf.toString('utf8');
      const cleanStderr = stderr.replace(/#< CLIXML[\s\S]*$/, '').trim();
      const markerLine = stdout
        .split(/\r?\n/)
        .map((line) => line.trim())
        .find((line) => line.startsWith('::ERROR::'));
      const markerError = markerLine ? markerLine.slice('::ERROR::'.length).trim() : '';
      const resolvedError = markerError || cleanStderr;

      resolve({
        success: code === 0 && !markerLine,
        output: stdout.trim(),
        error: resolvedError
      });
    });

    ps.on('error', (err) => {
      cleanup();
      resolve({ success: false, error: err.message });
    });
  });
}

function ensureAdministratorPrivileges() {
  if (process.platform !== 'win32') return true;
  if (process.argv.includes('--no-elevate') || process.argv.includes('--elevated')) return true;

  let isAdmin = false;
  try {
    execSync('net session', { stdio: 'ignore' });
    isAdmin = true;
  } catch {
    isAdmin = false;
  }

  if (!isAdmin) {
    try {
      const exePath = process.env.PORTABLE_EXECUTABLE_FILE || app.getPath('exe');
      const escapedExe = exePath.replace(/'/g, "''");
      const forwardArgs = process.argv.slice(1).filter((a) => a !== '--elevated');
      forwardArgs.push('--elevated');
      const argList = forwardArgs.map((a) => `'${a.replace(/'/g, "''")}'`).join(', ');
      const psCommand = `Start-Process -FilePath '${escapedExe}' -ArgumentList @(${argList}) -Verb RunAs`;

      const child = spawn(getPowerShellPath(), [
        '-NoProfile',
        '-ExecutionPolicy', 'Bypass',
        '-WindowStyle', 'Hidden',
        '-Command', psCommand
      ], { detached: true, stdio: 'ignore' });
      child.unref();

      setTimeout(() => {
        app.quit();
        process.exit(0);
      }, 350);
      return false;
    } catch (err) {
      console.warn('Auto-elevation failed, launching in standard mode:', err);
    }
  }
  return true;
}

function createWindow() {
  const { screen } = require('electron');
  const { width: screenWidth, height: screenHeight } = screen.getPrimaryDisplay().workAreaSize;

  win = new BrowserWindow({
    width: Math.min(1240, screenWidth),
    height: Math.min(820, screenHeight),
    minWidth: Math.min(860, screenWidth),
    minHeight: Math.min(600, screenHeight),
    title: 'AhBi Defender Guard',
    autoHideMenuBar: true,
    backgroundColor: '#020617',
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      nodeIntegration: false,
      contextIsolation: true,
      devTools: isDev
    }
  });

  if (isDev) {
    const devPort = parseInt(process.env.VITE_PORT || process.env.PORT || '3000', 10);
    const devUrl = `http://localhost:${devPort}`;
    win.loadURL(devUrl).catch(() => {
      const indexPath = path.join(__dirname, 'dist/index.html');
      if (fs.existsSync(indexPath)) win.loadFile(indexPath);
    });
  } else {
    const indexPath = path.join(__dirname, 'dist/index.html');
    if (fs.existsSync(indexPath)) win.loadFile(indexPath);
  }
}

app.whenReady().then(() => {
  if (!ensureAdministratorPrivileges()) return;
  createWindow();
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});

ipcMain.handle('show-open-dialog', async (_event, options) => {
  return await dialog.showOpenDialog(win, options);
});

ipcMain.handle('show-save-dialog', async (_event, options) => {
  return await dialog.showSaveDialog(win, options);
});

ipcMain.handle('save-file', async (_event, { filename, content, folder }) => {
  try {
    const safeName = path.basename(String(filename || '').trim());
    if (!safeName || safeName === '.' || safeName === '..' || /[<>:"/\\|?*\x00-\x1f]/.test(safeName)) {
      return { success: false, error: 'Invalid filename.' };
    }
    const baseDir = folder && path.isAbsolute(folder) ? folder : app.getPath('desktop');
    if (!fs.existsSync(baseDir)) fs.mkdirSync(baseDir, { recursive: true });
    const fullPath = path.join(baseDir, safeName);
    const text = String(content ?? '');
    const needsBom = !safeName.toLowerCase().endsWith('.json') && !text.startsWith('\uFEFF');
    fs.writeFileSync(fullPath, (needsBom ? '\uFEFF' : '') + text, 'utf8');
    return { success: true, path: fullPath };
  } catch (error) {
    return { success: false, error: error.message };
  }
});

ipcMain.handle('get-path', async (_event, name) => {
  if (name === 'portable-file') return process.env.PORTABLE_EXECUTABLE_FILE || null;
  return app.getPath(name);
});

ipcMain.handle('check-is-admin', async () => {
  if (process.platform !== 'win32') return true;
  try {
    execSync('net session', { stdio: 'ignore' });
    return true;
  } catch {
    return false;
  }
});

ipcMain.handle('restart-as-admin', async () => {
  const exePath = process.env.PORTABLE_EXECUTABLE_FILE || app.getPath('exe');
  const escapedExe = exePath.replace(/'/g, "''");
  const psCommand = !app.isPackaged
    ? `Start-Process -FilePath '${escapedExe}' -ArgumentList @('${__dirname.replace(/'/g, "''")}', '--elevated') -Verb RunAs`
    : `Start-Process -FilePath '${escapedExe}' -ArgumentList @('--elevated') -Verb RunAs`;

  try {
    const child = spawn(getPowerShellPath(), ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-WindowStyle', 'Hidden', '-Command', psCommand], {
      detached: true,
      stdio: 'ignore'
    });
    child.unref();
    setTimeout(() => app.quit(), 800);
    return { success: true };
  } catch (err) {
    return { success: false, error: err.message };
  }
});

ipcMain.on('app-quit', () => app.quit());
ipcMain.on('app-minimize', () => win?.minimize());
ipcMain.on('app-toggle-maximize', () => {
  if (win) {
    if (win.isMaximized()) win.unmaximize();
    else win.maximize();
  }
});

ipcMain.handle('run-powershell', async (_event, command) => {
  return executePowerShell(command);
});

ipcMain.handle('get-app-version', async () => app.getVersion());

ipcMain.handle('open-external', async (_event, rawUrl) => {
  try {
    const cleaned = String(rawUrl || '').trim();
    if (!cleaned || /[\s\x00-\x1f\x7f]/.test(cleaned)) {
      return { success: false, error: 'Blocked external URL with invalid characters.' };
    }
    const parsed = new URL(cleaned);
    const allowedHosts = new Set([
      'github.com',
      'objects.githubusercontent.com',
      'github-releases.githubusercontent.com',
      'ahbiyoutvibe.blogspot.com',
      'cisnet.co.kr',
      'www.cisnet.co.kr'
    ]);
    if (
      parsed.protocol !== 'https:' ||
      Boolean(parsed.username) ||
      Boolean(parsed.password) ||
      parsed.port !== '' ||
      !allowedHosts.has(parsed.hostname.toLowerCase())
    ) {
      return { success: false, error: 'Blocked external URL host or protocol.' };
    }
    await shell.openExternal(parsed.toString());
    return { success: true };
  } catch (err) {
    return { success: false, error: err?.message || String(err) };
  }
});

function validateActionPayload(action, payload) {
  const exclusionTypes = new Set(['path', 'extension', 'process']);
  const securityTargets = new Set(['threatsettings', 'threat', 'ransomwareprotection', 'protectionhistory']);
  const boolPrefKeys = new Set([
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
  const enumPrefMap = {
    MAPSReporting: new Set(['Disabled', 'Basic', 'Advanced']),
    SubmitSamplesConsent: new Set(['AlwaysPrompt', 'SendSafeSamples', 'NeverSend', 'SendAllSamples']),
    CloudBlockLevel: new Set(['Default', 'High', 'HighPlus', 'ZeroTolerance']),
    EnableControlledFolderAccess: new Set(['Disabled', 'Enabled', 'AuditMode']),
    PUAProtection: new Set(['Disabled', 'Enabled', 'AuditMode']),
    EnableNetworkProtection: new Set(['Disabled', 'Enabled', 'AuditMode'])
  };

  switch (action) {
    case 'defender-add-exclusion':
    case 'defender-remove-exclusion':
      return exclusionTypes.has(payload?.type) && String(payload?.value || '').trim().length > 0;
    case 'defender-bulk-add':
    case 'defender-bulk-remove': {
      const paths = Array.isArray(payload?.paths) ? payload.paths : [];
      const exts = Array.isArray(payload?.extensions) ? payload.extensions : [];
      const procs = Array.isArray(payload?.processes) ? payload.processes : [];
      const all = [...paths, ...exts, ...procs];
      return all.length > 0 && all.every((item) => typeof item === 'string' && item.trim().length > 0);
    }
    case 'defender-open-security':
      return !payload?.target || securityTargets.has(String(payload.target));
    case 'defender-set-preference': {
      const key = String(payload?.key || '');
      const val = payload?.value;
      if (boolPrefKeys.has(key)) return typeof val === 'boolean';
      if (key in enumPrefMap) return typeof val === 'string' && enumPrefMap[key].has(val);
      if (key === 'ScanAvgCPULoadFactor') {
        const n = Number(val);
        return Number.isFinite(n) && (Math.round(n) === 0 || (n >= 5 && n <= 100));
      }
      return false;
    }
    case 'defender-manage-cfa-list': {
      const listType = String(payload?.listType || '');
      const op = String(payload?.operation || '');
      const val = String(payload?.value || '').trim().replace(/^["']+|["']+$/g, '').trim();
      if (!['protectedFolder', 'allowedApp', 'exclusionIp'].includes(listType)) return false;
      if (!['add', 'remove'].includes(op)) return false;
      if (!val) return false;
      if (listType === 'exclusionIp') {
        const ipv4Cidr = /^((25[0-5]|2[0-4]\d|1?\d?\d)\.){3}(25[0-5]|2[0-4]\d|1?\d?\d)(\/([0-9]|[12]\d|3[0-2]))?$/;
        const ipv6Cidr = /^[0-9a-fA-F:]+(\/(12[0-8]|1[01]\d|[1-9]?\d))?$/;
        return ipv4Cidr.test(val) || (val.includes(':') && ipv6Cidr.test(val) && val.split(':').length >= 3);
      }
      return true;
    }
    case 'defender-run-scan': {
      const scanType = String(payload?.scanType || 'QuickScan');
      if (!['QuickScan', 'FullScan', 'CustomScan', 'OfflineScan'].includes(scanType)) return false;
      if (scanType === 'CustomScan') {
        return String(payload?.scanPath || '').trim().replace(/^["']+|["']+$/g, '').trim().length > 0;
      }
      return true;
    }
    default:
      return true;
  }
}

ipcMain.handle('execute-system-action', async (_event, { action, payload }) => {
  const allowedActions = new Set([
    'defender-get-exclusions',
    'defender-get-status',
    'defender-add-exclusion',
    'defender-remove-exclusion',
    'defender-bulk-add',
    'defender-bulk-remove',
    'defender-clear-all',
    'defender-stop-protection',
    'defender-start-protection',
    'defender-open-security',
    'defender-get-security-config',
    'defender-set-preference',
    'defender-set-notification-policy',
    'defender-manage-cfa-list',
    'defender-run-scan',
    'defender-update-signatures',
    'defender-clear-threat-history',
    'defender-reset-security-defaults',
    'system-get-processes'
  ]);

  if (!allowedActions.has(action)) {
    return { success: false, error: `Unsupported action: ${action}` };
  }

  if (!validateActionPayload(action, payload)) {
    return { success: false, error: `Invalid payload for action: ${action}` };
  }

  let command = '';
  if (payload?.cmd?.ps && typeof payload.cmd.ps === 'string') {
    command = payload.cmd.ps;
  } else if (typeof payload?.cmd === 'string') {
    command = payload.cmd;
  }

  if (!command) {
    return { success: false, error: `Missing command payload for action: ${action}` };
  }

  return executePowerShell(command);
});
