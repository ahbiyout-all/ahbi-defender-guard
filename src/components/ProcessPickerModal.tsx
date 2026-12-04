import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Check, Cpu, RefreshCw, Search, Terminal, X } from 'lucide-react';
import { Language, RunningProcessItem } from '@/types';
import { systemApi } from '@/services/systemApi';

interface ProcessPickerModalProps {
  open: boolean;
  lang: Language;
  existingProcesses: string[];
  pendingInputTokens: string[];
  onAddProcesses: (processNames: string[]) => void;
  onClose: () => void;
}

export const ProcessPickerModal: React.FC<ProcessPickerModalProps> = ({
  open,
  lang,
  existingProcesses,
  pendingInputTokens,
  onAddProcesses,
  onClose
}) => {
  const [processes, setProcesses] = useState<RunningProcessItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState<'name' | 'memory'>('name');
  const [hideRegistered, setHideRegistered] = useState(false);
  const [selectedNames, setSelectedNames] = useState<Set<string>>(new Set());

  const isDesktop = systemApi.isDesktopRuntime();

  const existingSet = useMemo(
    () => new Set(existingProcesses.map((p) => p.toLowerCase())),
    [existingProcesses]
  );

  const pendingSet = useMemo(
    () => new Set(pendingInputTokens.map((p) => p.toLowerCase())),
    [pendingInputTokens]
  );

  const fetchProcesses = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await systemApi.getRunningProcesses();
      if (res.success) {
        setProcesses(res.processes);
      } else {
        setProcesses([]);
        setError(
          res.error ||
            (lang === 'KO' ? '실행 중인 프로세스 목록을 불러오지 못했습니다.' : 'Failed to load running processes.')
        );
      }
    } catch (err: any) {
      setError(
        err?.message ||
          (lang === 'KO' ? '프로세스 조회 중 오류가 발생했습니다.' : 'Error querying processes.')
      );
    } finally {
      setLoading(false);
    }
  }, [lang]);

  useEffect(() => {
    if (!open) return;
    setSelectedNames(new Set());
    setSearchQuery('');
    fetchProcesses();
  }, [open, fetchProcesses]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  const filteredProcesses = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = processes.filter((proc) => {
      if (hideRegistered && existingSet.has(proc.name.toLowerCase())) return false;
      if (!q) return true;
      return (
        proc.name.toLowerCase().includes(q) ||
        (proc.path ? proc.path.toLowerCase().includes(q) : false)
      );
    });

    if (sortBy === 'memory') {
      return [...list].sort((a, b) => (b.memoryMb || 0) - (a.memoryMb || 0) || a.name.localeCompare(b.name));
    }
    return [...list].sort((a, b) => a.name.localeCompare(b.name));
  }, [processes, searchQuery, sortBy, hideRegistered, existingSet]);

  const selectableVisible = useMemo(
    () => filteredProcesses.filter((p) => !existingSet.has(p.name.toLowerCase())),
    [filteredProcesses, existingSet]
  );

  const toggleProcess = (procName: string) => {
    if (existingSet.has(procName.toLowerCase())) return;
    setSelectedNames((prev) => {
      const next = new Set(prev);
      if (next.has(procName)) next.delete(procName);
      else next.add(procName);
      return next;
    });
  };

  const toggleSelectAllVisible = () => {
    if (selectableVisible.length === 0) return;
    const allChecked = selectableVisible.every((p) => selectedNames.has(p.name));
    setSelectedNames((prev) => {
      const next = new Set(prev);
      if (allChecked) {
        selectableVisible.forEach((p) => next.delete(p.name));
      } else {
        selectableVisible.forEach((p) => next.add(p.name));
      }
      return next;
    });
  };

  const handleConfirmAdd = () => {
    if (selectedNames.size === 0) return;
    onAddProcesses(Array.from(selectedNames));
    onClose();
  };

  if (!open) return null;

  const allVisibleSelected =
    selectableVisible.length > 0 && selectableVisible.every((p) => selectedNames.has(p.name));

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="process-picker-title"
    >
      <div className="w-full max-w-2xl rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-2xl overflow-hidden flex flex-col max-h-[85vh]">
        {/* Header */}
        <div className="flex items-center justify-between gap-3 px-5 py-4 border-b border-slate-200 dark:border-slate-800 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <Cpu className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
            <div className="min-w-0">
              <h2
                id="process-picker-title"
                className="text-sm font-semibold text-slate-900 dark:text-slate-100"
              >
                {lang === 'KO' ? '현재 실행 중인 프로세스 불러오기' : 'Select Running Processes'}
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 truncate mt-0.5">
                {!isDesktop
                  ? lang === 'KO'
                    ? '웹 미리보기 모드에서는 예시 프로세스 목록이 표시됩니다. Windows 앱에서 실시간 프로세스를 조회합니다.'
                    : 'Sample process list shown in browser preview. Desktop app queries live Windows processes.'
                  : lang === 'KO'
                    ? '디펜더 예외로 등록할 실행 중인 프로세스(.exe)를 선택하세요.'
                    : 'Select running Windows processes (.exe) to insert into the exclusion input.'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={fetchProcesses}
              disabled={loading}
              title={lang === 'KO' ? '목록 새로고침' : 'Refresh process list'}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-medium text-slate-700 dark:text-slate-200 disabled:opacity-50 transition-colors cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              <span className="hidden sm:inline">{lang === 'KO' ? '새로고침' : 'Refresh'}</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-lg text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
              aria-label={lang === 'KO' ? '닫기' : 'Close'}
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Search & Filters */}
        <div className="px-5 py-3 border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/40 space-y-2.5 shrink-0">
          <div className="flex flex-col sm:flex-row gap-2">
            <div className="relative flex-1">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={
                  lang === 'KO'
                    ? '프로세스 이름(.exe) 또는 실행 경로 검색...'
                    : 'Search process name (.exe) or executable path...'
                }
                className="w-full pl-9 pr-8 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-emerald-600 dark:focus:border-emerald-500"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
                  aria-label="Clear search"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            <div className="flex items-center gap-1 p-1 rounded-lg bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 shrink-0">
              <button
                type="button"
                onClick={() => setSortBy('name')}
                className={`px-2.5 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                  sortBy === 'name'
                    ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                }`}
              >
                {lang === 'KO' ? '이름순' : 'Name'}
              </button>
              <button
                type="button"
                onClick={() => setSortBy('memory')}
                className={`px-2.5 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                  sortBy === 'memory'
                    ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                }`}
              >
                {lang === 'KO' ? '메모리순' : 'Memory'}
              </button>
            </div>
          </div>

          <div className="flex items-center justify-between gap-2 text-xs">
            <label className="inline-flex items-center gap-2 text-slate-600 dark:text-slate-300 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={hideRegistered}
                onChange={(e) => setHideRegistered(e.target.checked)}
                className="w-3.5 h-3.5 rounded border-slate-300 dark:border-slate-700 accent-emerald-600 cursor-pointer"
              />
              <span>{lang === 'KO' ? '이미 등록된 프로세스 숨기기' : 'Hide already excluded'}</span>
            </label>

            {selectableVisible.length > 0 && (
              <button
                type="button"
                onClick={toggleSelectAllVisible}
                className="text-xs font-medium text-emerald-600 dark:text-emerald-400 hover:underline cursor-pointer"
              >
                {allVisibleSelected
                  ? lang === 'KO'
                    ? '표시 항목 선택 해제'
                    : 'Deselect visible'
                  : lang === 'KO'
                    ? `표시 항목 전체 선택 (${selectableVisible.length})`
                    : `Select all visible (${selectableVisible.length})`}
              </button>
            )}
          </div>
        </div>

        {/* Process List */}
        <div className="flex-1 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800/80 min-h-[260px]">
          {loading ? (
            <div className="p-5 space-y-2.5">
              {[1, 2, 3, 4, 5, 6].map((idx) => (
                <div
                  key={idx}
                  className="h-11 rounded-lg bg-slate-100 dark:bg-slate-800/60 animate-pulse"
                />
              ))}
            </div>
          ) : error ? (
            <div className="p-8 text-center space-y-3">
              <p className="text-xs font-medium text-rose-600 dark:text-rose-400">{error}</p>
              <button
                type="button"
                onClick={fetchProcesses}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>{lang === 'KO' ? '다시 시도' : 'Retry'}</span>
              </button>
            </div>
          ) : filteredProcesses.length === 0 ? (
            <div className="p-10 text-center space-y-2">
              <Terminal className="w-7 h-7 text-slate-300 dark:text-slate-600 mx-auto" />
              <p className="text-sm font-medium text-slate-700 dark:text-slate-300">
                {lang === 'KO' ? '표시할 프로세스가 없습니다' : 'No matching processes found'}
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {lang === 'KO'
                  ? '검색어를 변경하거나 필터 옵션을 확인해 보세요.'
                  : 'Try adjusting your search query or filter options.'}
              </p>
            </div>
          ) : (
            filteredProcesses.map((proc) => {
              const lowerName = proc.name.toLowerCase();
              const isAlreadyExcluded = existingSet.has(lowerName);
              const isAlreadyInInput = pendingSet.has(lowerName);
              const checked = selectedNames.has(proc.name);

              return (
                <label
                  key={proc.name}
                  className={`flex items-center justify-between gap-3 px-5 py-2.5 text-xs transition-colors select-none ${
                    isAlreadyExcluded
                      ? 'bg-slate-50/70 dark:bg-slate-950/30 opacity-60 cursor-not-allowed'
                      : checked
                        ? 'bg-emerald-50/70 dark:bg-emerald-950/25 cursor-pointer'
                        : 'hover:bg-slate-50 dark:hover:bg-slate-800/40 cursor-pointer'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0 flex-1">
                    <input
                      type="checkbox"
                      checked={checked || isAlreadyExcluded}
                      disabled={isAlreadyExcluded}
                      onChange={() => toggleProcess(proc.name)}
                      className="w-3.5 h-3.5 rounded border-slate-300 dark:border-slate-700 accent-emerald-600 shrink-0 cursor-pointer disabled:cursor-not-allowed"
                    />
                    <Terminal className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400 shrink-0" />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <span className="font-mono font-semibold text-slate-900 dark:text-slate-100 truncate">
                          {proc.name}
                        </span>
                        {proc.count > 1 && (
                          <span className="text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400 shrink-0">
                            ×{proc.count}
                          </span>
                        )}
                      </div>
                      {proc.path && (
                        <div
                          className="text-[11px] font-mono text-slate-500 dark:text-slate-400 truncate"
                          title={proc.path}
                        >
                          {proc.path}
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-2.5 shrink-0">
                    {proc.memoryMb !== undefined && (
                      <span className="text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400">
                        {proc.memoryMb.toFixed(1)} MB
                      </span>
                    )}
                    {isAlreadyExcluded ? (
                      <span className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-700 dark:text-emerald-400">
                        <Check className="w-3 h-3" />
                        <span>{lang === 'KO' ? '등록됨' : 'Excluded'}</span>
                      </span>
                    ) : isAlreadyInInput ? (
                      <span className="text-[11px] font-medium text-sky-600 dark:text-sky-400">
                        {lang === 'KO' ? '입력창 있음' : 'In Input'}
                      </span>
                    ) : null}
                  </div>
                </label>
              );
            })
          )}
        </div>

        {/* Footer */}
        <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5 bg-slate-50 dark:bg-slate-950/60 border-t border-slate-200 dark:border-slate-800 shrink-0">
          <div className="text-xs font-mono tabular-nums text-slate-600 dark:text-slate-400">
            {lang === 'KO'
              ? `총 ${filteredProcesses.length}개 프로세스 · ${selectedNames.size}개 선택됨`
              : `${filteredProcesses.length} processes · ${selectedNames.size} selected`}
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {lang === 'KO' ? '취소' : 'Cancel'}
            </button>
            <button
              type="button"
              onClick={handleConfirmAdd}
              disabled={selectedNames.size === 0}
              className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:cursor-not-allowed"
            >
              {lang === 'KO'
                ? `입력창에 추가 (${selectedNames.size})`
                : `Add to Input (${selectedNames.size})`}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
