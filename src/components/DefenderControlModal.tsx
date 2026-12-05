import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ExternalLink,
  Loader2,
  Play,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  ShieldOff,
  Square,
  X
} from 'lucide-react';
import { useAppStore } from '@/store/useAppStore';
import { systemApi } from '@/services/systemApi';

interface DefenderControlModalProps {
  open: boolean;
  onClose: () => void;
}

export const DefenderControlModal: React.FC<DefenderControlModalProps> = ({ open, onClose }) => {
  const {
    lang,
    isAdmin,
    defenderStatus,
    setDefenderStatus,
    setActiveOperation,
    clearActiveOperation,
    lastSecurityWindowOpenedAt,
    markSecurityWindowOpened,
    markStatusSyncedNow,
    addActivityLog
  } = useAppStore();

  const lastModalSyncAtRef = useRef<number>(0);

  const [refreshing, setRefreshing] = useState(false);
  const [submitting, setSubmitting] = useState<'start' | 'stop' | null>(null);
  const [includeExtra, setIncludeExtra] = useState(true);
  const [feedback, setFeedback] = useState<{
    type: 'success' | 'error' | 'warning';
    message: string;
    showSecurityLink?: boolean;
  } | null>(null);

  const isDesktop = systemApi.isDesktopRuntime();
  const isBusy = refreshing || submitting !== null;

  const refreshStatus = useCallback(async () => {
    setRefreshing(true);
    try {
      const next = await systemApi.refreshDefenderStatus();
      if (next) {
        setDefenderStatus(next);
        markStatusSyncedNow();
      }
      lastModalSyncAtRef.current = Date.now();
    } finally {
      setRefreshing(false);
    }
  }, [setDefenderStatus, markStatusSyncedNow]);

  useEffect(() => {
    if (!open) return;
    setFeedback(null);
    refreshStatus();
  }, [open, refreshStatus]);

  useEffect(() => {
    if (!open) return;
    const handleFocusRefresh = () => {
      if (document.visibilityState === 'hidden' || isBusy) return;
      const now = Date.now();
      const returnedFromSecurity =
        lastSecurityWindowOpenedAt > lastModalSyncAtRef.current && now - lastSecurityWindowOpenedAt >= 800;
      const cooldown = returnedFromSecurity ? 1000 : 5000;
      if (now - lastModalSyncAtRef.current < cooldown) return;
      refreshStatus();
    };
    window.addEventListener('focus', handleFocusRefresh);
    document.addEventListener('visibilitychange', handleFocusRefresh);
    return () => {
      window.removeEventListener('focus', handleFocusRefresh);
      document.removeEventListener('visibilitychange', handleFocusRefresh);
    };
  }, [open, isBusy, lastSecurityWindowOpenedAt, refreshStatus]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && submitting === null) {
        onClose();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, submitting, onClose]);

  if (!open) return null;

  const realTimeOn = defenderStatus ? defenderStatus.realTimeProtectionEnabled : true;
  const behaviorOn = defenderStatus?.behaviorMonitorEnabled;
  const ioavOn = defenderStatus?.ioavProtectionEnabled;
  const tamperOn = Boolean(defenderStatus?.tamperProtected);

  const isFullyStopped =
    defenderStatus !== null &&
    !defenderStatus.realTimeProtectionEnabled &&
    (!includeExtra || (!defenderStatus.behaviorMonitorEnabled && !defenderStatus.ioavProtectionEnabled));

  const isFullyStarted =
    defenderStatus !== null &&
    defenderStatus.realTimeProtectionEnabled &&
    (!includeExtra || (defenderStatus.behaviorMonitorEnabled !== false && defenderStatus.ioavProtectionEnabled !== false));

  const handleControl = async (enable: boolean) => {
    setSubmitting(enable ? 'start' : 'stop');
    setFeedback(null);
    setActiveOperation({
      key: enable ? 'defender-start' : 'defender-stop',
      label: {
        KO: enable
          ? 'Windows Defender 실시간 보호를 시작하고 엔진 반영을 검증하는 중입니다...'
          : 'Windows Defender 실시간 보호를 중지하고 엔진 반영을 검증하는 중입니다...',
        EN: enable
          ? 'Starting Windows Defender protection and verifying engine state...'
          : 'Stopping Windows Defender protection and verifying engine state...'
      },
      tone: enable ? 'emerald' : 'rose'
    });
    try {
      const res = await systemApi.setDefenderProtection(enable, includeExtra);
      if (res.status) {
        setDefenderStatus(res.status);
        markStatusSyncedNow();
      }
      lastModalSyncAtRef.current = Date.now();

      if (res.success) {
        const msg = enable
          ? lang === 'KO'
            ? 'Windows Defender 실시간 보호를 다시 시작했습니다.'
            : 'Windows Defender real-time protection has been enabled.'
          : lang === 'KO'
            ? 'Windows Defender 실시간 보호를 중지했습니다.'
            : 'Windows Defender real-time protection has been paused.';

        setFeedback({ type: 'success', message: msg });
        addActivityLog({
          action: enable ? 'defender_start' : 'defender_stop',
          summary: enable
            ? lang === 'KO'
              ? 'Windows Defender 보호 시작'
              : 'Started Defender protection'
            : lang === 'KO'
              ? 'Windows Defender 보호 중지'
              : 'Stopped Defender protection',
          detail: includeExtra
            ? lang === 'KO'
              ? '실시간 보호 · 동작 모니터링 · IOAV 검사 제어'
              : 'Real-Time · Behavior Monitor · IOAV'
            : lang === 'KO'
              ? '실시간 보호 제어'
              : 'Real-Time Protection',
          status: 'success'
        });
      } else if (res.pendingTransition) {
        const msg = !enable
          ? lang === 'KO'
            ? '중지 설정(DisableRealtimeMonitoring)은 적용되었으나 Windows 실시간 보호 상태 반영이 지연되고 있습니다. 잠시 후 새로고침을 누르거나 Windows 보안에서 확인하세요.'
            : 'Disable preference was applied, but Windows status propagation is delayed. Click Refresh shortly or verify in Windows Security.'
          : lang === 'KO'
            ? '시작 설정은 적용되었으나 Windows 실시간 보호 상태 반영이 지연되고 있습니다. 잠시 후 새로고침을 눌러 주세요.'
            : 'Enable preference was applied, but Windows status propagation is delayed. Click Refresh shortly.';

        setFeedback({ type: 'warning', message: msg, showSecurityLink: true });
        addActivityLog({
          action: enable ? 'defender_start' : 'defender_stop',
          summary: !enable
            ? lang === 'KO'
              ? 'Windows Defender 보호 중지 요청 (반영 대기)'
              : 'Stop Defender requested (status pending)'
            : lang === 'KO'
              ? 'Windows Defender 보호 시작 요청 (반영 대기)'
              : 'Start Defender requested (status pending)',
          detail: msg,
          status: 'success'
        });
      } else {
        const msg = res.blockedByTamper
          ? lang === 'KO'
            ? '변조 방지(Tamper Protection)가 켜져 있어 실시간 보호 상태를 변경하지 못했습니다. Windows 보안 설정에서 변조 방지를 먼저 끄세요.'
            : 'Tamper Protection blocked changing protection state. Turn off Tamper Protection in Windows Security first.'
          : res.blockedByPolicy
            ? lang === 'KO'
              ? 'Windows 정책 또는 보안 보호(그룹 정책/관리자 정책/Windows 보안 잠금)로 인해 실시간 감시가 자동으로 유지되고 있습니다. Windows 보안 설정에서 직접 전환해 주세요.'
              : 'Windows policy or Security settings prevented pausing real-time protection. Toggle it directly inside Windows Security settings.'
            : res.error ||
              (enable
                ? lang === 'KO'
                  ? 'Windows Defender 시작에 실패했습니다. 관리자 권한을 확인하세요.'
                  : 'Failed to enable Windows Defender. Verify administrator privileges.'
                : lang === 'KO'
                  ? 'Windows Defender 중지에 실패했습니다. Windows 보안 설정 상태를 확인하세요.'
                  : 'Failed to pause Windows Defender. Check Windows Security settings.');

        setFeedback({ type: 'error', message: msg, showSecurityLink: true });
        addActivityLog({
          action: enable ? 'defender_start' : 'defender_stop',
          summary: enable
            ? lang === 'KO'
              ? 'Windows Defender 보호 시작 실패'
              : 'Failed to start Defender protection'
            : lang === 'KO'
              ? 'Windows Defender 보호 중지 실패'
              : 'Failed to stop Defender protection',
          detail: msg,
          status: 'error'
        });
      }
    } finally {
      setSubmitting(null);
      clearActiveOperation(enable ? 'defender-start' : 'defender-stop');
    }
  };

  const handleOpenSecurity = async () => {
    markSecurityWindowOpened();
    const res = await systemApi.openWindowsSecuritySettings();
    if (!res.success && res.error) {
      setFeedback({ type: 'error', message: res.error });
    }
  };

  const renderStateText = (val: boolean | undefined, pendingCheck = false) => {
    if (pendingCheck) {
      return (
        <span className="inline-flex items-center gap-1.5 font-medium text-sky-600 dark:text-sky-400">
          <Loader2 className="w-3.5 h-3.5 shrink-0 animate-spin" />
          <span>{lang === 'KO' ? '확인 중...' : 'Verifying...'}</span>
        </span>
      );
    }
    if (val === undefined) return <span className="font-mono text-slate-400">-</span>;
    return val ? (
      <span className="inline-flex items-center gap-1.5 font-medium text-emerald-700 dark:text-emerald-400">
        <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
        <span>{lang === 'KO' ? '활성' : 'On'}</span>
      </span>
    ) : (
      <span className="inline-flex items-center gap-1.5 font-medium text-rose-600 dark:text-rose-400">
        <ShieldOff className="w-3.5 h-3.5 shrink-0" />
        <span>{lang === 'KO' ? '중지됨' : 'Off'}</span>
      </span>
    );
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="defender-control-title"
    >
      <div className="relative w-full max-w-lg rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-2xl overflow-hidden">
        {isBusy && (
          <div
            className="absolute inset-x-0 top-0 h-[3px] bg-slate-200/70 dark:bg-slate-800 overflow-hidden pointer-events-none z-10"
            aria-hidden="true"
          >
            <div
              className={`h-full w-2/5 rounded-full animate-indeterminate-bar ${
                submitting === 'stop'
                  ? 'bg-rose-500'
                  : submitting === 'start'
                    ? 'bg-emerald-500'
                    : 'bg-sky-500'
              }`}
            />
          </div>
        )}
        {/* Header */}
        <div className="flex items-center justify-between gap-3 px-5 py-4 border-b border-slate-200 dark:border-slate-800">
          <div className="flex items-center gap-2.5 min-w-0">
            {realTimeOn ? (
              <ShieldCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
            ) : (
              <ShieldOff className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0" />
            )}
            <div className="min-w-0">
              <h2
                id="defender-control-title"
                className="text-sm font-semibold text-slate-900 dark:text-slate-100"
              >
                {lang === 'KO' ? 'Windows Defender 중지 및 시작' : 'Start & Stop Windows Defender'}
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 truncate">
                {!isDesktop
                  ? lang === 'KO'
                    ? '웹 미리보기 모드입니다. Windows 앱에서 실시간 제어가 동작합니다.'
                    : 'Browser preview mode. Desktop app controls live protection.'
                  : lang === 'KO'
                    ? '실시간 보호 및 검사 모듈을 일시 중지하거나 시작합니다.'
                    : 'Pause or resume Windows Defender protection modules.'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={refreshStatus}
              disabled={isBusy}
              title={lang === 'KO' ? '상태 새로고침' : 'Refresh status'}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-medium text-slate-700 dark:text-slate-200 disabled:opacity-50 transition-colors cursor-pointer whitespace-nowrap"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} />
              <span className="hidden sm:inline">{lang === 'KO' ? '새로고침' : 'Refresh'}</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              disabled={submitting !== null}
              className="p-1.5 rounded-lg text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-40 transition-colors cursor-pointer"
              aria-label={lang === 'KO' ? '닫기' : 'Close'}
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="px-5 py-4 space-y-4">
          {isDesktop && isAdmin === false && (
            <div className="flex items-center justify-between gap-3 p-3 rounded-lg border border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/40 text-xs text-amber-900 dark:text-amber-200">
              <div className="flex items-center gap-2 min-w-0">
                <ShieldAlert className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
                <span>
                  {lang === 'KO'
                    ? '보호 설정을 변경하려면 관리자 권한이 필요합니다.'
                    : 'Administrator privileges are required to modify protection state.'}
                </span>
              </div>
              <button
                type="button"
                onClick={() => systemApi.restartAsAdmin()}
                className="px-2.5 py-1.5 rounded-md bg-amber-600 hover:bg-amber-500 text-white font-semibold whitespace-nowrap shrink-0 cursor-pointer"
              >
                {lang === 'KO' ? '관리자 실행' : 'Run Admin'}
              </button>
            </div>
          )}

          {/* Live Status Table */}
          <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/50 divide-y divide-slate-200 dark:divide-slate-800 text-xs">
            <div className="flex items-center justify-between px-4 py-2.5">
              <span className="font-medium text-slate-700 dark:text-slate-200">
                {lang === 'KO' ? '실시간 보호 (Real-Time Protection)' : 'Real-Time Protection'}
              </span>
              {renderStateText(defenderStatus?.realTimeProtectionEnabled, submitting !== null)}
            </div>
            <div className="flex items-center justify-between px-4 py-2.5">
              <span className="text-slate-600 dark:text-slate-300">
                {lang === 'KO' ? '동작 모니터링 (Behavior Monitor)' : 'Behavior Monitoring'}
              </span>
              {renderStateText(behaviorOn, submitting !== null && includeExtra)}
            </div>
            <div className="flex items-center justify-between px-4 py-2.5">
              <span className="text-slate-600 dark:text-slate-300">
                {lang === 'KO' ? '다운로드·파일 검사 (IOAV)' : 'Downloads & Attachments (IOAV)'}
              </span>
              {renderStateText(ioavOn, submitting !== null && includeExtra)}
            </div>
            <div className="flex items-center justify-between px-4 py-2.5">
              <span className="text-slate-600 dark:text-slate-300">
                {lang === 'KO' ? '변조 방지 (Tamper Protection)' : 'Tamper Protection'}
              </span>
              {defenderStatus ? (
                tamperOn ? (
                  <span className="inline-flex items-center gap-1.5 font-medium text-amber-700 dark:text-amber-400">
                    <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                    <span>{lang === 'KO' ? '켜짐 (차단 가능)' : 'On (May Block)'}</span>
                  </span>
                ) : (
                  <span className="font-medium text-slate-600 dark:text-slate-300">
                    {lang === 'KO' ? '꺼짐 (제어 가능)' : 'Off (Controllable)'}
                  </span>
                )
              ) : (
                <span className="font-mono text-slate-400">-</span>
              )}
            </div>
            {(defenderStatus?.serviceStatus || defenderStatus?.engineVersion) && (
              <div className="flex items-center justify-between px-4 py-2.5 text-slate-500 dark:text-slate-400">
                <span>{lang === 'KO' ? '서비스 · 엔진 버전' : 'Service · Engine Version'}</span>
                <span className="font-mono tabular-nums">
                  {defenderStatus.serviceStatus ? `WinDefend: ${defenderStatus.serviceStatus}` : ''}
                  {defenderStatus.serviceStatus && defenderStatus.engineVersion ? ' · ' : ''}
                  {defenderStatus.engineVersion ? `v${defenderStatus.engineVersion}` : ''}
                </span>
              </div>
            )}
          </div>

          {/* Tamper Protection Guidance */}
          {tamperOn && (
            <div className="p-3.5 rounded-lg border border-amber-200 dark:border-amber-900 bg-amber-50 dark:bg-amber-950/35 text-xs text-amber-900 dark:text-amber-200 space-y-2.5">
              <p className="leading-relaxed">
                {lang === 'KO'
                  ? 'Windows 보안의 "변조 방지"가 활성화되어 있으면 외부 앱이 실시간 보호를 중지할 수 없습니다. 중지가 차단될 경우 Windows 보안 → 바이러스 및 위협 방지 설정에서 "변조 방지"를 먼저 꺼주세요.'
                  : 'Windows Tamper Protection prevents external tools from pausing Real-Time Protection. Disable Tamper Protection in Windows Security → Virus & threat protection settings if stopping is blocked.'}
              </p>
              {isDesktop && (
                <button
                  type="button"
                  onClick={handleOpenSecurity}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-amber-600 hover:bg-amber-500 text-white font-semibold transition-colors whitespace-nowrap cursor-pointer"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  <span>{lang === 'KO' ? 'Windows 보안 설정 열기' : 'Open Windows Security'}</span>
                </button>
              )}
            </div>
          )}

          {/* Control Options */}
          <label className="flex items-center gap-2.5 text-xs text-slate-700 dark:text-slate-300 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={includeExtra}
              onChange={(e) => setIncludeExtra(e.target.checked)}
              disabled={isBusy}
              className="w-3.5 h-3.5 rounded border-slate-300 dark:border-slate-700 accent-emerald-600 cursor-pointer"
            />
            <span>
              {lang === 'KO'
                ? '동작 모니터링 및 다운로드·파일 검사(IOAV)도 함께 중지/시작'
                : 'Also toggle Behavior Monitoring and IOAV download protection'}
            </span>
          </label>

          {/* Action Result Notice */}
          {feedback && (
            <div
              role="alert"
              className={`p-3 rounded-lg border text-xs leading-relaxed space-y-2 ${
                feedback.type === 'success'
                  ? 'border-emerald-200 dark:border-emerald-900 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-300'
                  : feedback.type === 'warning'
                    ? 'border-amber-200 dark:border-amber-900 bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300'
                    : 'border-rose-200 dark:border-rose-900 bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300'
              }`}
            >
              <div className="flex items-start gap-2">
                {feedback.type === 'success' ? (
                  <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                ) : (
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                )}
                <span>{feedback.message}</span>
              </div>
              {feedback.showSecurityLink && isDesktop && !tamperOn && (
                <div>
                  <button
                    type="button"
                    onClick={handleOpenSecurity}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border border-current/25 hover:bg-black/5 dark:hover:bg-white/10 font-medium transition-colors whitespace-nowrap cursor-pointer"
                  >
                    <ExternalLink className="w-3 h-3" />
                    <span>{lang === 'KO' ? 'Windows 보안 설정 열기' : 'Open Windows Security'}</span>
                  </button>
                </div>
              )}
            </div>
          )}

          {/* Active Operation Motion Notice */}
          {isBusy && (
            <div
              role="status"
              aria-live="polite"
              className="flex items-center gap-2.5 px-3.5 py-2.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/70 text-xs text-slate-700 dark:text-slate-200"
            >
              <Loader2
                className={`w-3.5 h-3.5 shrink-0 animate-spin ${
                  submitting === 'stop'
                    ? 'text-rose-500'
                    : submitting === 'start'
                      ? 'text-emerald-500'
                      : 'text-sky-500'
                }`}
              />
              <span>
                {submitting === 'stop'
                  ? lang === 'KO'
                    ? '실시간 보호 중지 적용 및 MsMpEng 엔진 상태를 확인하고 있습니다 (최대 6초)...'
                    : 'Pausing Real-Time Protection and verifying MsMpEng engine status (up to 6s)...'
                  : submitting === 'start'
                    ? lang === 'KO'
                      ? '실시간 보호 시작 적용 및 엔진 활성화를 확인하고 있습니다 (최대 6초)...'
                      : 'Resuming Real-Time Protection and verifying engine activation (up to 6s)...'
                    : lang === 'KO'
                      ? 'Windows Defender 실시간 상태를 조회하고 있습니다...'
                      : 'Refreshing Windows Defender protection status...'}
              </span>
            </div>
          )}

          {/* Stop & Start Primary Buttons */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
            <button
              type="button"
              onClick={() => handleControl(false)}
              disabled={isBusy || isFullyStopped}
              className="inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-lg bg-rose-600 hover:bg-rose-500 disabled:opacity-45 text-white text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:cursor-not-allowed"
            >
              {submitting === 'stop' ? (
                <Loader2 className="w-3.5 h-3.5 shrink-0 animate-spin" />
              ) : (
                <Square className="w-3.5 h-3.5 shrink-0" />
              )}
              <span>
                {submitting === 'stop'
                  ? lang === 'KO'
                    ? '중지 적용 확인 중...'
                    : 'Stopping & verifying...'
                  : lang === 'KO'
                    ? '디펜더 중지'
                    : 'Stop Defender'}
              </span>
            </button>

            <button
              type="button"
              onClick={() => handleControl(true)}
              disabled={isBusy || isFullyStarted}
              className="inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:opacity-45 text-white text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:cursor-not-allowed"
            >
              {submitting === 'start' ? (
                <Loader2 className="w-3.5 h-3.5 shrink-0 animate-spin" />
              ) : (
                <Play className="w-3.5 h-3.5 shrink-0" />
              )}
              <span>
                {submitting === 'start'
                  ? lang === 'KO'
                    ? '시작 적용 확인 중...'
                    : 'Starting & verifying...'
                  : lang === 'KO'
                    ? '디펜더 시작'
                    : 'Start Defender'}
              </span>
            </button>
          </div>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between gap-4 px-5 py-3.5 bg-slate-50 dark:bg-slate-950/60 border-t border-slate-200 dark:border-slate-800">
          <div className="text-[11px] text-slate-500 dark:text-slate-400 min-w-0 leading-snug">
            {defenderStatus?.lastSynced && (
              <span className="font-mono tabular-nums mr-1.5">
                {lang === 'KO' ? '확인' : 'Checked'} {defenderStatus.lastSynced} ·
              </span>
            )}
            <span>
              {lang === 'KO'
                ? '작업 후 보안을 위해 다시 시작하세요.'
                : 'Re-enable protection when finished.'}
            </span>
          </div>

          <button
            type="button"
            onClick={onClose}
            disabled={submitting !== null}
            className="px-4 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {lang === 'KO' ? '닫기' : 'Close'}
          </button>
        </div>
      </div>
    </div>
  );
};
