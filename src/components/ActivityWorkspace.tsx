import React from 'react';
import { CheckCircle2, History, Trash2, XCircle } from 'lucide-react';
import { useAppStore } from '@/store/useAppStore';

export const ActivityWorkspace: React.FC = () => {
  const { lang, activityLogs, clearActivityLogs } = useAppStore();

  return (
    <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
      <div className="flex items-center justify-between gap-4 px-5 py-4 border-b border-slate-200 dark:border-slate-800">
        <div className="space-y-0.5">
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
            {lang === 'KO' ? '변경 작업 기록' : 'Activity History'}
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {lang === 'KO'
              ? '예외 항목 추가, 삭제, 가져오기 및 동기화 이력이 최신 순으로 기록됩니다.'
              : 'Chronological audit trail of additions, removals, imports, and Defender sync actions.'}
          </p>
        </div>

        {activityLogs.length > 0 && (
          <button
            type="button"
            onClick={clearActivityLogs}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-medium text-slate-600 dark:text-slate-300 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>{lang === 'KO' ? '기록 비우기' : 'Clear History'}</span>
          </button>
        )}
      </div>

      {activityLogs.length === 0 ? (
        <div className="py-16 px-6 text-center space-y-2">
          <History className="w-8 h-8 mx-auto text-slate-300 dark:text-slate-600" />
          <p className="text-sm font-medium text-slate-700 dark:text-slate-300">
            {lang === 'KO' ? '아직 기록된 작업이 없습니다' : 'No activity recorded yet'}
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {lang === 'KO'
              ? '예외를 추가하거나 제거하면 이 화면에 작업 내역이 표시됩니다.'
              : 'Actions performed in Exclusions or Presets will appear here.'}
          </p>
        </div>
      ) : (
        <div className="divide-y divide-slate-100 dark:divide-slate-800/80">
          {activityLogs.map((log) => (
            <div
              key={log.id}
              className="grid grid-cols-12 items-center gap-3 px-5 py-3 text-xs hover:bg-slate-50 dark:hover:bg-slate-800/30 transition-colors"
            >
              <div className="col-span-3 sm:col-span-2 font-mono tabular-nums text-slate-500 dark:text-slate-400">
                {log.timestamp}
              </div>
              <div className="col-span-6 sm:col-span-8 space-y-0.5 min-w-0">
                <div className="font-medium text-slate-900 dark:text-slate-100 truncate">
                  {log.summary}
                </div>
                {log.detail && (
                  <div className="font-mono text-[11px] text-slate-500 dark:text-slate-400 truncate">
                    {log.detail}
                  </div>
                )}
              </div>
              <div className="col-span-3 sm:col-span-2 flex items-center justify-end gap-1.5 font-medium whitespace-nowrap">
                {log.status === 'success' ? (
                  <>
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                    <span className="text-emerald-700 dark:text-emerald-400">
                      {lang === 'KO' ? '성공' : 'Success'}
                    </span>
                  </>
                ) : (
                  <>
                    <XCircle className="w-3.5 h-3.5 text-rose-600 dark:text-rose-400 shrink-0" />
                    <span className="text-rose-600 dark:text-rose-400">
                      {lang === 'KO' ? '오류' : 'Error'}
                    </span>
                  </>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
};
