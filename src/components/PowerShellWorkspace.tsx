import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Check, Copy, Download, Upload } from 'lucide-react';
import { useAppStore } from '@/store/useAppStore';
import { sanitizeForPowerShell } from '@/utils/security';
import { formatExclusionTxt } from '@/utils/exclusionClassifier';
import { systemApi } from '@/services/systemApi';

interface PowerShellWorkspaceProps {
  onImportClick: () => void;
}

export const PowerShellWorkspace: React.FC<PowerShellWorkspaceProps> = ({ onImportClick }) => {
  const { lang, exclusions, busyAction, activeOperation, loadingExclusions, addActivityLog } = useAppStore();
  const [copied, setCopied] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const copiedTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (copiedTimerRef.current !== null) {
        window.clearTimeout(copiedTimerRef.current);
      }
    };
  }, []);

  const scriptText = useMemo(() => {
    const lines: string[] = [
      '# Windows Defender Exclusions Restore Script',
      `# Generated: ${new Date().toISOString()}`,
      '# Run in elevated PowerShell (Administrator)',
      ''
    ];

    if (exclusions.paths.length > 0) {
      const items = exclusions.paths.map((p) => `  "${sanitizeForPowerShell(p)}"`).join(',\r\n');
      lines.push('$paths = @(\r\n' + items + '\r\n)');
      lines.push('Add-MpPreference -ExclusionPath $paths');
      lines.push('');
    }

    if (exclusions.extensions.length > 0) {
      const items = exclusions.extensions.map((e) => `  "${sanitizeForPowerShell(e)}"`).join(',\r\n');
      lines.push('$extensions = @(\r\n' + items + '\r\n)');
      lines.push('Add-MpPreference -ExclusionExtension $extensions');
      lines.push('');
    }

    if (exclusions.processes.length > 0) {
      const items = exclusions.processes.map((pr) => `  "${sanitizeForPowerShell(pr)}"`).join(',\r\n');
      lines.push('$processes = @(\r\n' + items + '\r\n)');
      lines.push('Add-MpPreference -ExclusionProcess $processes');
      lines.push('');
    }

    if (
      exclusions.paths.length === 0 &&
      exclusions.extensions.length === 0 &&
      exclusions.processes.length === 0
    ) {
      lines.push('# No exclusions currently registered.');
      lines.push('Get-MpPreference | Select-Object ExclusionPath, ExclusionExtension, ExclusionProcess');
    }

    return lines.join('\r\n');
  }, [exclusions]);

  const handleCopyScript = async () => {
    try {
      await navigator.clipboard.writeText(scriptText);
      setCopied(true);
      if (copiedTimerRef.current !== null) {
        window.clearTimeout(copiedTimerRef.current);
      }
      copiedTimerRef.current = window.setTimeout(() => {
        setCopied(false);
        copiedTimerRef.current = null;
      }, 1600);
    } catch {
      // ignore
    }
  };

  const handleDownloadPs1 = async () => {
    setSaveError(null);
    const filename = `defender_exclusions_${new Date().toISOString().slice(0, 10)}.ps1`;
    const res = await systemApi.saveTextFile(
      filename,
      scriptText,
      [{ name: 'PowerShell Script', extensions: ['ps1'] }],
      'text/plain;charset=utf-8'
    );
    if (res.canceled) return;
    if (res.success) {
      addActivityLog({
        action: 'export',
        summary: lang === 'KO' ? `PowerShell 스크립트 저장: ${filename}` : `Exported PS1: ${filename}`,
        detail: res.path,
        status: 'success'
      });
    } else {
      const msg = res.error || (lang === 'KO' ? '.ps1 저장 실패' : 'Failed to save .ps1');
      setSaveError(msg);
      addActivityLog({
        action: 'export',
        summary: lang === 'KO' ? 'PowerShell 스크립트 저장 실패' : 'Failed to save PS1',
        detail: msg,
        status: 'error'
      });
    }
  };

  const handleDownloadTxt = async () => {
    setSaveError(null);
    const filename = `defender_exclusions_${new Date().toISOString().slice(0, 10)}.txt`;
    const res = await systemApi.saveTextFile(
      filename,
      formatExclusionTxt(exclusions),
      [{ name: 'Text Files', extensions: ['txt'] }],
      'text/plain;charset=utf-8'
    );
    if (res.canceled) return;
    if (res.success) {
      addActivityLog({
        action: 'export',
        summary: lang === 'KO' ? `TXT 목록 내보내기: ${filename}` : `Exported TXT: ${filename}`,
        detail: res.path,
        status: 'success'
      });
    } else {
      const msg = res.error || (lang === 'KO' ? '.txt 내보내기 실패' : 'Failed to export .txt');
      setSaveError(msg);
      addActivityLog({
        action: 'export',
        summary: lang === 'KO' ? 'TXT 목록 내보내기 실패' : 'Failed to export TXT',
        detail: msg,
        status: 'error'
      });
    }
  };

  const handleDownloadJson = async () => {
    setSaveError(null);
    const filename = `defender_exclusions_${new Date().toISOString().slice(0, 10)}.json`;
    const res = await systemApi.saveTextFile(
      filename,
      JSON.stringify(exclusions, null, 2),
      [{ name: 'JSON Files', extensions: ['json'] }],
      'application/json;charset=utf-8'
    );
    if (res.canceled) return;
    if (res.success) {
      addActivityLog({
        action: 'export',
        summary: lang === 'KO' ? `JSON 백업 내보내기: ${filename}` : `Exported JSON: ${filename}`,
        detail: res.path,
        status: 'success'
      });
    } else {
      const msg = res.error || (lang === 'KO' ? '.json 내보내기 실패' : 'Failed to export .json');
      setSaveError(msg);
      addActivityLog({
        action: 'export',
        summary: lang === 'KO' ? 'JSON 백업 내보내기 실패' : 'Failed to export JSON',
        detail: msg,
        status: 'error'
      });
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      <section className="lg:col-span-8 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-4 border-b border-slate-200 dark:border-slate-800">
          <div className="space-y-0.5">
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              {lang === 'KO' ? 'PowerShell 복구 스크립트' : 'PowerShell Restore Script'}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {lang === 'KO'
                ? '현재 등록된 예외 구성을 다른 PC나 포맷 후 Windows에서 즉시 복원할 수 있는 스크립트입니다.'
                : 'Portable PowerShell commands to replicate or restore your current exclusions on any Windows machine.'}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleCopyScript}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-medium text-slate-700 dark:text-slate-200 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {copied ? (
                <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
              ) : (
                <Copy className="w-3.5 h-3.5" />
              )}
              <span>{copied ? (lang === 'KO' ? '복사됨' : 'Copied') : (lang === 'KO' ? '복사' : 'Copy')}</span>
            </button>
            <button
              type="button"
              onClick={handleDownloadPs1}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>{lang === 'KO' ? '.ps1 다운로드' : 'Download .ps1'}</span>
            </button>
          </div>
        </div>

        <pre className="p-5 text-xs font-mono text-slate-800 dark:text-slate-200 bg-slate-50 dark:bg-slate-950 overflow-x-auto leading-relaxed min-h-[280px] max-h-[520px]">
          {scriptText}
        </pre>
      </section>

      <section className="lg:col-span-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
        <div className="space-y-1">
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
            {lang === 'KO' ? '백업 및 일괄 가져오기' : 'Backup & Batch Import'}
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
            {lang === 'KO'
              ? '[Paths], [Extensions], [Processes] 섹션 형식의 .txt 또는 .json 파일을 가져오거나 백업을 저장합니다.'
              : 'Import .txt or .json files formatted with [Paths], [Extensions], and [Processes] sections, or export a snapshot.'}
          </p>
        </div>

        {saveError && (
          <p className="text-xs font-medium text-rose-600 dark:text-rose-400" role="alert">
            {saveError}
          </p>
        )}

        <div className="space-y-2.5">
          <button
            type="button"
            onClick={onImportClick}
            disabled={Boolean(busyAction || activeOperation || loadingExclusions)}
            className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-50 text-xs font-semibold text-slate-800 dark:text-slate-100 transition-colors cursor-pointer"
          >
            <Upload className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
            <span>{lang === 'KO' ? '.txt / .json 파일에서 가져오기' : 'Import .txt / .json File'}</span>
          </button>

          <button
            type="button"
            onClick={handleDownloadTxt}
            className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-medium text-slate-700 dark:text-slate-200 transition-colors cursor-pointer"
          >
            <Download className="w-4 h-4 text-sky-600 dark:text-sky-400" />
            <span>{lang === 'KO' ? '목록 내보내기 (.txt)' : 'Export List (.txt)'}</span>
          </button>

          <button
            type="button"
            onClick={handleDownloadJson}
            className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-medium text-slate-700 dark:text-slate-200 transition-colors cursor-pointer"
          >
            <Download className="w-4 h-4 text-amber-600 dark:text-amber-400" />
            <span>{lang === 'KO' ? '구조화 백업 (.json)' : 'Export Snapshot (.json)'}</span>
          </button>
        </div>
      </section>
    </div>
  );
};
