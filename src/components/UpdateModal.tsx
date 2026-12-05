import React, { useEffect } from 'react';
import { ArrowUpRight, Download, RefreshCw, X } from 'lucide-react';
import { APP_VERSION, DEVELOPER_INFO, UpdateCheckResult } from '@/services/updaterService';
import { Language } from '@/types';
import { systemApi } from '@/services/systemApi';

interface UpdateModalProps {
  open: boolean;
  lang: Language;
  checking: boolean;
  result: UpdateCheckResult | null;
  onClose: () => void;
  onRecheck: () => void;
  onSkipVersion: (version: string) => void;
}

export const UpdateModal: React.FC<UpdateModalProps> = ({
  open,
  lang,
  checking,
  result,
  onClose,
  onRecheck,
  onSkipVersion
}) => {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  const hasUpdate = Boolean(result?.hasUpdate);
  const currentVersion = result?.currentVersion || APP_VERSION;
  const latestVersion = result?.latestVersion || currentVersion;
  const repoUrl = DEVELOPER_INFO.repoUrl;
  const releaseUrl = result?.releaseUrl || DEVELOPER_INFO.releasesUrl;
  const downloadUrl = result?.downloadUrl || releaseUrl;

  const handleOpenUpdate = async () => {
    await systemApi.openExternalUrl(downloadUrl);
  };

  const handleOpenRepo = async () => {
    await systemApi.openExternalUrl(releaseUrl);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="update-modal-title"
    >
      <div className="w-full max-w-lg rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200 dark:border-slate-800">
          <div>
            <h2
              id="update-modal-title"
              className="text-sm font-semibold text-slate-900 dark:text-slate-100"
            >
              {hasUpdate
                ? lang === 'KO'
                  ? '새 버전 업데이트 알림'
                  : 'New Version Available'
                : lang === 'KO'
                  ? 'GitHub Releases 업데이트 확인'
                  : 'GitHub Releases Update Check'}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              {hasUpdate
                ? lang === 'KO'
                  ? 'GitHub 공식 릴리스에서 새 설치 파일을 내려받을 수 있습니다.'
                  : 'A newer installer release is available on GitHub.'
                : result?.status === 'error'
                  ? lang === 'KO'
                    ? '릴리스 정보를 불러오지 못했습니다.'
                    : 'Could not fetch latest release info.'
                  : result?.status === 'no_releases'
                    ? lang === 'KO'
                      ? '아직 게시된 GitHub 릴리스가 없습니다.'
                      : 'No GitHub releases published yet.'
                    : lang === 'KO'
                      ? '현재 최신 버전을 사용하고 있습니다.'
                      : 'You are running the latest version.'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
            aria-label={lang === 'KO' ? '닫기' : 'Close'}
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="px-5 py-4 space-y-4">
          {/* Version Info */}
          <div className="grid grid-cols-2 gap-3">
            <div className="p-3 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60">
              <div className="text-xs text-slate-500 dark:text-slate-400">
                {lang === 'KO' ? '현재 설치 버전' : 'Current Version'}
              </div>
              <div className="mt-1 text-base font-semibold font-mono tabular-nums text-slate-900 dark:text-slate-100">
                v{currentVersion}
              </div>
            </div>
            <div className="p-3 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60">
              <div className="text-xs text-slate-500 dark:text-slate-400">
                {lang === 'KO' ? '최신 릴리스 버전' : 'Latest Release'}
              </div>
              <div
                className={`mt-1 text-base font-semibold font-mono tabular-nums ${
                  hasUpdate
                    ? 'text-emerald-600 dark:text-emerald-400'
                    : 'text-slate-900 dark:text-slate-100'
                }`}
              >
                {checking ? '...' : `v${latestVersion}`}
              </div>
            </div>
          </div>

          {/* GitHub Repository & Release Path */}
          <div className="p-3 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/40 space-y-1.5">
            <div className="text-xs font-medium text-slate-700 dark:text-slate-300">
              {lang === 'KO' ? 'GitHub 저장소 및 릴리스 경로' : 'GitHub Repository & Release Path'}
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-mono text-slate-600 dark:text-slate-400 truncate">
                {repoUrl}
              </span>
              <button
                type="button"
                onClick={handleOpenRepo}
                className="inline-flex items-center gap-1 text-xs font-medium text-emerald-600 dark:text-emerald-400 hover:underline whitespace-nowrap shrink-0 cursor-pointer"
              >
                <span>{lang === 'KO' ? '릴리스 열기' : 'View Releases'}</span>
                <ArrowUpRight className="w-3.5 h-3.5" />
              </button>
            </div>
            <div className="text-[11px] font-mono text-slate-500 dark:text-slate-400 truncate">
              {releaseUrl}
            </div>
            {(result?.assetName || result?.publishedAt) && (
              <div className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400 truncate">
                {result?.assetName && (
                  <span>
                    {lang === 'KO' ? '설치 파일: ' : 'Installer: '}
                    {result.assetName}
                  </span>
                )}
                {result?.assetName && result?.publishedAt && <span aria-hidden="true"> · </span>}
                {result?.publishedAt && !Number.isNaN(Date.parse(result.publishedAt)) && (
                  <span>{new Date(result.publishedAt).toISOString().slice(0, 10)}</span>
                )}
              </div>
            )}
          </div>

          {/* Release Notes */}
          {result?.releaseNotes && (
            <div className="space-y-1.5">
              <div className="text-xs font-medium text-slate-700 dark:text-slate-300">
                {lang === 'KO' ? '변경 사항' : 'Release Notes'}
              </div>
              <div className="max-h-36 overflow-y-auto p-3 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 text-xs text-slate-600 dark:text-slate-300 whitespace-pre-wrap leading-relaxed font-mono">
                {result.releaseNotes}
              </div>
            </div>
          )}

          {/* Error detail if any */}
          {result?.status === 'error' && result.errorMessage && (
            <p className="text-xs text-rose-600 dark:text-rose-400 font-mono">
              {result.errorMessage}
            </p>
          )}

          {/* Publisher line */}
          <div className="text-xs text-slate-500 dark:text-slate-400 flex flex-wrap items-center gap-x-2 gap-y-1">
            <span>{DEVELOPER_INFO.developer}</span>
            <span aria-hidden="true">·</span>
            <span>{DEVELOPER_INFO.orgName}</span>
            <span aria-hidden="true">·</span>
            <span>{DEVELOPER_INFO.githubUser}</span>
          </div>
        </div>

        {/* Footer Actions */}
        <div className="flex flex-wrap items-center justify-between gap-2 px-5 py-3.5 bg-slate-50 dark:bg-slate-950/60 border-t border-slate-200 dark:border-slate-800">
          <div>
            {hasUpdate ? (
              <button
                type="button"
                onClick={() => onSkipVersion(latestVersion)}
                className="text-xs text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200 whitespace-nowrap shrink-0 cursor-pointer"
              >
                {lang === 'KO' ? '이 버전 건너뛰기' : 'Skip this version'}
              </button>
            ) : (
              <button
                type="button"
                onClick={onRecheck}
                disabled={checking}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-slate-100 disabled:opacity-50 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${checking ? 'animate-spin' : ''}`} />
                <span>{lang === 'KO' ? '다시 확인' : 'Check Again'}</span>
              </button>
            )}
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {hasUpdate
                ? lang === 'KO'
                  ? '나중에'
                  : 'Later'
                : lang === 'KO'
                  ? '닫기'
                  : 'Close'}
            </button>

            {hasUpdate && (
              <button
                type="button"
                onClick={handleOpenUpdate}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>{lang === 'KO' ? '업데이트' : 'Update Now'}</span>
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
