import React, { useState } from 'react';
import { Check, Loader2, Plus, X } from 'lucide-react';
import { DEFENDER_PRESETS } from '@/data/defenderPresets';
import { useAppStore } from '@/store/useAppStore';
import { systemApi } from '@/services/systemApi';
import { ExclusionPreset } from '@/types';

interface PresetsWorkspaceProps {
  onRefresh: () => Promise<void>;
}

export const PresetsWorkspace: React.FC<PresetsWorkspaceProps> = ({ onRefresh }) => {
  const {
    lang,
    exclusions,
    setExclusions,
    setDefenderStatus,
    markStatusSyncedNow,
    busyAction,
    setBusyAction,
    setActiveOperation,
    clearActiveOperation,
    addActivityLog
  } = useAppStore();
  const [presetError, setPresetError] = useState('');

  const existingPaths = new Set(exclusions.paths.map((p) => p.toLowerCase()));
  const existingExts = new Set(exclusions.extensions.map((e) => e.toLowerCase()));
  const existingProcs = new Set(exclusions.processes.map((pr) => pr.toLowerCase()));

  const getMissingForPreset = (preset: ExclusionPreset) => {
    const paths = preset.paths.filter((p) => !existingPaths.has(p.toLowerCase()));
    const extensions = preset.extensions.filter((e) => !existingExts.has(e.toLowerCase()));
    const processes = preset.processes.filter((pr) => !existingProcs.has(pr.toLowerCase()));
    return {
      paths,
      extensions,
      processes,
      missingCount: paths.length + extensions.length + processes.length,
      totalCount: preset.paths.length + preset.extensions.length + preset.processes.length
    };
  };

  const handleApplyPreset = async (preset: ExclusionPreset) => {
    const missing = getMissingForPreset(preset);
    if (missing.missingCount === 0) return;

    setPresetError('');
    setBusyAction(`preset:${preset.id}`);
    setActiveOperation({
      key: `preset:${preset.id}`,
      label: {
        KO: `"${preset.name.KO}" 프리셋 (${missing.missingCount}건)을 등록 및 동기화하는 중입니다...`,
        EN: `Applying "${preset.name.EN}" preset (${missing.missingCount} items)...`
      },
      tone: 'emerald'
    });
    try {
      const res = await systemApi.executeSystemAction('defender-bulk-add', {
        paths: missing.paths,
        extensions: missing.extensions,
        processes: missing.processes
      });
      if (res.success) {
        addActivityLog({
          action: 'preset',
          summary:
            lang === 'KO'
              ? `프리셋 적용 (${preset.name.KO}): ${missing.missingCount}건 추가`
              : `Applied preset (${preset.name.EN}): +${missing.missingCount} entries`,
          status: 'success'
        });
        const snap = systemApi.extractExclusionsSnapshot(res.output);
        if (snap) {
          setExclusions(snap.exclusions);
          if (snap.status) setDefenderStatus(snap.status);
          markStatusSyncedNow();
        } else {
          await onRefresh();
        }
      } else {
        const msg = res.error || res.output?.replace(/^::ERROR::/, '') || (lang === 'KO' ? '프리셋 적용 실패' : 'Preset failed');
        setPresetError(msg);
        addActivityLog({
          action: 'preset',
          summary:
            lang === 'KO'
              ? `프리셋 적용 실패 (${preset.name.KO})`
              : `Preset failed (${preset.name.EN})`,
          detail: msg,
          status: 'error'
        });
      }
    } finally {
      setBusyAction(null);
      clearActiveOperation(`preset:${preset.id}`);
    }
  };

  return (
    <div className="space-y-5">
      <div className="space-y-1">
        <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
          {lang === 'KO' ? '개발 및 워크로드 추천 프리셋' : 'Developer & Workload Presets'}
        </h2>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          {lang === 'KO'
            ? '빌드 도구, 컴파일러, 가상 머신의 실시간 검사 병목을 줄이기 위해 검증된 예외 구성을 원클릭으로 추가합니다.'
            : 'Apply vetted exclusions for build toolchains, compilers, and virtual machines in one click.'}
        </p>
      </div>

      {presetError && (
        <div
          role="alert"
          className="flex items-center justify-between gap-2 px-4 py-2.5 rounded-lg border border-rose-200 dark:border-rose-900 bg-rose-50 dark:bg-rose-950/40 text-xs text-rose-700 dark:text-rose-300"
        >
          <span>{presetError}</span>
          <button
            type="button"
            onClick={() => setPresetError('')}
            className="shrink-0 text-rose-500 hover:text-rose-700 dark:hover:text-rose-200 cursor-pointer"
            aria-label="Dismiss error"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {DEFENDER_PRESETS.map((preset) => {
          const stats = getMissingForPreset(preset);
          const allApplied = stats.missingCount === 0;
          const isBusy = busyAction === `preset:${preset.id}`;

          return (
            <article
              key={preset.id}
              className={`rounded-xl border bg-white dark:bg-slate-900 p-5 flex flex-col justify-between gap-4 transition-colors ${
                isBusy
                  ? 'border-emerald-400 dark:border-emerald-700'
                  : 'border-slate-200 dark:border-slate-800'
              }`}
            >
              <div className="space-y-3">
                <div className="space-y-1">
                  <div className="flex items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
                    <span>{preset.category[lang]}</span>
                    <span className="font-mono tabular-nums">
                      {stats.totalCount - stats.missingCount}/{stats.totalCount}{' '}
                      {lang === 'KO' ? '적용됨' : 'active'}
                    </span>
                  </div>
                  <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                    {preset.name[lang]}
                  </h3>
                  <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                    {preset.description[lang]}
                  </p>
                </div>

                <div className="pt-2 border-t border-slate-100 dark:border-slate-800 space-y-1.5 text-xs font-mono">
                  {preset.paths.map((p) => {
                    const active = existingPaths.has(p.toLowerCase());
                    return (
                      <div key={`path:${p}`} className="flex items-center justify-between gap-2 text-slate-600 dark:text-slate-300">
                        <span className="truncate" title={p}>
                          {p}
                        </span>
                        <span className={`shrink-0 font-sans text-[11px] ${active ? 'text-emerald-600 dark:text-emerald-400' : 'text-slate-400'}`}>
                          {active ? (lang === 'KO' ? '등록됨' : 'Active') : (lang === 'KO' ? '경로' : 'Path')}
                        </span>
                      </div>
                    );
                  })}
                  {preset.extensions.map((e) => {
                    const active = existingExts.has(e.toLowerCase());
                    return (
                      <div key={`ext:${e}`} className="flex items-center justify-between gap-2 text-slate-600 dark:text-slate-300">
                        <span>{e}</span>
                        <span className={`shrink-0 font-sans text-[11px] ${active ? 'text-emerald-600 dark:text-emerald-400' : 'text-slate-400'}`}>
                          {active ? (lang === 'KO' ? '등록됨' : 'Active') : (lang === 'KO' ? '확장자' : 'Ext')}
                        </span>
                      </div>
                    );
                  })}
                  {preset.processes.map((pr) => {
                    const active = existingProcs.has(pr.toLowerCase());
                    return (
                      <div key={`proc:${pr}`} className="flex items-center justify-between gap-2 text-slate-600 dark:text-slate-300">
                        <span>{pr}</span>
                        <span className={`shrink-0 font-sans text-[11px] ${active ? 'text-emerald-600 dark:text-emerald-400' : 'text-slate-400'}`}>
                          {active ? (lang === 'KO' ? '등록됨' : 'Active') : (lang === 'KO' ? '프로세스' : 'Proc')}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>

              <button
                type="button"
                disabled={allApplied || Boolean(busyAction)}
                onClick={() => handleApplyPreset(preset)}
                className={`w-full inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  allApplied
                    ? 'border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 text-emerald-700 dark:text-emerald-400 cursor-default'
                    : 'bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 hover:bg-slate-800 dark:hover:bg-white disabled:opacity-60'
                }`}
              >
                {allApplied ? (
                  <>
                    <Check className="w-3.5 h-3.5 shrink-0" />
                    <span>{lang === 'KO' ? '모두 적용됨' : 'All Applied'}</span>
                  </>
                ) : (
                  <>
                    {isBusy ? (
                      <Loader2 className="w-3.5 h-3.5 shrink-0 animate-spin" />
                    ) : (
                      <Plus className="w-3.5 h-3.5 shrink-0" />
                    )}
                    <span>
                      {isBusy
                        ? lang === 'KO'
                          ? '적용 중...'
                          : 'Applying...'
                        : lang === 'KO'
                          ? `${stats.missingCount}건 일괄 추가`
                          : `Apply ${stats.missingCount} Item${stats.missingCount > 1 ? 's' : ''}`}
                    </span>
                  </>
                )}
              </button>
            </article>
          );
        })}
      </div>
    </div>
  );
};
