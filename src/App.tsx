import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Download, Loader2, Moon, RefreshCw, ShieldAlert, ShieldCheck, ShieldOff, Sun, Upload } from 'lucide-react';
import { useAppStore } from '@/store/useAppStore';
import { systemApi } from '@/services/systemApi';
import { formatExclusionTxt, parseExclusionTxt } from '@/utils/exclusionClassifier';
import { ExclusionsWorkspace } from '@/components/ExclusionsWorkspace';
import { PresetsWorkspace } from '@/components/PresetsWorkspace';
import { PowerShellWorkspace } from '@/components/PowerShellWorkspace';
import { ActivityWorkspace } from '@/components/ActivityWorkspace';
import { DefenderControlWorkspace } from '@/components/DefenderControlWorkspace';
import { UpdateModal } from '@/components/UpdateModal';
import { DefenderControlModal } from '@/components/DefenderControlModal';
import {
  APP_VERSION,
  checkForUpdates,
  DEVELOPER_INFO,
  getSkippedVersion,
  setSkippedVersion,
  UpdateCheckResult
} from '@/services/updaterService';
import { ActiveView, DefenderExclusions } from '@/types';

const ensureArray = (val: unknown): string[] => {
  if (!val) return [];
  if (Array.isArray(val)) return val.filter((i): i is string => typeof i === 'string' && i.trim() !== '');
  if (typeof val === 'string' && val.trim()) return [val.trim()];
  return [];
};

const App: React.FC = () => {
  const {
    lang,
    setLang,
    themeMode,
    toggleThemeMode,
    activeView,
    setActiveView,
    isAdmin,
    setIsAdmin,
    exclusions,
    setExclusions,
    defenderStatus,
    setDefenderStatus,
    loadingExclusions,
    setLoadingExclusions,
    busyAction,
    setBusyAction,
    activeOperation,
    setActiveOperation,
    clearActiveOperation,
    defenderControlModalOpen,
    setDefenderControlModalOpen,
    lastSecurityWindowOpenedAt,
    lastStatusSyncAt,
    markStatusSyncedNow,
    addActivityLog
  } = useAppStore();

  const fileInputRef = useRef<HTMLInputElement>(null);
  const didInitRef = useRef(false);
  const langRef = useRef(lang);
  langRef.current = lang;

  const [statusNotice, setStatusNotice] = useState<string | null>(null);
  const [appVersion, setAppVersion] = useState<string>(APP_VERSION);
  const [updateResult, setUpdateResult] = useState<UpdateCheckResult | null>(null);
  const [checkingUpdate, setCheckingUpdate] = useState(false);
  const [updateModalOpen, setUpdateModalOpen] = useState(false);

  // Sync dark class on <html>
  useEffect(() => {
    document.documentElement.classList.toggle('dark', themeMode === 'dark');
  }, [themeMode]);

  const fetchExclusions = useCallback(
    async (recordLog = false, silent = false) => {
      const currentLang = langRef.current;
      setLoadingExclusions(true);
      if (!silent) {
        setActiveOperation({
          key: 'sync',
          label: {
            KO: 'Windows Defender 상태 및 예외 목록을 동기화하는 중입니다...',
            EN: 'Syncing Windows Defender status and exclusions...'
          },
          tone: 'emerald'
        });
      }
      try {
        const [exclRes, statusRes] = await Promise.all([
          systemApi.executeSystemAction('defender-get-exclusions'),
          systemApi.executeSystemAction('defender-get-status')
        ]);

        if (exclRes.success && exclRes.output) {
          const parsed = systemApi.extractJsonFromOutput<any>(exclRes.output) || {};
          const next: DefenderExclusions = {
            paths: ensureArray(parsed.paths ?? parsed.Paths),
            extensions: ensureArray(parsed.extensions ?? parsed.Extensions),
            processes: ensureArray(parsed.processes ?? parsed.Processes)
          };
          setExclusions(next);

          if (recordLog) {
            const total = next.paths.length + next.extensions.length + next.processes.length;
            addActivityLog({
              action: 'sync',
              summary:
                currentLang === 'KO'
                  ? `디펜더 예외 목록 동기화 완료 (${total}건)`
                  : `Synced Defender exclusions (${total} entries)`,
              status: 'success'
            });
          }
        } else if (!exclRes.success) {
          const errMsg = exclRes.error || exclRes.output?.replace(/^::ERROR::/, '') || 'Unknown error';
          setStatusNotice(
            currentLang === 'KO'
              ? `디펜더 동기화 실패: ${errMsg}`
              : `Defender sync failed: ${errMsg}`
          );
          if (recordLog) {
            addActivityLog({
              action: 'sync',
              summary: currentLang === 'KO' ? '디펜더 동기화 실패' : 'Defender sync failed',
              detail: errMsg,
              status: 'error'
            });
          }
        }

        if (statusRes.success && statusRes.output) {
          const st = systemApi.extractJsonFromOutput<any>(statusRes.output);
          const statusObj = systemApi.normalizeDefenderStatus(st);
          if (statusObj) {
            setDefenderStatus(statusObj);
          }
        }
        markStatusSyncedNow();
      } catch (err: any) {
        if (recordLog) {
          addActivityLog({
            action: 'sync',
            summary: currentLang === 'KO' ? '디펜더 동기화 실패' : 'Defender sync failed',
            detail: err?.message || String(err),
            status: 'error'
          });
        }
      } finally {
        setLoadingExclusions(false);
        if (!silent) {
          clearActiveOperation('sync');
        }
      }
    },
    [setLoadingExclusions, setActiveOperation, clearActiveOperation, setExclusions, setDefenderStatus, markStatusSyncedNow, addActivityLog]
  );

  const runUpdateCheck = useCallback(async (manual: boolean) => {
    setCheckingUpdate(true);
    try {
      const runtimeVer = await systemApi.getRuntimeAppVersion();
      const activeVer = runtimeVer || APP_VERSION;
      if (runtimeVer) {
        setAppVersion(runtimeVer);
      }
      const isPortable = await systemApi.isPortableRuntime();
      const res = await checkForUpdates(activeVer, systemApi.getRuntimeFlavor(), isPortable);
      setUpdateResult(res);

      if (manual) {
        setUpdateModalOpen(true);
      } else if (res.hasUpdate && res.latestVersion !== getSkippedVersion()) {
        setUpdateModalOpen(true);
      }
    } finally {
      setCheckingUpdate(false);
    }
  }, []);

  useEffect(() => {
    if (didInitRef.current) return;
    didInitRef.current = true;
    fetchExclusions(false, false);
    systemApi.checkIsAdmin().then(setIsAdmin).catch(() => setIsAdmin(true));
    runUpdateCheck(false);
  }, [fetchExclusions, setIsAdmin, runUpdateCheck]);

  // Throttled auto-sync on window focus / visibility return (skips when security view or modal manages its own sync)
  useEffect(() => {
    const handleFocusSync = () => {
      if (document.visibilityState === 'hidden') return;
      if (defenderControlModalOpen || activeView === 'security') return;
      if (loadingExclusions || busyAction || activeOperation) return;

      const now = Date.now();
      const returnedFromSecurity =
        lastSecurityWindowOpenedAt > lastStatusSyncAt && now - lastSecurityWindowOpenedAt >= 800;
      const minInterval = returnedFromSecurity ? 1500 : 12000;
      if (now - lastStatusSyncAt < minInterval) return;

      markStatusSyncedNow();
      fetchExclusions(false, true);
    };

    window.addEventListener('focus', handleFocusSync);
    document.addEventListener('visibilitychange', handleFocusSync);
    return () => {
      window.removeEventListener('focus', handleFocusSync);
      document.removeEventListener('visibilitychange', handleFocusSync);
    };
  }, [
    defenderControlModalOpen,
    activeView,
    loadingExclusions,
    busyAction,
    activeOperation,
    lastSecurityWindowOpenedAt,
    lastStatusSyncAt,
    markStatusSyncedNow,
    fetchExclusions
  ]);

  useEffect(() => {
    const timer = window.setInterval(() => {
      if (!updateModalOpen) {
        runUpdateCheck(false);
      }
    }, 30 * 60 * 1000);
    return () => window.clearInterval(timer);
  }, [runUpdateCheck, updateModalOpen]);

  const handleExportTxt = async () => {
    const content = formatExclusionTxt(exclusions);
    const filename = `defender_exclusions_${new Date().toISOString().slice(0, 10)}.txt`;
    const res = await systemApi.saveTextFile(
      filename,
      content,
      [{ name: 'Text Files', extensions: ['txt'] }],
      'text/plain;charset=utf-8'
    );
    if (res.canceled) return;

    if (res.success) {
      addActivityLog({
        action: 'export',
        summary: lang === 'KO' ? `예외 목록 내보내기: ${filename}` : `Exported exclusions: ${filename}`,
        detail: res.path,
        status: 'success'
      });
    } else {
      const errMsg = res.error || (lang === 'KO' ? '예외 목록 내보내기에 실패했습니다.' : 'Failed to export exclusions.');
      setStatusNotice(errMsg);
      addActivityLog({
        action: 'export',
        summary: lang === 'KO' ? '예외 목록 내보내기 실패' : 'Failed to export exclusions',
        detail: errMsg,
        status: 'error'
      });
    }
  };

  const handleFileImport = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = async (e) => {
      const text = String(e.target?.result || '').replace(/^\uFEFF/, '');
      if (!text.trim()) return;

      let parsed: DefenderExclusions = { paths: [], extensions: [], processes: [] };
      if (file.name.toLowerCase().endsWith('.json')) {
        try {
          const json = JSON.parse(text);
          parsed = {
            paths: ensureArray(json?.paths),
            extensions: ensureArray(json?.extensions),
            processes: ensureArray(json?.processes)
          };
        } catch {
          setStatusNotice(lang === 'KO' ? 'JSON 파일 형식을 읽을 수 없습니다.' : 'Invalid JSON file.');
          return;
        }
      } else {
        parsed = parseExclusionTxt(text);
      }

      const existingPaths = new Set(exclusions.paths.map((p) => p.toLowerCase()));
      const existingExts = new Set(exclusions.extensions.map((e) => e.toLowerCase()));
      const existingProcs = new Set(exclusions.processes.map((pr) => pr.toLowerCase()));

      const newOnly: DefenderExclusions = {
        paths: parsed.paths.filter((p) => !existingPaths.has(p.toLowerCase())),
        extensions: parsed.extensions.filter((e) => !existingExts.has(e.toLowerCase())),
        processes: parsed.processes.filter((pr) => !existingProcs.has(pr.toLowerCase()))
      };

      const totalParsed = parsed.paths.length + parsed.extensions.length + parsed.processes.length;
      if (totalParsed === 0) {
        setStatusNotice(
          lang === 'KO'
            ? '파일에서 가져올 예외 항목을 찾지 못했습니다.'
            : 'No exclusion entries found in file.'
        );
        return;
      }

      const count = newOnly.paths.length + newOnly.extensions.length + newOnly.processes.length;
      if (count === 0) {
        setStatusNotice(
          lang === 'KO'
            ? `${file.name}의 모든 항목(${totalParsed}건)이 이미 등록되어 있습니다.`
            : `All ${totalParsed} entries in ${file.name} are already registered.`
        );
        return;
      }

      setBusyAction('import');
      setActiveOperation({
        key: 'import',
        label: {
          KO: `${file.name}에서 예외 ${count}건 일괄 등록 및 동기화 중...`,
          EN: `Importing ${count} exclusion(s) from ${file.name}...`
        },
        tone: 'emerald'
      });
      try {
        const res = await systemApi.executeSystemAction('defender-bulk-add', newOnly);
        if (res.success) {
          const skipped = totalParsed - count;
          setStatusNotice(
            lang === 'KO'
              ? `${file.name}에서 ${count}개 예외 항목을 가져왔습니다.${skipped > 0 ? ` (중복 ${skipped}건 건너뜀)` : ''}`
              : `Imported ${count} entries from ${file.name}.${skipped > 0 ? ` (${skipped} duplicates skipped)` : ''}`
          );
          addActivityLog({
            action: 'import',
            summary:
              lang === 'KO'
                ? `파일 일괄 가져오기 (${file.name}): ${count}건`
                : `Imported from ${file.name}: ${count} entries`,
            status: 'success'
          });
          const snap = systemApi.extractExclusionsSnapshot(res.output);
          if (snap) {
            setExclusions(snap.exclusions);
            if (snap.status) setDefenderStatus(snap.status);
            markStatusSyncedNow();
          } else {
            await fetchExclusions(false, true);
          }
          setActiveView('exclusions');
        } else {
          const errMsg =
            res.error ||
            res.output?.replace(/^::ERROR::/, '') ||
            (lang === 'KO' ? '가져오기 실패' : 'Import failed');
          setStatusNotice(errMsg);
          addActivityLog({
            action: 'import',
            summary:
              lang === 'KO'
                ? `파일 일괄 가져오기 실패 (${file.name})`
                : `Failed to import ${file.name}`,
            detail: errMsg,
            status: 'error'
          });
        }
      } finally {
        setBusyAction(null);
        clearActiveOperation('import');
      }
    };
    reader.onerror = () => {
      const errMsg =
        lang === 'KO'
          ? `파일을 읽을 수 없습니다: ${file.name}`
          : `Failed to read file: ${file.name}`;
      setStatusNotice(errMsg);
      addActivityLog({
        action: 'import',
        summary:
          lang === 'KO' ? `파일 읽기 실패 (${file.name})` : `Failed to read ${file.name}`,
        detail: reader.error?.message || errMsg,
        status: 'error'
      });
    };
    reader.readAsText(file);
    event.target.value = '';
  };

  const totalCount =
    exclusions.paths.length + exclusions.extensions.length + exclusions.processes.length;

  const navItems: { id: ActiveView; label: { KO: string; EN: string } }[] = [
    { id: 'exclusions', label: { KO: '예외 관리', EN: 'Exclusions' } },
    { id: 'security', label: { KO: '보안 제어', EN: 'Security' } },
    { id: 'presets', label: { KO: '추천 프리셋', EN: 'Presets' } },
    { id: 'powershell', label: { KO: '스크립트 / 백업', EN: 'PowerShell' } },
    { id: 'activity', label: { KO: '작업 기록', EN: 'Activity' } }
  ];

  const isWorking = Boolean(activeOperation || loadingExclusions || busyAction);
  const barToneClass =
    activeOperation?.tone === 'rose'
      ? 'bg-rose-500 dark:bg-rose-400'
      : activeOperation?.tone === 'amber'
        ? 'bg-amber-500 dark:bg-amber-400'
        : activeOperation?.tone === 'sky'
          ? 'bg-sky-500 dark:bg-sky-400'
          : 'bg-emerald-500 dark:bg-emerald-400';

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 transition-colors duration-200">
      {/* Top Bar Contract: 3 zones separated by gap-8 */}
      <header className="relative border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
        {isWorking && (
          <div
            className="absolute inset-x-0 bottom-0 h-[2.5px] bg-slate-200/70 dark:bg-slate-800/80 overflow-hidden pointer-events-none"
            aria-hidden="true"
          >
            <div className={`h-full w-2/5 rounded-full animate-indeterminate-bar ${barToneClass}`} />
          </div>
        )}
        <div className="max-w-7xl mx-auto px-6 h-16 flex items-center justify-between gap-8">
          {/* Zone 1: Brand wordmark (single text element) */}
          <a
            href="#exclusions"
            onClick={(e) => {
              e.preventDefault();
              setActiveView('exclusions');
            }}
            className="text-base font-bold tracking-tight text-slate-900 dark:text-slate-100 whitespace-nowrap shrink-0"
          >
            AhBi Defender Guard
          </a>

          {/* Zone 2: Concise single-line nav links */}
          <nav className="hidden md:flex items-center gap-6" aria-label="Primary">
            {navItems.map((item) => {
              const isActive = activeView === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveView(item.id)}
                  className={`py-5 text-sm font-medium border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    isActive
                      ? 'border-emerald-600 dark:border-emerald-400 text-slate-900 dark:text-slate-100'
                      : 'border-transparent text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                  }`}
                >
                  {item.label[lang]}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: 1 primary action */}
          <div className="shrink-0">
            <button
              type="button"
              onClick={() => fetchExclusions(true, false)}
              disabled={isWorking}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:opacity-60 text-white text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loadingExclusions ? 'animate-spin' : ''}`} />
              <span>
                {loadingExclusions
                  ? lang === 'KO'
                    ? '동기화 중...'
                    : 'Syncing...'
                  : lang === 'KO'
                    ? '디펜더 동기화'
                    : 'Sync Defender'}
              </span>
            </button>
          </div>
        </div>

        {/* Mobile navigation row */}
        <nav
          className="flex md:hidden items-center gap-4 px-6 pb-3 overflow-x-auto border-t border-slate-100 dark:border-slate-800/70 pt-2"
          aria-label="Mobile Navigation"
        >
          {navItems.map((item) => {
            const isActive = activeView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveView(item.id)}
                className={`text-xs font-medium pb-1 border-b-2 whitespace-nowrap shrink-0 cursor-pointer ${
                  isActive
                    ? 'border-emerald-600 dark:border-emerald-400 text-slate-900 dark:text-slate-100'
                    : 'border-transparent text-slate-500 dark:text-slate-400'
                }`}
              >
                {item.label[lang]}
              </button>
            );
          })}
        </nav>
      </header>

      {/* Main Content */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-6 py-6 space-y-6">
        {/* Non-blocking Administrator Elevation Notice for Desktop */}
        {systemApi.isDesktopRuntime() && isAdmin === false && (
          <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 rounded-xl border border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/40 text-xs text-amber-900 dark:text-amber-200">
            <div className="flex items-center gap-2">
              <ShieldAlert className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
              <span>
                {lang === 'KO'
                  ? 'Windows Defender 예외를 추가하거나 삭제하려면 관리자 권한이 필요합니다.'
                  : 'Administrator privileges are required to modify Windows Defender exclusions.'}
              </span>
            </div>
            <button
              type="button"
              onClick={() => systemApi.restartAsAdmin()}
              className="px-3 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-500 text-white font-semibold whitespace-nowrap shrink-0 cursor-pointer"
            >
              {lang === 'KO' ? '관리자 권한으로 다시 실행' : 'Restart as Admin'}
            </button>
          </div>
        )}

        {/* Workspace Toolbar */}
        <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-slate-200 dark:border-slate-800">
          {/* Clean unboxed metadata */}
          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-slate-500 dark:text-slate-400">
            <span className="font-medium text-slate-700 dark:text-slate-200">
              {defenderStatus
                ? defenderStatus.realTimeProtectionEnabled
                  ? lang === 'KO'
                    ? '실시간 보호 활성'
                    : 'Real-Time Protection On'
                  : lang === 'KO'
                    ? '실시간 보호 꺼짐'
                    : 'Real-Time Protection Off'
                : lang === 'KO'
                  ? 'Windows Defender 연동'
                  : 'Windows Defender'}
            </span>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums">
              {lang === 'KO'
                ? `총 ${totalCount}건 (경로 ${exclusions.paths.length} / 확장자 ${exclusions.extensions.length} / 프로세스 ${exclusions.processes.length})`
                : `${totalCount} total (${exclusions.paths.length} paths · ${exclusions.extensions.length} ext · ${exclusions.processes.length} proc)`}
            </span>
            {defenderStatus?.lastSynced && (
              <>
                <span aria-hidden="true">·</span>
                <span className="font-mono tabular-nums">
                  {lang === 'KO' ? '동기화' : 'Synced'} {defenderStatus.lastSynced}
                </span>
              </>
            )}
          </div>

          {/* Utility Actions & Workspace Preferences */}
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setDefenderControlModalOpen(true)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-medium text-slate-700 dark:text-slate-200 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {defenderStatus && !defenderStatus.realTimeProtectionEnabled ? (
                <ShieldOff className="w-3.5 h-3.5 text-rose-600 dark:text-rose-400" />
              ) : (
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
              )}
              <span>{lang === 'KO' ? '디펜더 중지/시작' : 'Defender Control'}</span>
            </button>

            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              disabled={isWorking}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-50 text-xs font-medium text-slate-700 dark:text-slate-200 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {busyAction === 'import' ? (
                <Loader2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 animate-spin" />
              ) : (
                <Upload className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
              )}
              <span>{lang === 'KO' ? '가져오기' : 'Import'}</span>
            </button>

            <button
              type="button"
              onClick={handleExportTxt}
              disabled={totalCount === 0}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-40 text-xs font-medium text-slate-700 dark:text-slate-200 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400" />
              <span>{lang === 'KO' ? '내보내기' : 'Export'}</span>
            </button>

            <div className="flex items-center p-0.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900">
              <button
                type="button"
                onClick={() => setLang('KO')}
                className={`px-2 py-1 rounded-md text-[11px] font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  lang === 'KO'
                    ? 'bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900'
                    : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                }`}
              >
                KO
              </button>
              <button
                type="button"
                onClick={() => setLang('EN')}
                className={`px-2 py-1 rounded-md text-[11px] font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  lang === 'EN'
                    ? 'bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900'
                    : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                }`}
              >
                EN
              </button>
            </div>

            <button
              type="button"
              onClick={toggleThemeMode}
              aria-label={themeMode === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
              className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 transition-colors cursor-pointer"
            >
              {themeMode === 'dark' ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
            </button>
          </div>
        </div>

        {activeOperation && (
          <div
            role="status"
            aria-live="polite"
            className={`relative overflow-hidden flex items-center justify-between gap-3 px-4 py-2.5 rounded-xl border bg-white dark:bg-slate-900 text-xs text-slate-700 dark:text-slate-200 shadow-xs ${
              activeOperation.tone === 'rose'
                ? 'border-rose-200/90 dark:border-rose-900/70'
                : activeOperation.tone === 'amber'
                  ? 'border-amber-200/90 dark:border-amber-900/70'
                  : activeOperation.tone === 'sky'
                    ? 'border-sky-200/90 dark:border-sky-900/70'
                    : 'border-emerald-200/80 dark:border-emerald-900/70'
            }`}
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <Loader2
                className={`w-3.5 h-3.5 animate-spin shrink-0 ${
                  activeOperation.tone === 'rose'
                    ? 'text-rose-600 dark:text-rose-400'
                    : activeOperation.tone === 'amber'
                      ? 'text-amber-600 dark:text-amber-400'
                      : activeOperation.tone === 'sky'
                        ? 'text-sky-600 dark:text-sky-400'
                        : 'text-emerald-600 dark:text-emerald-400'
                }`}
              />
              <span className="font-medium truncate">{activeOperation.label[lang]}</span>
            </div>
            <span className="text-[11px] font-mono text-slate-400 dark:text-slate-500 whitespace-nowrap shrink-0">
              {lang === 'KO' ? '작업 진행 중' : 'Working'}
            </span>
            <div
              className="absolute inset-x-0 bottom-0 h-[2px] bg-slate-100 dark:bg-slate-800 overflow-hidden pointer-events-none"
              aria-hidden="true"
            >
              <div className={`h-full w-2/5 rounded-full animate-indeterminate-bar ${barToneClass}`} />
            </div>
          </div>
        )}

        {statusNotice && (
          <div className="flex items-center justify-between gap-4 px-4 py-2.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-xs text-slate-700 dark:text-slate-200">
            <span>{statusNotice}</span>
            <button
              type="button"
              onClick={() => setStatusNotice(null)}
              className="text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
            >
              {lang === 'KO' ? '닫기' : 'Dismiss'}
            </button>
          </div>
        )}

        {/* Active View */}
        {activeView === 'exclusions' && <ExclusionsWorkspace onRefresh={() => fetchExclusions(false, true)} />}
        {activeView === 'security' && <DefenderControlWorkspace />}
        {activeView === 'presets' && <PresetsWorkspace onRefresh={() => fetchExclusions(false, true)} />}
        {activeView === 'powershell' && (
          <PowerShellWorkspace onImportClick={() => fileInputRef.current?.click()} />
        )}
        {activeView === 'activity' && <ActivityWorkspace />}
      </main>

      {/* Quiet Footer: Copyright, Official Channels, Version & Update Check */}
      <footer className="border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/60">
        <div className="max-w-7xl mx-auto px-6 py-4 flex flex-wrap items-center justify-between gap-4 text-xs text-slate-500 dark:text-slate-400">
          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
            <span className="font-mono tabular-nums font-medium text-slate-700 dark:text-slate-300">
              v{appVersion}
            </span>
            <span aria-hidden="true">·</span>
            <span>{DEVELOPER_INFO.copyright}</span>
            <span aria-hidden="true">·</span>
            <button
              type="button"
              onClick={() => systemApi.openExternalUrl(DEVELOPER_INFO.orgUrl)}
              className="hover:text-slate-900 dark:hover:text-slate-200 transition-colors cursor-pointer"
            >
              {DEVELOPER_INFO.orgName}
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <button
              type="button"
              onClick={() => systemApi.openExternalUrl(DEVELOPER_INFO.repoUrl)}
              className="hover:text-slate-900 dark:hover:text-slate-200 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              GitHub ({DEVELOPER_INFO.githubUser})
            </button>
            <span aria-hidden="true">·</span>
            <button
              type="button"
              onClick={() => systemApi.openExternalUrl(DEVELOPER_INFO.blogUrl)}
              className="hover:text-slate-900 dark:hover:text-slate-200 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {lang === 'KO' ? '공식 블로그' : 'Blog'}
            </button>
            <span aria-hidden="true">·</span>
            <button
              type="button"
              onClick={() => runUpdateCheck(true)}
              disabled={checkingUpdate}
              className="font-medium text-emerald-600 dark:text-emerald-400 hover:underline disabled:opacity-50 whitespace-nowrap shrink-0 cursor-pointer"
            >
              {checkingUpdate
                ? lang === 'KO'
                  ? '확인 중...'
                  : 'Checking...'
                : lang === 'KO'
                  ? '업데이트 확인'
                  : 'Check Updates'}
            </button>
          </div>
        </div>
      </footer>

      <DefenderControlModal
        open={defenderControlModalOpen}
        onClose={() => setDefenderControlModalOpen(false)}
      />

      <UpdateModal
        open={updateModalOpen}
        lang={lang}
        checking={checkingUpdate}
        result={updateResult}
        onClose={() => setUpdateModalOpen(false)}
        onRecheck={() => runUpdateCheck(true)}
        onSkipVersion={(ver) => {
          setSkippedVersion(ver);
          setUpdateModalOpen(false);
        }}
      />

      <input
        ref={fileInputRef}
        type="file"
        accept=".txt,.json"
        onChange={handleFileImport}
        className="hidden"
      />
    </div>
  );
};

export default App;
