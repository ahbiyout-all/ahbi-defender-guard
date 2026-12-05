import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Cpu,
  Download,
  ExternalLink,
  FolderOpen,
  Globe,
  HardDrive,
  Loader2,
  Lock,
  Play,
  Plus,
  RefreshCw,
  RotateCcw,
  Search,
  Shield,
  ShieldAlert,
  ShieldCheck,
  ShieldOff,
  Trash2
} from 'lucide-react';
import {
  CloudBlockLevelType,
  DefenderSecurityConfig,
  GuardFeatureState,
  MapsReportingLevel,
  SampleConsentLevel
} from '@/types';
import { useAppStore } from '@/store/useAppStore';
import { systemApi } from '@/services/systemApi';
import { isValidIpOrCidr } from '@/utils/security';
import { ConfirmModal } from './ConfirmModal';

type SecuritySubTab = 'core' | 'ransomware' | 'scan' | 'advanced';

interface FeedbackState {
  type: 'success' | 'warning' | 'error';
  message: string;
  showSecurityTarget?: 'threatsettings' | 'threat' | 'ransomwareprotection' | 'protectionhistory';
}

export const DefenderControlWorkspace: React.FC = () => {
  const {
    lang,
    defenderStatus,
    setDefenderStatus,
    setActiveOperation,
    clearActiveOperation,
    defenderControlModalOpen,
    lastSecurityWindowOpenedAt,
    markSecurityWindowOpened,
    markStatusSyncedNow,
    addActivityLog
  } = useAppStore();

  const [subTab, setSubTab] = useState<SecuritySubTab>('core');
  const [config, setConfig] = useState<DefenderSecurityConfig | null>(null);
  const [loading, setLoading] = useState(true);
  const [silentRefreshing, setSilentRefreshing] = useState(false);
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<FeedbackState | null>(null);

  const [protectedFolderInput, setProtectedFolderInput] = useState('');
  const [allowedAppInput, setAllowedAppInput] = useState('');
  const [customScanPath, setCustomScanPath] = useState('C:\\');
  const [ipExclusionInput, setIpExclusionInput] = useState('');
  const [cpuSlider, setCpuSlider] = useState<number>(50);

  const [confirmOfflineScan, setConfirmOfflineScan] = useState(false);
  const [confirmResetDefaults, setConfirmResetDefaults] = useState(false);

  const lastPushedStatusRef = useRef<DefenderSecurityConfig['status'] | null>(null);
  const lastFocusSyncAtRef = useRef<number>(0);
  const isDesktop = systemApi.isDesktopRuntime();

  const applyConfigSnapshot = useCallback(
    (nextCfg: DefenderSecurityConfig) => {
      lastPushedStatusRef.current = nextCfg.status;
      lastFocusSyncAtRef.current = Date.now();
      markStatusSyncedNow();
      setConfig(nextCfg);
      setCpuSlider(nextCfg.scanAvgCpuLoadFactor);
      setDefenderStatus(nextCfg.status);
    },
    [setDefenderStatus, markStatusSyncedNow]
  );

  const loadConfig = useCallback(
    async (silent = false) => {
      if (silent) {
        setSilentRefreshing(true);
      } else {
        setLoading(true);
        setActiveOperation({
          key: 'security-refresh',
          label: {
            KO: 'Windows Defender 보안 구성 및 보호 상태를 불러오는 중입니다...',
            EN: 'Loading Windows Defender security configuration...'
          },
          tone: 'emerald'
        });
      }
      try {
        const res = await systemApi.getDefenderSecurityConfig();
        if (res.success && res.config) {
          applyConfigSnapshot(res.config);
        } else if (res.error && !silent) {
          setFeedback({
            type: 'error',
            message: res.error,
            showSecurityTarget: 'threatsettings'
          });
        }
      } finally {
        if (silent) {
          setSilentRefreshing(false);
        } else {
          setLoading(false);
          clearActiveOperation('security-refresh');
        }
      }
    },
    [applyConfigSnapshot, setActiveOperation, clearActiveOperation]
  );

  useEffect(() => {
    loadConfig(false);
  }, [loadConfig]);

  useEffect(() => {
    const handleFocusRefresh = () => {
      if (document.visibilityState === 'hidden') return;
      if (defenderControlModalOpen || loading || silentRefreshing || busyKey !== null) return;
      const now = Date.now();
      const returnedFromSecurity =
        lastSecurityWindowOpenedAt > lastFocusSyncAtRef.current && now - lastSecurityWindowOpenedAt >= 800;
      const cooldown = returnedFromSecurity ? 1500 : 12000;
      if (now - lastFocusSyncAtRef.current < cooldown) return;
      lastFocusSyncAtRef.current = now;
      loadConfig(true);
    };

    window.addEventListener('focus', handleFocusRefresh);
    document.addEventListener('visibilitychange', handleFocusRefresh);
    return () => {
      window.removeEventListener('focus', handleFocusRefresh);
      document.removeEventListener('visibilitychange', handleFocusRefresh);
    };
  }, [defenderControlModalOpen, loading, silentRefreshing, busyKey, lastSecurityWindowOpenedAt, loadConfig]);

  useEffect(() => {
    if (!defenderStatus || !config) return;
    if (defenderStatus === lastPushedStatusRef.current) {
      return;
    }
    const statusChanged =
      config.status.realTimeProtectionEnabled !== defenderStatus.realTimeProtectionEnabled ||
      config.status.behaviorMonitorEnabled !== defenderStatus.behaviorMonitorEnabled ||
      config.status.ioavProtectionEnabled !== defenderStatus.ioavProtectionEnabled ||
      config.status.tamperProtected !== defenderStatus.tamperProtected;
    lastPushedStatusRef.current = defenderStatus;
    if (statusChanged) {
      setConfig((prev) =>
        prev
          ? {
              ...prev,
              status: defenderStatus,
              disableBehaviorMonitoringPref:
                defenderStatus.behaviorMonitorEnabled !== undefined
                  ? !defenderStatus.behaviorMonitorEnabled
                  : prev.disableBehaviorMonitoringPref,
              disableIOAVProtectionPref:
                defenderStatus.ioavProtectionEnabled !== undefined
                  ? !defenderStatus.ioavProtectionEnabled
                  : prev.disableIOAVProtectionPref
            }
          : prev
      );
    }
  }, [defenderStatus, config]);

  const handleOpenSecurity = async (
    target: 'threatsettings' | 'threat' | 'ransomwareprotection' | 'protectionhistory' = 'threatsettings'
  ) => {
    markSecurityWindowOpened();
    const res = await systemApi.openWindowsSecuritySettings(target);
    if (!res.success && res.error) {
      setFeedback({ type: 'error', message: res.error });
    }
  };

  const handleUpdatePreference = async (
    key: string,
    value: boolean | string | number,
    labelKo: string,
    labelEn: string,
    securityTarget: 'threatsettings' | 'ransomwareprotection' = 'threatsettings'
  ) => {
    setBusyKey(key);
    setFeedback(null);
    setActiveOperation({
      key,
      label: {
        KO: `${labelKo} 설정을 적용하고 실제 반영 여부를 확인하는 중입니다...`,
        EN: `Applying ${labelEn} and verifying Defender state...`
      },
      tone: 'emerald'
    });
    try {
      const res = await systemApi.setDefenderPreference(key, value);
      if (res.config) {
        applyConfigSnapshot(res.config);
      }

      if (res.success) {
        const msg =
          lang === 'KO' ? `${labelKo} 설정을 적용했습니다.` : `Updated ${labelEn}.`;
        setFeedback({ type: 'success', message: msg });
        addActivityLog({
          action: 'security_update',
          summary: lang === 'KO' ? `보안 설정 변경: ${labelKo}` : `Security setting updated: ${labelEn}`,
          detail: `${key} = ${String(value)}`,
          status: 'success'
        });
      } else {
        const msg = res.blockedByTamper
          ? lang === 'KO'
            ? `"${labelKo}" 변경이 변조 방지(Tamper Protection)에 의해 차단되었습니다. Windows 보안 설정에서 변조 방지를 먼저 끄세요.`
            : `"${labelEn}" could not be updated because Tamper Protection is enabled.`
          : res.blockedByPolicy
            ? lang === 'KO'
              ? `Windows 정책(그룹 정책/보안 잠금)으로 인해 "${labelKo}" 설정이 유지되었습니다. Windows 보안 설정에서 직접 변경해 주세요.`
              : `Windows policy kept "${labelEn}" unchanged. Verify directly in Windows Security settings.`
            : res.error ||
              (lang === 'KO'
                ? `${labelKo} 설정 변경에 실패했습니다.`
                : `Failed to update ${labelEn}.`);

        setFeedback({ type: 'error', message: msg, showSecurityTarget: securityTarget });
        addActivityLog({
          action: 'security_update',
          summary: lang === 'KO' ? `보안 설정 변경 실패: ${labelKo}` : `Failed setting: ${labelEn}`,
          detail: msg,
          status: 'error'
        });
      }
    } finally {
      setBusyKey(null);
      clearActiveOperation(key);
    }
  };

  const handleNotificationToggle = async (suppress: boolean) => {
    setBusyKey('Notification_Suppress');
    setFeedback(null);
    setActiveOperation({
      key: 'Notification_Suppress',
      label: {
        KO: 'Windows 보안 알림 정책(UX Configuration)을 업데이트하는 중입니다...',
        EN: 'Updating Windows Security notification policy...'
      },
      tone: 'emerald'
    });
    try {
      const res = await systemApi.setDefenderNotificationPolicy(suppress);
      if (res.config) applyConfigSnapshot(res.config);
      if (res.success) {
        const msg = suppress
          ? lang === 'KO'
            ? '보안 알림 억제 정책(Notification_Suppress=1)을 적용했습니다.'
            : 'Security notification suppression policy enabled.'
          : lang === 'KO'
            ? '보안 알림 표시를 기본값으로 복원했습니다.'
            : 'Security notification display restored to default.';
        setFeedback({ type: 'success', message: msg });
        addActivityLog({
          action: 'security_update',
          summary: lang === 'KO' ? '보안 알림 정책 변경' : 'Updated notification policy',
          detail: `Notification_Suppress = ${suppress ? '1' : '0'}`,
          status: 'success'
        });
      } else {
        setFeedback({
          type: 'error',
          message: res.error || (lang === 'KO' ? '알림 정책 변경 실패' : 'Notification policy update failed')
        });
      }
    } finally {
      setBusyKey(null);
      clearActiveOperation('Notification_Suppress');
    }
  };

  const handleManageList = async (
    listType: 'protectedFolder' | 'allowedApp' | 'exclusionIp',
    operation: 'add' | 'remove',
    rawValue: string
  ) => {
    const val = rawValue.trim().replace(/^["']+|["']+$/g, '').trim();
    if (!val) return;
    if (listType === 'exclusionIp' && operation === 'add' && !isValidIpOrCidr(val)) {
      setFeedback({
        type: 'error',
        message:
          lang === 'KO'
            ? '올바른 IPv4 / IPv6 주소 또는 CIDR(예: 192.168.10.0/24)을 입력하세요.'
            : 'Enter a valid IPv4, IPv6, or CIDR address (e.g. 192.168.10.0/24).'
      });
      return;
    }

    setBusyKey(`${listType}:${operation}:${val}`);
    setFeedback(null);
    setActiveOperation({
      key: `${listType}:${operation}`,
      label: {
        KO:
          listType === 'protectedFolder'
            ? operation === 'add'
              ? `보호된 폴더 추가 및 동기화 중: ${val}`
              : `보호된 폴더 제거 및 동기화 중: ${val}`
            : listType === 'allowedApp'
              ? operation === 'add'
                ? `허용 앱 추가 및 동기화 중: ${val}`
                : `허용 앱 제거 및 동기화 중: ${val}`
              : operation === 'add'
                ? `IP 예외 추가 및 동기화 중: ${val}`
                : `IP 예외 제거 및 동기화 중: ${val}`,
        EN: `${operation === 'add' ? 'Adding' : 'Removing'} ${val} and syncing...`
      },
      tone: operation === 'remove' ? 'rose' : 'emerald'
    });
    try {
      const res = await systemApi.manageDefenderList(listType, operation, val);
      if (res.config) applyConfigSnapshot(res.config);
      if (res.success) {
        if (operation === 'add') {
          if (listType === 'protectedFolder') setProtectedFolderInput('');
          if (listType === 'allowedApp') setAllowedAppInput('');
          if (listType === 'exclusionIp') setIpExclusionInput('');
        }
        const label =
          listType === 'protectedFolder'
            ? lang === 'KO'
              ? '보호 폴더'
              : 'Protected folder'
            : listType === 'allowedApp'
              ? lang === 'KO'
                ? '허용 앱'
                : 'Allowed app'
              : lang === 'KO'
                ? 'IP 예외'
                : 'IP exclusion';

        const msg =
          operation === 'add'
            ? lang === 'KO'
              ? `${label} 추가 완료: ${val}`
              : `Added ${label}: ${val}`
            : lang === 'KO'
              ? `${label} 삭제 완료: ${val}`
              : `Removed ${label}: ${val}`;
        setFeedback({ type: 'success', message: msg });
        addActivityLog({
          action: 'security_update',
          summary: msg,
          status: 'success'
        });
      } else {
        setFeedback({
          type: 'error',
          message: res.error || (lang === 'KO' ? '목록 업데이트에 실패했습니다.' : 'Failed to update list.')
        });
      }
    } finally {
      setBusyKey(null);
      clearActiveOperation(`${listType}:${operation}`);
    }
  };

  const handleBrowseFolder = async (target: 'protectedFolder' | 'customScan') => {
    const res = await systemApi.showOpenDialog({
      title: lang === 'KO' ? '폴더 선택' : 'Select Folder',
      properties: ['openDirectory']
    });
    if (!res.canceled && res.filePaths.length > 0) {
      if (target === 'protectedFolder') setProtectedFolderInput(res.filePaths[0]);
      else setCustomScanPath(res.filePaths[0]);
    }
  };

  const handleBrowseExe = async () => {
    const res = await systemApi.showOpenDialog({
      title: lang === 'KO' ? '실행 파일(.exe) 선택' : 'Select Executable',
      properties: ['openFile'],
      filters: [{ name: 'Executable Files', extensions: ['exe', 'com', 'bat', 'cmd'] }]
    });
    if (!res.canceled && res.filePaths.length > 0) {
      setAllowedAppInput(res.filePaths[0]);
    }
  };

  const handleRunScan = async (scanType: 'QuickScan' | 'FullScan' | 'CustomScan' | 'OfflineScan') => {
    const cleanedScanPath = customScanPath.trim().replace(/^["']+|["']+$/g, '').trim();
    if (scanType === 'CustomScan' && !cleanedScanPath) {
      setFeedback({
        type: 'error',
        message: lang === 'KO' ? '검사할 폴더 경로를 입력하세요.' : 'Enter a folder path to scan.'
      });
      return;
    }

    setBusyKey(`scan:${scanType}`);
    setFeedback(null);
    setActiveOperation({
      key: `scan:${scanType}`,
      label: {
        KO:
          scanType === 'QuickScan'
            ? 'Windows Defender 빠른 검사를 실행하는 중입니다...'
            : scanType === 'FullScan'
              ? 'Windows Defender 백그라운드 전체 검사를 시작하는 중입니다...'
              : scanType === 'CustomScan'
                ? `지정 폴더 검사 실행 중: ${cleanedScanPath}`
                : 'Microsoft Defender 오프라인 부팅 검사를 예약하는 중입니다...',
        EN:
          scanType === 'QuickScan'
            ? 'Running Windows Defender Quick Scan...'
            : scanType === 'FullScan'
              ? 'Starting background Full Scan...'
              : scanType === 'CustomScan'
                ? `Scanning custom folder: ${cleanedScanPath}`
                : 'Scheduling Microsoft Defender Offline Scan...'
      },
      tone: scanType === 'OfflineScan' ? 'amber' : 'sky'
    });
    try {
      const res = await systemApi.runDefenderScan(scanType, cleanedScanPath);
      if (res.config) applyConfigSnapshot(res.config);

      if (res.success) {
        const msgMap: Record<typeof scanType, { KO: string; EN: string }> = {
          QuickScan: {
            KO: '빠른 검사가 완료되었습니다.',
            EN: 'Quick scan completed.'
          },
          FullScan: {
            KO: '전체 검사가 백그라운드에서 시작되었습니다. Windows 보안에서 진행률을 확인할 수 있습니다.',
            EN: 'Full scan started in the background. Monitor progress in Windows Security.'
          },
          CustomScan: {
            KO: `사용자 지정 검사 완료: ${cleanedScanPath}`,
            EN: `Custom scan completed: ${cleanedScanPath}`
          },
          OfflineScan: {
            KO: 'Microsoft Defender 오프라인 검사가 예약되었습니다. 시스템이 곧 다시 시작될 수 있습니다.',
            EN: 'Microsoft Defender Offline scan scheduled. Your PC may restart shortly.'
          }
        };
        const msg = msgMap[scanType][lang];
        setFeedback({
          type: scanType === 'FullScan' || scanType === 'OfflineScan' ? 'warning' : 'success',
          message: msg,
          showSecurityTarget: scanType === 'FullScan' ? 'threat' : undefined
        });
        addActivityLog({
          action: 'scan',
          summary: msg,
          status: 'success'
        });
      } else {
        const err = res.error || (lang === 'KO' ? '검사 실행에 실패했습니다.' : 'Scan execution failed.');
        setFeedback({ type: 'error', message: err });
        addActivityLog({ action: 'scan', summary: err, status: 'error' });
      }
    } finally {
      setBusyKey(null);
      clearActiveOperation(`scan:${scanType}`);
    }
  };

  const handleUpdateSignatures = async () => {
    setBusyKey('signature');
    setFeedback(null);
    setActiveOperation({
      key: 'signature',
      label: {
        KO: '최신 보안 인텔리전스(바이러스 정의)를 다운로드하고 반영하는 중입니다...',
        EN: 'Downloading and applying latest security intelligence definitions...'
      },
      tone: 'sky'
    });
    try {
      const res = await systemApi.updateDefenderSignatures();
      if (res.config) applyConfigSnapshot(res.config);
      if (res.success) {
        const msg =
          lang === 'KO'
            ? `보안 인텔리전스 업데이트 완료 (v${res.config?.status.signatureVersion || ''})`
            : `Security intelligence updated (v${res.config?.status.signatureVersion || ''})`;
        setFeedback({ type: 'success', message: msg });
        addActivityLog({ action: 'signature_update', summary: msg, status: 'success' });
      } else {
        const err =
          res.error || (lang === 'KO' ? '보안 정의 업데이트에 실패했습니다.' : 'Signature update failed.');
        setFeedback({ type: 'error', message: err });
        addActivityLog({ action: 'signature_update', summary: err, status: 'error' });
      }
    } finally {
      setBusyKey(null);
      clearActiveOperation('signature');
    }
  };

  const handleClearThreats = async () => {
    setBusyKey('clearThreats');
    setFeedback(null);
    setActiveOperation({
      key: 'clearThreats',
      label: {
        KO: '위협 탐지 캐시 기록을 정리하고 스냅샷을 갱신하는 중입니다...',
        EN: 'Clearing threat detection history cache...'
      },
      tone: 'amber'
    });
    try {
      const res = await systemApi.clearDefenderThreatHistory();
      if (res.config) applyConfigSnapshot(res.config);
      if (res.success) {
        const msg = lang === 'KO' ? '위협 탐지 캐시 기록을 정리했습니다.' : 'Cleared threat detection records.';
        setFeedback({ type: 'success', message: msg });
        addActivityLog({ action: 'security_update', summary: msg, status: 'success' });
      } else {
        setFeedback({
          type: 'error',
          message: res.error || (lang === 'KO' ? '위협 기록 정리에 실패했습니다.' : 'Failed to clear threat history.')
        });
      }
    } finally {
      setBusyKey(null);
      clearActiveOperation('clearThreats');
    }
  };

  const handleResetDefaults = async () => {
    setBusyKey('resetDefaults');
    setFeedback(null);
    setActiveOperation({
      key: 'resetDefaults',
      label: {
        KO: 'Windows Defender 기본 보안 설정을 적용하고 3대 보호 엔진 상태를 확인하는 중입니다...',
        EN: 'Restoring Defender security defaults and verifying protection engines...'
      },
      tone: 'amber'
    });
    try {
      const res = await systemApi.resetDefenderSecurityDefaults();
      if (res.config) applyConfigSnapshot(res.config);

      if (res.success) {
        if (res.partialBlocked && res.unappliedItems && res.unappliedItems.length > 0) {
          const blockedList = res.unappliedItems.map((i) => (lang === 'KO' ? i.ko : i.en)).join(', ');
          const msg =
            lang === 'KO'
              ? `나머지 보안 설정은 Windows 기본값으로 복원되었으나, ${
                  res.partialBlockedByTamper
                    ? '변조 방지(Tamper Protection) 또는 Windows 정책 잠금으로'
                    : 'Windows 정책 또는 권한 제한으로'
                } 일부 항목(${blockedList})은 유지되었습니다.`
              : `Other security preferences were restored to Windows defaults, while locked settings (${blockedList}) were kept due to ${
                  res.partialBlockedByTamper ? 'Tamper Protection or policy restrictions.' : 'policy or permission limits.'
                }`;
          setFeedback({
            type: 'warning',
            message: msg,
            showSecurityTarget: 'threatsettings'
          });
          addActivityLog({
            action: 'security_update',
            summary:
              lang === 'KO'
                ? `Defender 보안 기본값 부분 복원 (잠금 유지: ${blockedList})`
                : `Partially restored Defender defaults (kept: ${blockedList})`,
            status: 'success'
          });
        } else {
          const msg =
            lang === 'KO'
              ? 'Windows Defender 보안 설정을 기본 환경 값으로 복원했습니다. (등록된 예외·폴더·허용 앱·IP 목록 유지)'
              : 'Restored Windows Defender settings to default values (existing exclusions and custom lists preserved).';
          setFeedback({ type: 'success', message: msg });
          addActivityLog({ action: 'security_update', summary: msg, status: 'success' });
        }
      } else {
        const errMsg =
          res.error ||
          (lang === 'KO'
            ? 'Windows Defender 기본 환경 값 복원에 실패했습니다.'
            : 'Failed to restore Windows Defender default settings.');
        setFeedback({
          type: 'error',
          message: errMsg,
          showSecurityTarget: 'threatsettings'
        });
        addActivityLog({ action: 'security_update', summary: errMsg, status: 'error' });
      }
    } finally {
      setBusyKey(null);
      clearActiveOperation('resetDefaults');
    }
  };

  const status = config?.status;
  const tamperOn = Boolean(status?.tamperProtected);

  const renderToggleButton = (
    enabled: boolean,
    busy: boolean,
    onToggle: () => void,
    labels?: { onKo: string; offKo: string; onEn: string; offEn: string }
  ) => {
    const onText = labels ? (lang === 'KO' ? labels.onKo : labels.onEn) : lang === 'KO' ? '켜짐' : 'On';
    const offText = labels ? (lang === 'KO' ? labels.offKo : labels.offEn) : lang === 'KO' ? '꺼짐' : 'Off';
    return (
      <button
        type="button"
        disabled={busy || busyKey !== null}
        onClick={onToggle}
        role="switch"
        aria-checked={enabled}
        className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-lg border text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50 ${
          enabled
            ? 'border-emerald-300 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-100 dark:hover:bg-emerald-900/50'
            : 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
        }`}
      >
        {busy ? (
          <Loader2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 animate-spin shrink-0" />
        ) : enabled ? (
          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
        ) : (
          <ShieldOff className="w-3.5 h-3.5 text-slate-400 shrink-0" />
        )}
        <span>{busy ? (lang === 'KO' ? '적용 중...' : 'Applying...') : enabled ? onText : offText}</span>
      </button>
    );
  };

  const renderSegmented = <T extends string>(
    current: T,
    options: { value: T; labelKo: string; labelEn: string }[],
    prefKey: string,
    labelKo: string,
    labelEn: string,
    securityTarget: 'threatsettings' | 'ransomwareprotection' = 'threatsettings'
  ) => (
    <div className="inline-flex items-center gap-2">
      {busyKey === prefKey && (
        <Loader2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 animate-spin shrink-0" />
      )}
      <div className="inline-flex flex-wrap items-center p-0.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 gap-0.5">
        {options.map((opt) => {
          const active = current === opt.value;
          return (
            <button
              key={opt.value}
              type="button"
              disabled={busyKey !== null}
              onClick={() => {
                if (!active) {
                  handleUpdatePreference(prefKey, opt.value, labelKo, labelEn, securityTarget);
                }
              }}
              className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50 ${
                active
                  ? 'bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              {lang === 'KO' ? opt.labelKo : opt.labelEn}
            </button>
          );
        })}
      </div>
    </div>
  );

  const subTabs: { id: SecuritySubTab; labelKo: string; labelEn: string; icon: React.ReactNode }[] = [
    {
      id: 'core',
      labelKo: '핵심 보호 · 클라우드',
      labelEn: 'Core & Cloud',
      icon: <Shield className="w-3.5 h-3.5" />
    },
    {
      id: 'ransomware',
      labelKo: '랜섬웨어 · 앱 · 네트워크',
      labelEn: 'Ransomware & Network',
      icon: <Lock className="w-3.5 h-3.5" />
    },
    {
      id: 'scan',
      labelKo: '검사 · 업데이트 · 위협',
      labelEn: 'Scan & Threats',
      icon: <Search className="w-3.5 h-3.5" />
    },
    {
      id: 'advanced',
      labelKo: '세부 검사 · CPU · IP 예외',
      labelEn: 'Performance & IP',
      icon: <Cpu className="w-3.5 h-3.5" />
    }
  ];

  return (
    <div className="space-y-5">
      {/* Top Workspace Header & Status Metadata Strip */}
      <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1 min-w-0">
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              {lang === 'KO' ? 'Windows Defender 보안 제어' : 'Windows Defender Security Control'}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {lang === 'KO'
                ? '바이러스 및 위협 방지 설정, 랜섬웨어 폴더 보호, 즉시 검사·정의 업데이트 및 세부 엔진 옵션을 통합 관리합니다.'
                : 'Manage Virus & threat protection settings, Controlled Folder Access, scans, signatures, and engine preferences.'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              disabled={loading || silentRefreshing || busyKey !== null}
              onClick={() => loadConfig(false)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-50 text-xs font-medium text-slate-700 dark:text-slate-200 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading || silentRefreshing ? 'animate-spin' : ''}`} />
              <span>
                {loading || silentRefreshing
                  ? lang === 'KO'
                    ? '새로고침 중...'
                    : 'Refreshing...'
                  : lang === 'KO'
                    ? '상태 새로고침'
                    : 'Refresh'}
              </span>
            </button>

            <button
              type="button"
              disabled={loading || config === null || busyKey !== null}
              onClick={() => setConfirmResetDefaults(true)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-amber-200 dark:border-amber-800/80 bg-amber-50/70 dark:bg-amber-950/30 hover:bg-amber-100 dark:hover:bg-amber-900/40 disabled:opacity-50 text-xs font-medium text-amber-800 dark:text-amber-200 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <RotateCcw className={`w-3.5 h-3.5 ${busyKey === 'resetDefaults' ? 'animate-spin' : ''}`} />
              <span>
                {busyKey === 'resetDefaults'
                  ? lang === 'KO'
                    ? '기본값 복원 중...'
                    : 'Restoring...'
                  : lang === 'KO'
                    ? '기본값 복원'
                    : 'Reset Defaults'}
              </span>
            </button>

            {isDesktop && (
              <button
                type="button"
                onClick={() => handleOpenSecurity('threatsettings')}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-medium text-slate-700 dark:text-slate-200 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <ExternalLink className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                <span>{lang === 'KO' ? 'Windows 보안 열기' : 'Windows Security'}</span>
              </button>
            )}
          </div>
        </div>

        {/* Clean Unboxed Status Readout Strip */}
        <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-xs text-slate-600 dark:text-slate-300">
          <span className="inline-flex items-center gap-1.5 font-medium">
            {status?.realTimeProtectionEnabled ? (
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
            ) : (
              <ShieldOff className="w-3.5 h-3.5 text-rose-600 dark:text-rose-400" />
            )}
            <span>
              {lang === 'KO' ? '실시간 보호:' : 'Real-Time:'}{' '}
              {status
                ? status.realTimeProtectionEnabled
                  ? lang === 'KO'
                    ? '활성'
                    : 'On'
                  : lang === 'KO'
                    ? '중지됨'
                    : 'Off'
                : '-'}
            </span>
          </span>

          <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">·</span>

          <span className="inline-flex items-center gap-1.5">
            <Lock className={`w-3.5 h-3.5 ${tamperOn ? 'text-amber-600 dark:text-amber-400' : 'text-slate-400'}`} />
            <span>
              {lang === 'KO' ? '변조 방지:' : 'Tamper Protection:'}{' '}
              {status ? (tamperOn ? (lang === 'KO' ? '켜짐' : 'On') : lang === 'KO' ? '꺼짐' : 'Off') : '-'}
            </span>
          </span>

          <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">·</span>

          <span className="font-mono tabular-nums text-slate-500 dark:text-slate-400">
            {status?.serviceStatus ? `WinDefend: ${status.serviceStatus}` : 'WinDefend'}
            {status?.engineVersion ? ` · Engine ${status.engineVersion}` : ''}
            {status?.signatureVersion ? ` · Sig ${status.signatureVersion}` : ''}
          </span>
        </div>

        {/* Tamper Protection Notice */}
        {tamperOn && (
          <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 rounded-lg border border-amber-200 dark:border-amber-900 bg-amber-50 dark:bg-amber-950/35 text-xs text-amber-900 dark:text-amber-200">
            <div className="flex items-start gap-2 min-w-0">
              <ShieldAlert className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
              <span>
                {lang === 'KO'
                  ? 'Windows "변조 방지"가 켜져 있어 실시간 보호·클라우드 전송·샘플 전송·스크립트 검사 등 핵심 스위치는 외부 변경이 차단될 수 있습니다. 변경이 필요하면 Windows 보안 설정에서 변조 방지를 먼저 끄세요.'
                  : 'Windows Tamper Protection is On, which blocks external changes to Real-Time, Cloud Protection, Sample Submission, and core switches. Turn off Tamper Protection in Windows Security to modify those items.'}
              </span>
            </div>
            {isDesktop && (
              <button
                type="button"
                onClick={() => handleOpenSecurity('threatsettings')}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-amber-600 hover:bg-amber-500 text-white font-semibold whitespace-nowrap shrink-0 cursor-pointer"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                <span>{lang === 'KO' ? '변조 방지 설정 열기' : 'Tamper Settings'}</span>
              </button>
            )}
          </div>
        )}
      </section>

      {/* Segmented Sub-Tab Selector */}
      <div
        className="flex flex-wrap items-center gap-1 p-1 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900"
        role="tablist"
        aria-label={lang === 'KO' ? '보안 제어 하위 섹션' : 'Security Control Sections'}
      >
        {subTabs.map((tab) => {
          const active = subTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => {
                setSubTab(tab.id);
                setFeedback(null);
              }}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                active
                  ? 'bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800/60'
              }`}
            >
              {tab.icon}
              <span>{lang === 'KO' ? tab.labelKo : tab.labelEn}</span>
            </button>
          );
        })}
      </div>

      {/* Feedback Banner */}
      {feedback && (
        <div
          role="alert"
          className={`flex flex-wrap items-center justify-between gap-3 px-4 py-3 rounded-xl border text-xs ${
            feedback.type === 'success'
              ? 'border-emerald-200 dark:border-emerald-900 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-300'
              : feedback.type === 'warning'
                ? 'border-amber-200 dark:border-amber-900 bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300'
                : 'border-rose-200 dark:border-rose-900 bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300'
          }`}
        >
          <div className="flex items-start gap-2 min-w-0">
            {feedback.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
            ) : (
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
            )}
            <span>{feedback.message}</span>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {feedback.showSecurityTarget && isDesktop && (
              <button
                type="button"
                onClick={() => handleOpenSecurity(feedback.showSecurityTarget)}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border border-current/25 hover:bg-black/5 dark:hover:bg-white/10 font-medium whitespace-nowrap cursor-pointer"
              >
                <ExternalLink className="w-3 h-3" />
                <span>{lang === 'KO' ? 'Windows 보안 설정' : 'Open Windows Security'}</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => setFeedback(null)}
              className="font-medium opacity-75 hover:opacity-100 cursor-pointer whitespace-nowrap"
            >
              {lang === 'KO' ? '닫기' : 'Dismiss'}
            </button>
          </div>
        </div>
      )}

      {/* Initial Loading Skeleton */}
      {loading && !config ? (
        <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4">
          {[1, 2, 3, 4].map((row) => (
            <div key={row} className="h-10 rounded-lg bg-slate-100 dark:bg-slate-800 animate-pulse" />
          ))}
        </section>
      ) : config ? (
        <>
          {/* SUB-TAB 1: CORE PROTECTION & CLOUD SETTINGS */}
          {subTab === 'core' && (
            <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 divide-y divide-slate-100 dark:divide-slate-800">
              <div className="px-5 py-4 space-y-0.5">
                <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  {lang === 'KO'
                    ? '바이러스 및 위협 방지 설정 · 클라우드 보호'
                    : 'Virus & Threat Protection Settings · Cloud Protection'}
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {lang === 'KO'
                    ? '실시간 감시, 동작 모니터링, 클라우드 보호(MAPS), 샘플 전송, 알림 억제 정책을 제어합니다.'
                    : 'Control Real-Time, Behavior, Cloud MAPS, Sample Submission, and Notification policy settings.'}
                </p>
              </div>

              {/* 1. Real-Time Protection */}
              <div className="px-5 py-4 flex flex-wrap items-center justify-between gap-4">
                <div className="space-y-0.5 max-w-2xl">
                  <div className="flex items-center gap-2 text-xs font-medium text-slate-900 dark:text-slate-100">
                    <span>{lang === 'KO' ? '실시간 보호 (Real-Time Protection)' : 'Real-Time Protection'}</span>
                    {tamperOn && (
                      <span className="text-[11px] font-normal text-amber-600 dark:text-amber-400">
                        · {lang === 'KO' ? '변조 방지 적용 대상' : 'Tamper-protected'}
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {lang === 'KO'
                      ? '악성 소프트웨어가 PC에 설치되거나 실행되지 않도록 즉시 탐지하고 차단합니다. 전환 시 최대 6초간 엔진 반영을 검증합니다.'
                      : 'Locates and stops malware from installing or running on your device (auto-verified for up to 6s).'}
                  </p>
                </div>
                {renderToggleButton(
                  config.status.realTimeProtectionEnabled,
                  busyKey === 'DisableRealtimeMonitoring',
                  () =>
                    handleUpdatePreference(
                      'DisableRealtimeMonitoring',
                      config.status.realTimeProtectionEnabled,
                      '실시간 보호',
                      'Real-Time Protection'
                    ),
                  { onKo: '활성', offKo: '중지됨', onEn: 'On', offEn: 'Off' }
                )}
              </div>

              {/* 2. Behavior Monitoring */}
              <div className="px-5 py-4 flex flex-wrap items-center justify-between gap-4">
                <div className="space-y-0.5 max-w-2xl">
                  <div className="text-xs font-medium text-slate-900 dark:text-slate-100">
                    {lang === 'KO' ? '동작 모니터링 (Behavior Monitoring)' : 'Behavior Monitoring'}
                  </div>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {lang === 'KO'
                      ? '실행 중인 프로세스의 비정상 행위(랜섬웨어 암호화, 인젝션 등)를 실시간 감시합니다.'
                      : 'Monitors suspicious runtime behaviors from active processes.'}
                  </p>
                </div>
                {renderToggleButton(
                  config.status.behaviorMonitorEnabled !== false,
                  busyKey === 'DisableBehaviorMonitoring',
                  () =>
                    handleUpdatePreference(
                      'DisableBehaviorMonitoring',
                      config.status.behaviorMonitorEnabled !== false,
                      '동작 모니터링',
                      'Behavior Monitoring'
                    ),
                  { onKo: '활성', offKo: '중지됨', onEn: 'On', offEn: 'Off' }
                )}
              </div>

              {/* 3. IOAV Download & Attachment Protection */}
              <div className="px-5 py-4 flex flex-wrap items-center justify-between gap-4">
                <div className="space-y-0.5 max-w-2xl">
                  <div className="text-xs font-medium text-slate-900 dark:text-slate-100">
                    {lang === 'KO'
                      ? '다운로드 · 첨부 파일 검사 (IOAV Protection)'
                      : 'Downloads & Attachments Protection (IOAV)'}
                  </div>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {lang === 'KO'
                      ? '브라우저 다운로드 파일 및 이메일 첨부 파일을 열기 전 자동으로 검사합니다.'
                      : 'Scans downloaded files and email attachments upon opening.'}
                  </p>
                </div>
                {renderToggleButton(
                  config.status.ioavProtectionEnabled !== false,
                  busyKey === 'DisableIOAVProtection',
                  () =>
                    handleUpdatePreference(
                      'DisableIOAVProtection',
                      config.status.ioavProtectionEnabled !== false,
                      '다운로드·첨부 파일 검사(IOAV)',
                      'IOAV Protection'
                    ),
                  { onKo: '활성', offKo: '중지됨', onEn: 'On', offEn: 'Off' }
                )}
              </div>

              {/* 4. Cloud-Delivered Protection (MAPSReporting) */}
              <div className="px-5 py-4 flex flex-wrap items-center justify-between gap-4">
                <div className="space-y-0.5 max-w-2xl">
                  <div className="flex items-center gap-2 text-xs font-medium text-slate-900 dark:text-slate-100">
                    <span>{lang === 'KO' ? '클라우드 전송 보호 (MAPS Reporting)' : 'Cloud-Delivered Protection (MAPS)'}</span>
                    {tamperOn && (
                      <span className="text-[11px] font-normal text-amber-600 dark:text-amber-400">
                        · {lang === 'KO' ? '변조 방지 적용 대상' : 'Tamper-protected'}
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {lang === 'KO'
                      ? 'Microsoft 클라우드 보안 분석과 연동해 최신 신종 위협을 빠르게 탐지합니다.'
                      : 'Connects with Microsoft cloud protection for rapid detection of new threats.'}
                  </p>
                </div>
                {renderSegmented<MapsReportingLevel>(
                  config.mapsReporting,
                  [
                    { value: 'Disabled', labelKo: '꺼짐', labelEn: 'Off' },
                    { value: 'Basic', labelKo: '기본', labelEn: 'Basic' },
                    { value: 'Advanced', labelKo: '고급', labelEn: 'Advanced' }
                  ],
                  'MAPSReporting',
                  '클라우드 전송 보호',
                  'Cloud-Delivered Protection'
                )}
              </div>

              {/* 5. Automatic Sample Submission */}
              <div className="px-5 py-4 flex flex-wrap items-center justify-between gap-4">
                <div className="space-y-0.5 max-w-2xl">
                  <div className="flex items-center gap-2 text-xs font-medium text-slate-900 dark:text-slate-100">
                    <span>{lang === 'KO' ? '자동 샘플 전송 (SubmitSamplesConsent)' : 'Automatic Sample Submission'}</span>
                    {tamperOn && (
                      <span className="text-[11px] font-normal text-amber-600 dark:text-amber-400">
                        · {lang === 'KO' ? '변조 방지 적용 대상' : 'Tamper-protected'}
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {lang === 'KO'
                      ? '의심스러운 실행 파일 발견 시 Microsoft 분석 서버로 샘플 파일을 자동 전송할지 지정합니다.'
                      : 'Controls whether suspicious files are automatically sent to Microsoft for analysis.'}
                  </p>
                </div>
                {renderSegmented<SampleConsentLevel>(
                  config.submitSamplesConsent,
                  [
                    { value: 'SendSafeSamples', labelKo: '안전한 샘플', labelEn: 'Safe Samples' },
                    { value: 'SendAllSamples', labelKo: '모든 샘플', labelEn: 'All Samples' },
                    { value: 'AlwaysPrompt', labelKo: '매번 확인', labelEn: 'Prompt' },
                    { value: 'NeverSend', labelKo: '전송 안 함', labelEn: 'Never' }
                  ],
                  'SubmitSamplesConsent',
                  '자동 샘플 전송',
                  'Automatic Sample Submission'
                )}
              </div>

              {/* 6. Block at First Seen */}
              <div className="px-5 py-4 flex flex-wrap items-center justify-between gap-4">
                <div className="space-y-0.5 max-w-2xl">
                  <div className="text-xs font-medium text-slate-900 dark:text-slate-100">
                    {lang === 'KO' ? '첫 발견 시 즉시 차단 (Block at First Seen)' : 'Block at First Seen'}
                  </div>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {lang === 'KO'
                      ? '클라우드 판정이 완료될 때까지 알 수 없는 실행 파일의 실행을 일시 대기하고 차단합니다.'
                      : 'Blocks unknown suspicious executables within seconds using real-time cloud verdicts.'}
                  </p>
                </div>
                {renderToggleButton(
                  !config.disableBlockAtFirstSeen,
                  busyKey === 'DisableBlockAtFirstSeen',
                  () =>
                    handleUpdatePreference(
                      'DisableBlockAtFirstSeen',
                      !config.disableBlockAtFirstSeen,
                      '첫 발견 시 차단',
                      'Block at First Seen'
                    ),
                  { onKo: '활성', offKo: '꺼짐', onEn: 'On', offEn: 'Off' }
                )}
              </div>

              {/* 7. Cloud Block Level */}
              <div className="px-5 py-4 flex flex-wrap items-center justify-between gap-4">
                <div className="space-y-0.5 max-w-2xl">
                  <div className="text-xs font-medium text-slate-900 dark:text-slate-100">
                    {lang === 'KO' ? '클라우드 차단 강도 (Cloud Block Level)' : 'Cloud Block Level'}
                  </div>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {lang === 'KO'
                      ? '미확인 파일에 대한 클라우드 차단 민감도를 설정합니다. 개발 환경은 기본값을 권장합니다.'
                      : 'Adjusts aggressiveness of cloud blocking for unknown files.'}
                  </p>
                </div>
                {renderSegmented<CloudBlockLevelType>(
                  config.cloudBlockLevel,
                  [
                    { value: 'Default', labelKo: '기본', labelEn: 'Default' },
                    { value: 'High', labelKo: '높음', labelEn: 'High' },
                    { value: 'HighPlus', labelKo: '매우 높음', labelEn: 'High+' },
                    { value: 'ZeroTolerance', labelKo: '최대', labelEn: 'Zero Tolerance' }
                  ],
                  'CloudBlockLevel',
                  '클라우드 차단 강도',
                  'Cloud Block Level'
                )}
              </div>

              {/* 8. Security Notifications Policy */}
              <div className="px-5 py-4 flex flex-wrap items-center justify-between gap-4">
                <div className="space-y-0.5 max-w-2xl">
                  <div className="text-xs font-medium text-slate-900 dark:text-slate-100">
                    {lang === 'KO'
                      ? 'Windows 보안 알림 억제 정책 (Notification_Suppress)'
                      : 'Suppress Security Notifications Policy'}
                  </div>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {lang === 'KO'
                      ? '레지스트리 UX 정책을 통해 일반 상태 알림 팝업 표시를 억제하거나 기본 표시로 되돌립니다.'
                      : 'Controls Windows Defender UX Configuration policy to suppress non-critical toast notifications.'}
                  </p>
                </div>
                {renderToggleButton(
                  config.notificationsSuppressed,
                  busyKey === 'Notification_Suppress',
                  () => handleNotificationToggle(!config.notificationsSuppressed),
                  { onKo: '알림 억제 중', offKo: '기본 표시', onEn: 'Suppressed', offEn: 'Default' }
                )}
              </div>
            </section>
          )}

          {/* SUB-TAB 2: RANSOMWARE (CONTROLLED FOLDER ACCESS), PUA & NETWORK PROTECTION */}
          {subTab === 'ransomware' && (
            <div className="space-y-5">
              <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 divide-y divide-slate-100 dark:divide-slate-800">
                <div className="px-5 py-4 space-y-0.5">
                  <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                    {lang === 'KO'
                      ? '랜섬웨어 방지 · 앱 평판 · 네트워크 보호'
                      : 'Ransomware · PUA & Network Protection'}
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {lang === 'KO'
                      ? '변조 방지(Tamper Protection)와 무관하게 바로 적용 및 테스트(감사 모드)할 수 있는 보호 기능입니다.'
                      : 'Protection controls that can be toggled or audited directly regardless of Tamper Protection state.'}
                  </p>
                </div>

                {/* Controlled Folder Access */}
                <div className="px-5 py-4 flex flex-wrap items-center justify-between gap-4">
                  <div className="space-y-0.5 max-w-2xl">
                    <div className="text-xs font-medium text-slate-900 dark:text-slate-100">
                      {lang === 'KO'
                        ? '제어된 폴더 액세스 (랜섬웨어 방지)'
                        : 'Controlled Folder Access (Ransomware Protection)'}
                    </div>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      {lang === 'KO'
                        ? '신뢰할 수 없는 앱이 문서·사진·지정 폴더의 파일을 암호화하거나 수정하지 못하도록 차단합니다.'
                        : 'Protects important folders from unauthorized modification by untrusted apps.'}
                    </p>
                  </div>
                  {renderSegmented<GuardFeatureState>(
                    config.controlledFolderAccess,
                    [
                      { value: 'Disabled', labelKo: '꺼짐', labelEn: 'Off' },
                      { value: 'Enabled', labelKo: '켜짐', labelEn: 'Enabled' },
                      { value: 'AuditMode', labelKo: '감사 모드', labelEn: 'Audit' }
                    ],
                    'EnableControlledFolderAccess',
                    '제어된 폴더 액세스',
                    'Controlled Folder Access',
                    'ransomwareprotection'
                  )}
                </div>

                {/* PUA Protection */}
                <div className="px-5 py-4 flex flex-wrap items-center justify-between gap-4">
                  <div className="space-y-0.5 max-w-2xl">
                    <div className="text-xs font-medium text-slate-900 dark:text-slate-100">
                      {lang === 'KO'
                        ? 'PUA (원치 않는 앱 · 번들 광고 프로그램) 차단'
                        : 'Potentially Unwanted App (PUA) Blocking'}
                    </div>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      {lang === 'KO'
                        ? '애드웨어, 크립토마이너, 원치 않는 번들 설치 프로그램 다운로드를 감지해 차단합니다.'
                        : 'Blocks adware, bundleware, and coinminers based on reputation.'}
                    </p>
                  </div>
                  {renderSegmented<GuardFeatureState>(
                    config.puaProtection,
                    [
                      { value: 'Disabled', labelKo: '꺼짐', labelEn: 'Off' },
                      { value: 'Enabled', labelKo: '켜짐', labelEn: 'Enabled' },
                      { value: 'AuditMode', labelKo: '감사 모드', labelEn: 'Audit' }
                    ],
                    'PUAProtection',
                    'PUA 차단',
                    'PUA Protection'
                  )}
                </div>

                {/* Network Protection */}
                <div className="px-5 py-4 flex flex-wrap items-center justify-between gap-4">
                  <div className="space-y-0.5 max-w-2xl">
                    <div className="text-xs font-medium text-slate-900 dark:text-slate-100">
                      {lang === 'KO' ? '네트워크 보호 (피싱 · 악성 도메인 차단)' : 'Network Protection'}
                    </div>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      {lang === 'KO'
                        ? 'SmartScreen 평판 기반으로 악성 C2 서버·피싱 IP·도메인 아웃바운드 연결을 차단합니다.'
                        : 'Blocks outbound connections to malicious hosts and phishing domains via SmartScreen.'}
                    </p>
                  </div>
                  {renderSegmented<GuardFeatureState>(
                    config.networkProtection,
                    [
                      { value: 'Disabled', labelKo: '꺼짐', labelEn: 'Off' },
                      { value: 'Enabled', labelKo: '켜짐', labelEn: 'Enabled' },
                      { value: 'AuditMode', labelKo: '감사 모드', labelEn: 'Audit' }
                    ],
                    'EnableNetworkProtection',
                    '네트워크 보호',
                    'Network Protection'
                  )}
                </div>
              </section>

              {/* Protected Folders & Allowed Apps Split Grid */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 items-stretch">
                {/* Protected Folders */}
                <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex flex-col">
                  <div className="p-5 border-b border-slate-100 dark:border-slate-800 space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <h4 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                          {lang === 'KO' ? '보호된 폴더 목록' : 'Protected Folders'}
                        </h4>
                        <p className="text-xs text-slate-500 dark:text-slate-400">
                          {lang === 'KO'
                            ? '기본 시스템 폴더 외에 추가로 보호할 사용자 폴더를 등록합니다.'
                            : 'Add custom folders protected by Controlled Folder Access.'}
                        </p>
                      </div>
                      <span className="font-mono tabular-nums text-xs text-slate-500 dark:text-slate-400 shrink-0">
                        {config.protectedFolders.length}
                      </span>
                    </div>

                    <div className="flex items-center gap-2">
                      <input
                        type="text"
                        value={protectedFolderInput}
                        onChange={(e) => setProtectedFolderInput(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') handleManageList('protectedFolder', 'add', protectedFolderInput);
                        }}
                        placeholder="D:\Work\ImportantDocs"
                        className="flex-1 min-w-0 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs font-mono text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-500/40"
                      />
                      <button
                        type="button"
                        onClick={() => handleBrowseFolder('protectedFolder')}
                        title={lang === 'KO' ? '폴더 탐색' : 'Browse folder'}
                        className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 cursor-pointer shrink-0"
                      >
                        <FolderOpen className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        disabled={!protectedFolderInput.trim() || busyKey !== null}
                        onClick={() => handleManageList('protectedFolder', 'add', protectedFolderInput)}
                        className="inline-flex items-center gap-1 px-3 py-2 rounded-lg bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 hover:bg-slate-800 dark:hover:bg-white disabled:opacity-45 text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        {busyKey?.startsWith('protectedFolder:add:') ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <Plus className="w-3.5 h-3.5" />
                        )}
                        <span>
                          {busyKey?.startsWith('protectedFolder:add:')
                            ? lang === 'KO'
                              ? '추가 중...'
                              : 'Adding...'
                            : lang === 'KO'
                              ? '추가'
                              : 'Add'}
                        </span>
                      </button>
                    </div>
                  </div>

                  {config.protectedFolders.length === 0 ? (
                    <div className="flex-1 flex flex-col items-center justify-center py-10 px-5 text-center text-xs text-slate-500 dark:text-slate-400">
                      <p>
                        {lang === 'KO'
                          ? '사용자 지정 보호 폴더가 없습니다. (Windows 기본 폴더는 자동 보호됨)'
                          : 'No custom protected folders added.'}
                      </p>
                    </div>
                  ) : (
                    <div className="divide-y divide-slate-100 dark:divide-slate-800 max-h-64 overflow-y-auto">
                      {config.protectedFolders.map((folder) => {
                        const isRemoving = busyKey === `protectedFolder:remove:${folder}`;
                        return (
                          <div
                            key={folder}
                            className={`flex items-center justify-between gap-3 px-5 py-2.5 text-xs transition-colors ${
                              isRemoving
                                ? 'bg-rose-50/70 dark:bg-rose-950/30 opacity-65'
                                : 'hover:bg-slate-50 dark:hover:bg-slate-800/40'
                            }`}
                          >
                            <span className="font-mono text-slate-800 dark:text-slate-200 truncate" title={folder}>
                              {folder}
                            </span>
                            <button
                              type="button"
                              disabled={busyKey !== null}
                              onClick={() => handleManageList('protectedFolder', 'remove', folder)}
                              className="p-1.5 rounded-md text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 disabled:opacity-50 transition-colors shrink-0 cursor-pointer"
                              aria-label={lang === 'KO' ? `${folder} 제거` : `Remove ${folder}`}
                            >
                              {isRemoving ? (
                                <Loader2 className="w-3.5 h-3.5 animate-spin text-rose-500" />
                              ) : (
                                <Trash2 className="w-3.5 h-3.5" />
                              )}
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </section>

                {/* Allowed Apps */}
                <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex flex-col">
                  <div className="p-5 border-b border-slate-100 dark:border-slate-800 space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <h4 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                          {lang === 'KO' ? '허용된 앱 목록 (.exe)' : 'Allowed Applications'}
                        </h4>
                        <p className="text-xs text-slate-500 dark:text-slate-400">
                          {lang === 'KO'
                            ? '제어된 폴더 액세스에서 변경을 허용할 신뢰 실행 파일을 등록합니다.'
                            : 'Allow trusted executables to modify Protected Folders.'}
                        </p>
                      </div>
                      <span className="font-mono tabular-nums text-xs text-slate-500 dark:text-slate-400 shrink-0">
                        {config.allowedApps.length}
                      </span>
                    </div>

                    <div className="flex items-center gap-2">
                      <input
                        type="text"
                        value={allowedAppInput}
                        onChange={(e) => setAllowedAppInput(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') handleManageList('allowedApp', 'add', allowedAppInput);
                        }}
                        placeholder="C:\Program Files\App\tool.exe"
                        className="flex-1 min-w-0 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs font-mono text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-500/40"
                      />
                      <button
                        type="button"
                        onClick={handleBrowseExe}
                        title={lang === 'KO' ? '실행 파일(.exe) 탐색' : 'Browse executable'}
                        className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 cursor-pointer shrink-0"
                      >
                        <FolderOpen className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        disabled={!allowedAppInput.trim() || busyKey !== null}
                        onClick={() => handleManageList('allowedApp', 'add', allowedAppInput)}
                        className="inline-flex items-center gap-1 px-3 py-2 rounded-lg bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 hover:bg-slate-800 dark:hover:bg-white disabled:opacity-45 text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        {busyKey?.startsWith('allowedApp:add:') ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <Plus className="w-3.5 h-3.5" />
                        )}
                        <span>
                          {busyKey?.startsWith('allowedApp:add:')
                            ? lang === 'KO'
                              ? '추가 중...'
                              : 'Adding...'
                            : lang === 'KO'
                              ? '추가'
                              : 'Add'}
                        </span>
                      </button>
                    </div>
                  </div>

                  {config.allowedApps.length === 0 ? (
                    <div className="flex-1 flex flex-col items-center justify-center py-10 px-5 text-center text-xs text-slate-500 dark:text-slate-400">
                      <p>
                        {lang === 'KO'
                          ? '등록된 허용 앱이 없습니다.'
                          : 'No custom allowed applications registered.'}
                      </p>
                    </div>
                  ) : (
                    <div className="divide-y divide-slate-100 dark:divide-slate-800 max-h-64 overflow-y-auto">
                      {config.allowedApps.map((appPath) => {
                        const isRemoving = busyKey === `allowedApp:remove:${appPath}`;
                        return (
                          <div
                            key={appPath}
                            className={`flex items-center justify-between gap-3 px-5 py-2.5 text-xs transition-colors ${
                              isRemoving
                                ? 'bg-rose-50/70 dark:bg-rose-950/30 opacity-65'
                                : 'hover:bg-slate-50 dark:hover:bg-slate-800/40'
                            }`}
                          >
                            <span className="font-mono text-slate-800 dark:text-slate-200 truncate" title={appPath}>
                              {appPath}
                            </span>
                            <button
                              type="button"
                              disabled={busyKey !== null}
                              onClick={() => handleManageList('allowedApp', 'remove', appPath)}
                              className="p-1.5 rounded-md text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 disabled:opacity-50 transition-colors shrink-0 cursor-pointer"
                              aria-label={lang === 'KO' ? `${appPath} 제거` : `Remove ${appPath}`}
                            >
                              {isRemoving ? (
                                <Loader2 className="w-3.5 h-3.5 animate-spin text-rose-500" />
                              ) : (
                                <Trash2 className="w-3.5 h-3.5" />
                              )}
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </section>
              </div>
            </div>
          )}

          {/* SUB-TAB 3: SCAN, SIGNATURE UPDATES & THREAT DETECTIONS */}
          {subTab === 'scan' && (
            <div className="space-y-5">
              {/* Scans & Signature Update Grid */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 items-stretch">
                {/* Instant & Custom Scans */}
                <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 flex flex-col justify-between gap-4">
                  <div className="space-y-3">
                    <div>
                      <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                        {lang === 'KO' ? '바이러스 및 위협 즉시 검사' : 'On-Demand Threat Scans'}
                      </h3>
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                        {lang === 'KO'
                          ? '빠른 검사, 백그라운드 전체 검사, 지정 폴더 검사 및 오프라인 부팅 검사를 실행합니다.'
                          : 'Run Quick, background Full, Custom folder, or Microsoft Defender Offline scan.'}
                      </p>
                    </div>

                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        disabled={busyKey !== null}
                        onClick={() => handleRunScan('QuickScan')}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        {busyKey === 'scan:QuickScan' ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <Play className="w-3.5 h-3.5" />
                        )}
                        <span>
                          {busyKey === 'scan:QuickScan'
                            ? lang === 'KO'
                              ? '빠른 검사 중...'
                              : 'Scanning...'
                            : lang === 'KO'
                              ? '빠른 검사'
                              : 'Quick Scan'}
                        </span>
                      </button>

                      <button
                        type="button"
                        disabled={busyKey !== null}
                        onClick={() => handleRunScan('FullScan')}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-50 text-xs font-medium text-slate-700 dark:text-slate-200 whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        {busyKey === 'scan:FullScan' ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin text-sky-600 dark:text-sky-400" />
                        ) : (
                          <HardDrive className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400" />
                        )}
                        <span>
                          {busyKey === 'scan:FullScan'
                            ? lang === 'KO'
                              ? '시작 중...'
                              : 'Starting...'
                            : lang === 'KO'
                              ? '전체 검사 시작'
                              : 'Full Scan'}
                        </span>
                      </button>

                      <button
                        type="button"
                        disabled={busyKey !== null}
                        onClick={() => setConfirmOfflineScan(true)}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/35 hover:bg-amber-100 dark:hover:bg-amber-900/40 disabled:opacity-50 text-xs font-medium text-amber-800 dark:text-amber-300 whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        {busyKey === 'scan:OfflineScan' ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <ShieldAlert className="w-3.5 h-3.5" />
                        )}
                        <span>
                          {busyKey === 'scan:OfflineScan'
                            ? lang === 'KO'
                              ? '예약 중...'
                              : 'Scheduling...'
                            : lang === 'KO'
                              ? '오프라인 검사 예약'
                              : 'Offline Scan'}
                        </span>
                      </button>
                    </div>

                    <div className="pt-2 border-t border-slate-100 dark:border-slate-800 space-y-2">
                      <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                        {lang === 'KO' ? '사용자 지정 폴더 검사' : 'Custom Folder Scan'}
                      </label>
                      <div className="flex items-center gap-2">
                        <input
                          type="text"
                          value={customScanPath}
                          onChange={(e) => setCustomScanPath(e.target.value)}
                          placeholder="C:\Users\Developer\Downloads"
                          className="flex-1 min-w-0 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs font-mono text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-500/40"
                        />
                        <button
                          type="button"
                          onClick={() => handleBrowseFolder('customScan')}
                          title={lang === 'KO' ? '검사할 폴더 선택' : 'Select folder'}
                          className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 cursor-pointer shrink-0"
                        >
                          <FolderOpen className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          disabled={!customScanPath.trim() || busyKey !== null}
                          onClick={() => handleRunScan('CustomScan')}
                          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 hover:bg-slate-800 dark:hover:bg-white disabled:opacity-45 text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
                        >
                          {busyKey === 'scan:CustomScan' ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          ) : (
                            <Search className="w-3.5 h-3.5" />
                          )}
                          <span>
                            {busyKey === 'scan:CustomScan'
                              ? lang === 'KO'
                                ? '검사 중...'
                                : 'Scanning...'
                              : lang === 'KO'
                                ? '검사'
                                : 'Scan'}
                          </span>
                        </button>
                      </div>
                    </div>
                  </div>

                  <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
                    <span>
                      {lang === 'KO' ? '최근 빠른 검사:' : 'Last Quick:'}{' '}
                      {config.quickScanEndTime || (lang === 'KO' ? '기록 없음' : 'None')}
                    </span>
                    <span>
                      {lang === 'KO' ? '최근 전체 검사:' : 'Last Full:'}{' '}
                      {config.fullScanEndTime || (lang === 'KO' ? '기록 없음' : 'None')}
                    </span>
                  </div>
                </section>

                {/* Signature Update Card */}
                <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 flex flex-col justify-between gap-4">
                  <div className="space-y-3">
                    <div>
                      <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                        {lang === 'KO' ? '보안 인텔리전스 (바이러스 정의) 업데이트' : 'Security Intelligence Updates'}
                      </h3>
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                        {lang === 'KO'
                          ? '최신 Microsoft Defender 악성 코드 정의 데이터베이스를 확인하고 즉시 업데이트합니다.'
                          : 'Check and apply the latest Microsoft Defender malware signature definitions.'}
                      </p>
                    </div>

                    <div className="divide-y divide-slate-100 dark:divide-slate-800 border border-slate-100 dark:border-slate-800 rounded-lg text-xs">
                      <div className="flex items-center justify-between px-4 py-2.5">
                        <span className="text-slate-500 dark:text-slate-400">
                          {lang === 'KO' ? '정의 버전' : 'Signature Version'}
                        </span>
                        <span className="font-mono tabular-nums font-medium text-slate-900 dark:text-slate-100">
                          {config.status.signatureVersion || '-'}
                        </span>
                      </div>
                      <div className="flex items-center justify-between px-4 py-2.5">
                        <span className="text-slate-500 dark:text-slate-400">
                          {lang === 'KO' ? '엔진 버전' : 'Engine Version'}
                        </span>
                        <span className="font-mono tabular-nums font-medium text-slate-900 dark:text-slate-100">
                          {config.status.engineVersion || '-'}
                        </span>
                      </div>
                      <div className="flex items-center justify-between px-4 py-2.5">
                        <span className="text-slate-500 dark:text-slate-400">
                          {lang === 'KO' ? '마지막 업데이트' : 'Last Updated'}
                        </span>
                        <span className="font-mono tabular-nums text-slate-700 dark:text-slate-300">
                          {config.signatureLastUpdated || '-'}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-3">
                    <button
                      type="button"
                      disabled={busyKey !== null}
                      onClick={handleUpdateSignatures}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 hover:bg-slate-800 dark:hover:bg-white disabled:opacity-50 text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      {busyKey === 'signature' ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Download className="w-3.5 h-3.5" />
                      )}
                      <span>
                        {busyKey === 'signature'
                          ? lang === 'KO'
                            ? '정의 업데이트 중...'
                            : 'Updating...'
                          : lang === 'KO'
                            ? '보안 정의 업데이트 확인'
                            : 'Check & Update Definitions'}
                      </span>
                    </button>

                    {isDesktop && (
                      <button
                        type="button"
                        onClick={() => handleOpenSecurity('protectionhistory')}
                        className="inline-flex items-center gap-1 text-xs font-medium text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200 whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        <ExternalLink className="w-3 h-3" />
                        <span>{lang === 'KO' ? '보호 기록 열기' : 'Protection History'}</span>
                      </button>
                    )}
                  </div>
                </section>
              </div>

              {/* Recent Threat Detections */}
              <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
                <div className="flex items-center justify-between gap-4 px-5 py-4 border-b border-slate-100 dark:border-slate-800">
                  <div>
                    <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                      {lang === 'KO' ? '최근 위협 탐지 기록 (Get-MpThreatDetection)' : 'Recent Threat Detections'}
                    </h3>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                      {lang === 'KO'
                        ? 'Microsoft Defender가 최근 탐지하거나 조치한 위협 내역 최대 15건을 조회합니다.'
                        : 'Shows up to 15 recent threat detection records reported by Windows Defender.'}
                    </p>
                  </div>
                  {config.recentThreats.length > 0 && (
                    <button
                      type="button"
                      disabled={busyKey !== null}
                      onClick={handleClearThreats}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-50 text-xs font-medium text-slate-700 dark:text-slate-200 whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      {busyKey === 'clearThreats' ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Trash2 className="w-3.5 h-3.5" />
                      )}
                      <span>
                        {busyKey === 'clearThreats'
                          ? lang === 'KO'
                            ? '정리 중...'
                            : 'Clearing...'
                          : lang === 'KO'
                            ? '탐지 캐시 정리'
                            : 'Clear Threat Cache'}
                      </span>
                    </button>
                  )}
                </div>

                {config.recentThreats.length === 0 ? (
                  <div className="py-12 px-5 text-center space-y-1.5">
                    <ShieldCheck className="w-7 h-7 mx-auto text-emerald-500/80" />
                    <p className="text-xs font-medium text-slate-700 dark:text-slate-300">
                      {lang === 'KO' ? '탐지된 위협 기록이 없습니다' : 'No threat detections recorded'}
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      {lang === 'KO'
                        ? '현재 PC에서 최근 탐지된 위협 항목이 확인되지 않았습니다.'
                        : 'No recent threat events found in Defender protection history.'}
                    </p>
                  </div>
                ) : (
                  <div className="divide-y divide-slate-100 dark:divide-slate-800">
                    {config.recentThreats.map((threat, idx) => (
                      <div
                        key={`${threat.id || 'threat'}-${idx}`}
                        className="px-5 py-3 flex flex-wrap items-start justify-between gap-3 text-xs hover:bg-slate-50 dark:hover:bg-slate-800/30"
                      >
                        <div className="space-y-1 min-w-0">
                          <div className="flex flex-wrap items-center gap-2 font-medium text-slate-900 dark:text-slate-100">
                            <span>{threat.name}</span>
                            {threat.time && (
                              <span className="font-mono tabular-nums text-[11px] font-normal text-slate-500 dark:text-slate-400">
                                · {threat.time}
                              </span>
                            )}
                          </div>
                          {threat.resources && threat.resources.length > 0 && (
                            <div className="font-mono text-[11px] text-slate-500 dark:text-slate-400 truncate max-w-2xl">
                              {threat.resources.join(', ')}
                            </div>
                          )}
                        </div>
                        <span
                          className={`text-xs font-medium whitespace-nowrap shrink-0 ${
                            threat.actionSuccess
                              ? 'text-emerald-700 dark:text-emerald-400'
                              : 'text-amber-700 dark:text-amber-400'
                          }`}
                        >
                          {threat.actionSuccess
                            ? lang === 'KO'
                              ? '조치 완료'
                              : 'Resolved'
                            : lang === 'KO'
                              ? '확인 필요'
                              : 'Attention Needed'}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            </div>
          )}

          {/* SUB-TAB 4: ENGINE SCAN OPTIONS, CPU LIMIT & IP EXCLUSIONS */}
          {subTab === 'advanced' && (
            <div className="space-y-5">
              <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 divide-y divide-slate-100 dark:divide-slate-800">
                <div className="px-5 py-4 space-y-0.5">
                  <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                    {lang === 'KO'
                      ? '성능 제어 및 세부 검사 옵션'
                      : 'Scan Performance & Engine Options'}
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {lang === 'KO'
                      ? '백그라운드 검사 시 CPU 점유율 상한과 압축 파일·스크립트·외부 드라이브 검사 여부를 설정합니다.'
                      : 'Configure maximum CPU limit during scans and granular archive, script, and drive scanning toggles.'}
                  </p>
                </div>

                {/* ScanAvgCPULoadFactor Slider */}
                <div className="px-5 py-4 flex flex-wrap items-center justify-between gap-4">
                  <div className="space-y-0.5 max-w-xl">
                    <div className="text-xs font-medium text-slate-900 dark:text-slate-100">
                      {lang === 'KO'
                        ? '예약 · 백그라운드 검사 최대 CPU 점유율 (ScanAvgCPULoadFactor)'
                        : 'Max CPU Usage During Scans (ScanAvgCPULoadFactor)'}
                    </div>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      {lang === 'KO'
                        ? '0%(제한 없음) 또는 5%~100% 범위에서 검사 중 CPU 사용률 상한을 설정합니다. (기본 50%)'
                        : 'Limits average CPU load during Defender scans: 0% (unlimited) or 5%–100% (default 50%).'}
                    </p>
                  </div>

                  <div className="flex items-center gap-3 shrink-0">
                    <input
                      type="range"
                      min={0}
                      max={100}
                      step={5}
                      value={cpuSlider}
                      onChange={(e) => setCpuSlider(Number(e.target.value))}
                      aria-label={lang === 'KO' ? '최대 CPU 점유율' : 'Max CPU Percentage'}
                      className="w-36 accent-emerald-600 cursor-pointer"
                    />
                    <span className="w-20 text-right font-mono tabular-nums text-xs font-semibold text-slate-900 dark:text-slate-100 whitespace-nowrap">
                      {cpuSlider === 0 ? (lang === 'KO' ? '0%(무제한)' : '0%(Unlim)') : `${cpuSlider}%`}
                    </span>
                    <button
                      type="button"
                      disabled={cpuSlider === config.scanAvgCpuLoadFactor || busyKey !== null}
                      onClick={() =>
                        handleUpdatePreference(
                          'ScanAvgCPULoadFactor',
                          cpuSlider,
                          cpuSlider === 0 ? 'CPU 제한 (0% 무제한)' : `CPU 제한 (${cpuSlider}%)`,
                          cpuSlider === 0 ? 'CPU limit (0% unlimited)' : `CPU limit (${cpuSlider}%)`
                        )
                      }
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 hover:bg-slate-800 dark:hover:bg-white disabled:opacity-40 text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      {busyKey === 'ScanAvgCPULoadFactor' && (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      )}
                      <span>
                        {busyKey === 'ScanAvgCPULoadFactor'
                          ? lang === 'KO'
                            ? '적용 중...'
                            : 'Applying...'
                          : lang === 'KO'
                            ? '적용'
                            : 'Apply'}
                      </span>
                    </button>
                  </div>
                </div>

                {/* Archive Scanning */}
                <div className="px-5 py-4 flex flex-wrap items-center justify-between gap-4">
                  <div className="space-y-0.5 max-w-2xl">
                    <div className="text-xs font-medium text-slate-900 dark:text-slate-100">
                      {lang === 'KO' ? '압축 파일 내부 검사 (.zip · .cab 등)' : 'Scan Archive Files (.zip, .cab)'}
                    </div>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      {lang === 'KO'
                        ? '대용량 빌드 아카이브 작업 시 압축 파일 내부 검사를 끄면 I/O 지연을 줄일 수 있습니다.'
                        : 'Disable scanning inside archive containers to speed up large build artifact workflows.'}
                    </p>
                  </div>
                  {renderToggleButton(
                    !config.disableArchiveScanning,
                    busyKey === 'DisableArchiveScanning',
                    () =>
                      handleUpdatePreference(
                        'DisableArchiveScanning',
                        !config.disableArchiveScanning,
                        '압축 파일 검사',
                        'Archive Scanning'
                      )
                  )}
                </div>

                {/* Script Scanning */}
                <div className="px-5 py-4 flex flex-wrap items-center justify-between gap-4">
                  <div className="space-y-0.5 max-w-2xl">
                    <div className="flex items-center gap-2 text-xs font-medium text-slate-900 dark:text-slate-100">
                      <span>{lang === 'KO' ? '스크립트 검사 (PowerShell · JS · VBS)' : 'Script Scanning'}</span>
                      {tamperOn && (
                        <span className="text-[11px] font-normal text-amber-600 dark:text-amber-400">
                          · {lang === 'KO' ? '변조 방지 영향' : 'Tamper-protected'}
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      {lang === 'KO'
                        ? 'AMSI 연동으로 PowerShell 및 스크립트 런타임 악성 코드를 검사합니다.'
                        : 'Inspects scripts during execution via AMSI.'}
                    </p>
                  </div>
                  {renderToggleButton(
                    !config.disableScriptScanning,
                    busyKey === 'DisableScriptScanning',
                    () =>
                      handleUpdatePreference(
                        'DisableScriptScanning',
                        !config.disableScriptScanning,
                        '스크립트 검사',
                        'Script Scanning'
                      )
                  )}
                </div>

                {/* Removable Drive Scanning */}
                <div className="px-5 py-4 flex flex-wrap items-center justify-between gap-4">
                  <div className="space-y-0.5 max-w-2xl">
                    <div className="text-xs font-medium text-slate-900 dark:text-slate-100">
                      {lang === 'KO' ? '이동식 드라이브(USB) 전체 검사' : 'Scan Removable Drives (USB)'}
                    </div>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      {lang === 'KO'
                        ? '전체 검사 시 연결된 USB 플래시 드라이브 및 외장 미디어를 함께 검사합니다.'
                        : 'Include removable USB drives during Full Scans.'}
                    </p>
                  </div>
                  {renderToggleButton(
                    !config.disableRemovableDriveScanning,
                    busyKey === 'DisableRemovableDriveScanning',
                    () =>
                      handleUpdatePreference(
                        'DisableRemovableDriveScanning',
                        !config.disableRemovableDriveScanning,
                        '이동식 드라이브 검사',
                        'Removable Drive Scanning'
                      )
                  )}
                </div>

                {/* Mapped Network Drives Full Scan */}
                <div className="px-5 py-4 flex flex-wrap items-center justify-between gap-4">
                  <div className="space-y-0.5 max-w-2xl">
                    <div className="text-xs font-medium text-slate-900 dark:text-slate-100">
                      {lang === 'KO' ? '매핑된 네트워크 드라이브 전체 검사' : 'Scan Mapped Network Drives (Full Scan)'}
                    </div>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      {lang === 'KO'
                        ? '전체 검사 시 SMB/NAS 네트워크 드라이브까지 포함할지 설정합니다. (일반적으로 끄기 권장)'
                        : 'Include mapped network shares during Full Scans (usually off for performance).'}
                    </p>
                  </div>
                  {renderToggleButton(
                    !config.disableScanningMappedNetworkDrives,
                    busyKey === 'DisableScanningMappedNetworkDrivesForFullScan',
                    () =>
                      handleUpdatePreference(
                        'DisableScanningMappedNetworkDrivesForFullScan',
                        !config.disableScanningMappedNetworkDrives,
                        '네트워크 드라이브 전체 검사',
                        'Mapped Network Drive Scanning'
                      )
                  )}
                </div>

                {/* Email Scanning */}
                <div className="px-5 py-4 flex flex-wrap items-center justify-between gap-4">
                  <div className="space-y-0.5 max-w-2xl">
                    <div className="text-xs font-medium text-slate-900 dark:text-slate-100">
                      {lang === 'KO' ? '이메일 파일 구문 분석 및 검사' : 'Email Archive Scanning'}
                    </div>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      {lang === 'KO'
                        ? '.pst · .ost 등 로컬 메일 보관 파일 내부 첨부 위협을 검사합니다.'
                        : 'Parse and scan mailbox archive files for embedded threats.'}
                    </p>
                  </div>
                  {renderToggleButton(
                    !config.disableEmailScanning,
                    busyKey === 'DisableEmailScanning',
                    () =>
                      handleUpdatePreference(
                        'DisableEmailScanning',
                        !config.disableEmailScanning,
                        '이메일 파일 검사',
                        'Email Scanning'
                      )
                  )}
                </div>
              </section>

              {/* IP Address Exclusions (ExclusionIpAddress) */}
              <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
                <div className="p-5 border-b border-slate-100 dark:border-slate-800 space-y-3">
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2">
                      <Globe className="w-4 h-4 text-sky-600 dark:text-sky-400 shrink-0" />
                      <div>
                        <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                          {lang === 'KO' ? 'IP 주소 검사 예외 (ExclusionIpAddress)' : 'IP Address Exclusions'}
                        </h3>
                        <p className="text-xs text-slate-500 dark:text-slate-400">
                          {lang === 'KO'
                            ? '네트워크 보호 검사에서 제외할 신뢰 내부 서버 IPv4 / IPv6 또는 CIDR 대역을 관리합니다.'
                            : 'Manage trusted IPv4, IPv6, or CIDR ranges excluded from Defender network inspection.'}
                        </p>
                      </div>
                    </div>
                    <span className="font-mono tabular-nums text-xs text-slate-500 dark:text-slate-400 shrink-0">
                      {config.exclusionIpAddresses.length}
                    </span>
                  </div>

                  <div className="flex items-center gap-2 max-w-xl">
                    <input
                      type="text"
                      value={ipExclusionInput}
                      onChange={(e) => setIpExclusionInput(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') handleManageList('exclusionIp', 'add', ipExclusionInput);
                      }}
                      placeholder="192.168.10.0/24"
                      className="flex-1 min-w-0 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs font-mono text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-500/40"
                    />
                    <button
                      type="button"
                      disabled={!ipExclusionInput.trim() || busyKey !== null}
                      onClick={() => handleManageList('exclusionIp', 'add', ipExclusionInput)}
                      className="inline-flex items-center gap-1 px-3.5 py-2 rounded-lg bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 hover:bg-slate-800 dark:hover:bg-white disabled:opacity-45 text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      {busyKey?.startsWith('exclusionIp:add:') ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Plus className="w-3.5 h-3.5" />
                      )}
                      <span>
                        {busyKey?.startsWith('exclusionIp:add:')
                          ? lang === 'KO'
                            ? '추가 중...'
                            : 'Adding...'
                          : lang === 'KO'
                            ? 'IP 추가'
                            : 'Add IP'}
                      </span>
                    </button>
                  </div>
                </div>

                {config.exclusionIpAddresses.length === 0 ? (
                  <div className="py-10 px-5 text-center text-xs text-slate-500 dark:text-slate-400">
                    {lang === 'KO' ? '등록된 IP 주소 예외가 없습니다.' : 'No IP address exclusions configured.'}
                  </div>
                ) : (
                  <div className="divide-y divide-slate-100 dark:divide-slate-800">
                    {config.exclusionIpAddresses.map((ip) => {
                      const isRemoving = busyKey === `exclusionIp:remove:${ip}`;
                      return (
                        <div
                          key={ip}
                          className={`flex items-center justify-between gap-3 px-5 py-2.5 text-xs transition-colors ${
                            isRemoving
                              ? 'bg-rose-50/70 dark:bg-rose-950/30 opacity-65'
                              : 'hover:bg-slate-50 dark:hover:bg-slate-800/40'
                          }`}
                        >
                          <span className="font-mono tabular-nums text-slate-800 dark:text-slate-200">{ip}</span>
                          <button
                            type="button"
                            disabled={busyKey !== null}
                            onClick={() => handleManageList('exclusionIp', 'remove', ip)}
                            className="p-1.5 rounded-md text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 disabled:opacity-50 transition-colors shrink-0 cursor-pointer"
                            aria-label={lang === 'KO' ? `${ip} 제거` : `Remove ${ip}`}
                          >
                            {isRemoving ? (
                              <Loader2 className="w-3.5 h-3.5 animate-spin text-rose-500" />
                            ) : (
                              <Trash2 className="w-3.5 h-3.5" />
                            )}
                          </button>
                        </div>
                      );
                    })}
                  </div>
                )}
              </section>
            </div>
          )}
        </>
      ) : (
        <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-8 text-center space-y-3">
          <AlertTriangle className="w-7 h-7 mx-auto text-amber-500" />
          <p className="text-xs font-medium text-slate-700 dark:text-slate-300">
            {lang === 'KO'
              ? 'Windows Defender 보안 구성을 불러오지 못했습니다.'
              : 'Unable to load Windows Defender security configuration.'}
          </p>
          <button
            type="button"
            onClick={() => loadConfig(false)}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 text-xs font-semibold cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>{lang === 'KO' ? '다시 시도' : 'Retry'}</span>
          </button>
        </section>
      )}

      <ConfirmModal
        open={confirmOfflineScan}
        title={
          lang === 'KO'
            ? 'Microsoft Defender 오프라인 검사를 예약할까요?'
            : 'Schedule Microsoft Defender Offline Scan?'
        }
        description={
          lang === 'KO'
            ? '오프라인 검사를 시작하면 약 1분 내로 PC가 자동으로 다시 시작되어 부팅 전 정밀 검사를 약 15분간 수행합니다. 실행 전 열려 있는 문서를 저장하세요.'
            : 'Running an Offline scan restarts your PC within ~1 minute to scan outside Windows for ~15 minutes. Save any open work first.'
        }
        confirmLabel={lang === 'KO' ? '재부팅 및 오프라인 검사' : 'Restart & Scan'}
        cancelLabel={lang === 'KO' ? '취소' : 'Cancel'}
        destructive
        onCancel={() => setConfirmOfflineScan(false)}
        onConfirm={() => {
          setConfirmOfflineScan(false);
          handleRunScan('OfflineScan');
        }}
      />

      <ConfirmModal
        open={confirmResetDefaults}
        title={
          lang === 'KO'
            ? '보안 설정을 Windows 기본 환경 값으로 돌릴까요?'
            : 'Restore Defender Security Defaults?'
        }
        description={
          lang === 'KO'
            ? '실시간·동작·IOAV 보호 켜짐, 클라우드 보호 고급·안전한 샘플 자동 전송·첫 발견 시 차단 켜짐, 알림 억제 해제, 제어된 폴더 액세스 끄기, PUA 차단 켜기, 네트워크 보호 끄기, 검사 CPU 제한 50% 등 Windows 기본 값으로 되돌립니다. 등록된 예외 항목과 보호 폴더·허용 앱·IP 예외 목록은 그대로 유지됩니다.'
            : 'Restores Windows Defender defaults: Real-time/Behavior/IOAV On, Cloud Advanced, Send Safe Samples, Block at First Seen On, Notifications enabled, Controlled Folder Access Off, PUA Protection On, Network Protection Off, Scan CPU Limit 50%, and default engine scan flags. Your registered exclusions, protected folders, allowed apps, and IP exclusions remain intact.'
        }
        confirmLabel={lang === 'KO' ? '기본값으로 복원' : 'Restore Defaults'}
        cancelLabel={lang === 'KO' ? '취소' : 'Cancel'}
        destructive={false}
        onCancel={() => setConfirmResetDefaults(false)}
        onConfirm={() => {
          setConfirmResetDefaults(false);
          handleResetDefaults();
        }}
      />
    </div>
  );
};
