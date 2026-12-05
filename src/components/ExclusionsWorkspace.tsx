import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  Copy,
  Cpu,
  FileCode2,
  Folder,
  HardDrive,
  Loader2,
  Plus,
  Search,
  Shield,
  Terminal,
  Trash2,
  X
} from 'lucide-react';
import { ExclusionCategory, InputMode } from '@/types';
import { useAppStore } from '@/store/useAppStore';
import { classifyExclusionInput } from '@/utils/exclusionClassifier';
import { systemApi } from '@/services/systemApi';
import { ConfirmModal } from './ConfirmModal';
import { ProcessPickerModal } from './ProcessPickerModal';

interface ExclusionsWorkspaceProps {
  onRefresh: () => Promise<void>;
}

interface FlatRow {
  id: string;
  type: ExclusionCategory;
  value: string;
}

export const ExclusionsWorkspace: React.FC<ExclusionsWorkspaceProps> = ({ onRefresh }) => {
  const {
    lang,
    exclusions,
    setExclusions,
    setDefenderStatus,
    markStatusSyncedNow,
    loadingExclusions,
    busyAction,
    setBusyAction,
    setActiveOperation,
    clearActiveOperation,
    addActivityLog
  } = useAppStore();

  const [inputMode, setInputMode] = useState<InputMode>('auto');
  const [rawInput, setRawInput] = useState('');
  const [inputError, setInputError] = useState('');

  const [filterType, setFilterType] = useState<'all' | ExclusionCategory>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [listError, setListError] = useState('');
  const copiedTimerRef = useRef<number | null>(null);

  const [confirmState, setConfirmState] = useState<{
    open: boolean;
    mode: 'selected' | 'all';
  }>({ open: false, mode: 'selected' });
  const [processPickerOpen, setProcessPickerOpen] = useState(false);

  useEffect(() => {
    return () => {
      if (copiedTimerRef.current !== null) {
        window.clearTimeout(copiedTimerRef.current);
      }
    };
  }, []);

  const pendingInputTokens = useMemo(
    () =>
      rawInput
        .split(/[\n,;]+/)
        .map((s) => s.trim().replace(/^["']|["']$/g, ''))
        .filter(Boolean),
    [rawInput]
  );

  const handleInsertRunningProcesses = (selectedNames: string[]) => {
    if (selectedNames.length === 0) return;
    const existingInputSet = new Set(pendingInputTokens.map((t) => t.toLowerCase()));
    const toAppend = selectedNames.filter((name) => !existingInputSet.has(name.toLowerCase()));
    if (toAppend.length === 0) return;
    setRawInput((prev) => {
      const trimmed = prev.trim();
      return trimmed ? `${trimmed}\n${toAppend.join('\n')}` : toAppend.join('\n');
    });
    setInputError('');
  };

  const classification = useMemo(
    () => classifyExclusionInput(rawInput, inputMode, exclusions),
    [rawInput, inputMode, exclusions]
  );

  const allRows: FlatRow[] = useMemo(() => {
    const rows: FlatRow[] = [];
    exclusions.paths.forEach((p) => rows.push({ id: `path:${p}`, type: 'path', value: p }));
    exclusions.extensions.forEach((e) => rows.push({ id: `extension:${e}`, type: 'extension', value: e }));
    exclusions.processes.forEach((pr) => rows.push({ id: `process:${pr}`, type: 'process', value: pr }));
    return rows;
  }, [exclusions]);

  useEffect(() => {
    const validIds = new Set(allRows.map((r) => r.id));
    setSelectedIds((prev) => {
      if (prev.size === 0) return prev;
      let changed = false;
      const next = new Set<string>();
      prev.forEach((id) => {
        if (validIds.has(id)) next.add(id);
        else changed = true;
      });
      return changed ? next : prev;
    });
  }, [allRows]);

  const filteredRows = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return allRows.filter((row) => {
      if (filterType !== 'all' && row.type !== filterType) return false;
      if (q && !row.value.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [allRows, filterType, searchQuery]);

  const totalCount = allRows.length;

  const allFilteredSelected =
    filteredRows.length > 0 && filteredRows.every((r) => selectedIds.has(r.id));

  const toggleSelectRow = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const toggleSelectAllFiltered = () => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (allFilteredSelected) {
        filteredRows.forEach((r) => next.delete(r.id));
      } else {
        filteredRows.forEach((r) => next.add(r.id));
      }
      return next;
    });
  };

  const handleBrowse = async (kind: 'file' | 'folder' | 'exe') => {
    try {
      const res = await systemApi.showOpenDialog({
        title:
          kind === 'folder'
            ? lang === 'KO'
              ? '제외할 폴더 선택'
              : 'Select Folder to Exclude'
            : kind === 'exe'
              ? lang === 'KO'
                ? '제외할 프로세스 (.exe) 선택'
                : 'Select Executable (.exe)'
              : lang === 'KO'
                ? '제외할 파일 선택'
                : 'Select File to Exclude',
        properties: kind === 'folder' ? ['openDirectory'] : ['openFile'],
        filters: kind === 'exe' ? [{ name: 'Executables', extensions: ['exe'] }] : undefined
      });
      if (!res.canceled && res.filePaths && res.filePaths.length > 0) {
        const picked = res.filePaths[0];
        const value =
          kind === 'exe'
            ? picked.substring(Math.max(picked.lastIndexOf('\\'), picked.lastIndexOf('/')) + 1)
            : picked;
        setRawInput((prev) => (prev.trim() ? `${prev.trim()}\n${value}` : value));
        setInputError('');
      }
    } catch {
      // dialog cancelled or unavailable
    }
  };

  const handleAddExclusions = async () => {
    if (!rawInput.trim()) {
      setInputError(
        lang === 'KO'
          ? '제외할 경로, 확장자 또는 프로세스를 입력하세요.'
          : 'Enter at least one path, extension, or process name.'
      );
      return;
    }

    if (classification.totalCount === 0) {
      setInputError(
        lang === 'KO' ? '유효한 예외 항목이 감지되지 않았습니다.' : 'No valid exclusion entries detected.'
      );
      return;
    }

    const existingPaths = new Set(exclusions.paths.map((x) => x.toLowerCase()));
    const existingExts = new Set(exclusions.extensions.map((x) => x.toLowerCase()));
    const existingProcs = new Set(exclusions.processes.map((x) => x.toLowerCase()));

    const newPaths = classification.paths.filter((p) => !existingPaths.has(p.toLowerCase()));
    const newExtensions = classification.extensions.filter((e) => !existingExts.has(e.toLowerCase()));
    const newProcesses = classification.processes.filter((pr) => !existingProcs.has(pr.toLowerCase()));

    const addedTotal = newPaths.length + newExtensions.length + newProcesses.length;
    if (addedTotal === 0) {
      setInputError(
        lang === 'KO'
          ? '입력한 항목이 모두 이미 등록되어 있습니다.'
          : 'All entered entries are already registered.'
      );
      return;
    }

    setInputError('');
    setBusyAction('add');
    setActiveOperation({
      key: 'add',
      label: {
        KO: `예외 ${addedTotal}건을 Windows Defender에 등록하고 확인하는 중입니다...`,
        EN: `Registering ${addedTotal} exclusion(s) and verifying...`
      },
      tone: 'emerald'
    });
    try {
      const res = await systemApi.executeSystemAction('defender-bulk-add', {
        paths: newPaths,
        extensions: newExtensions,
        processes: newProcesses
      });
      if (res.success) {
        addActivityLog({
          action: addedTotal > 1 ? 'bulk_add' : 'add',
          summary:
            lang === 'KO'
              ? `예외 ${addedTotal}건 등록 완료`
              : `Registered ${addedTotal} exclusion(s)`,
          detail: [...newPaths, ...newExtensions, ...newProcesses].slice(0, 5).join(', '),
          status: 'success'
        });
        setRawInput('');
        const snap = systemApi.extractExclusionsSnapshot(res.output);
        if (snap) {
          setExclusions(snap.exclusions);
          if (snap.status) setDefenderStatus(snap.status);
          markStatusSyncedNow();
        } else {
          await onRefresh();
        }
      } else {
        const msg =
          res.error ||
          res.output?.replace(/^::ERROR::/, '') ||
          (lang === 'KO' ? '등록에 실패했습니다.' : 'Registration failed.');
        setInputError(msg);
        addActivityLog({
          action: 'bulk_add',
          summary: lang === 'KO' ? '예외 등록 실패' : 'Failed to register exclusions',
          detail: msg,
          status: 'error'
        });
      }
    } finally {
      setBusyAction(null);
      clearActiveOperation('add');
    }
  };

  const handleRemoveSingle = async (row: FlatRow) => {
    setListError('');
    setBusyAction(`remove:${row.id}`);
    setActiveOperation({
      key: `remove:${row.id}`,
      label: {
        KO: `예외 항목 제거 및 상태 동기화 중: ${row.value}`,
        EN: `Removing exclusion and syncing: ${row.value}`
      },
      tone: 'rose'
    });
    try {
      const res = await systemApi.executeSystemAction('defender-remove-exclusion', {
        type: row.type,
        value: row.value
      });
      if (res.success) {
        setSelectedIds((prev) => {
          const next = new Set(prev);
          next.delete(row.id);
          return next;
        });
        addActivityLog({
          action: 'remove',
          summary:
            lang === 'KO' ? `예외 제거: ${row.value}` : `Removed exclusion: ${row.value}`,
          detail: row.type.toUpperCase(),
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
        const msg = res.error || res.output?.replace(/^::ERROR::/, '') || (lang === 'KO' ? '예외 제거 실패' : 'Removal failed');
        setListError(msg);
        addActivityLog({
          action: 'remove',
          summary:
            lang === 'KO' ? `예외 제거 실패: ${row.value}` : `Failed to remove: ${row.value}`,
          detail: msg,
          status: 'error'
        });
      }
    } finally {
      setBusyAction(null);
      clearActiveOperation(`remove:${row.id}`);
    }
  };

  const executeConfirmedDelete = async () => {
    const mode = confirmState.mode;
    setConfirmState({ open: false, mode: 'selected' });

    setListError('');
    if (mode === 'all') {
      setBusyAction('clear_all');
      setActiveOperation({
        key: 'clear_all',
        label: {
          KO: `등록된 전체 예외 ${totalCount}건을 초기화하는 중입니다...`,
          EN: `Clearing all ${totalCount} exclusion(s)...`
        },
        tone: 'rose'
      });
      try {
        const res = await systemApi.executeSystemAction('defender-clear-all');
        if (res.success) {
          setSelectedIds(new Set());
          addActivityLog({
            action: 'clear_all',
            summary:
              lang === 'KO'
                ? `전체 예외 ${totalCount}건 모두 초기화`
                : `Cleared all ${totalCount} exclusion(s)`,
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
          const msg = res.error || res.output?.replace(/^::ERROR::/, '') || (lang === 'KO' ? '전체 초기화 실패' : 'Clear all failed');
          setListError(msg);
          addActivityLog({
            action: 'clear_all',
            summary: lang === 'KO' ? '전체 초기화 실패' : 'Failed to clear all exclusions',
            detail: msg,
            status: 'error'
          });
        }
      } finally {
        setBusyAction(null);
        clearActiveOperation('clear_all');
      }
      return;
    }

    const targets = allRows.filter((r) => selectedIds.has(r.id));
    if (targets.length === 0) return;

    const paths = targets.filter((t) => t.type === 'path').map((t) => t.value);
    const extensions = targets.filter((t) => t.type === 'extension').map((t) => t.value);
    const processes = targets.filter((t) => t.type === 'process').map((t) => t.value);

    setBusyAction('bulk_remove');
    setActiveOperation({
      key: 'bulk_remove',
      label: {
        KO: `선택한 예외 ${targets.length}건을 삭제하고 동기화하는 중입니다...`,
        EN: `Removing ${targets.length} selected exclusion(s)...`
      },
      tone: 'rose'
    });
    try {
      const res = await systemApi.executeSystemAction('defender-bulk-remove', {
        paths,
        extensions,
        processes
      });
      if (res.success) {
        setSelectedIds(new Set());
        addActivityLog({
          action: 'bulk_remove',
          summary:
            lang === 'KO'
              ? `선택한 예외 ${targets.length}건 일괄 삭제`
              : `Removed ${targets.length} selected exclusion(s)`,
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
        const msg = res.error || res.output?.replace(/^::ERROR::/, '') || (lang === 'KO' ? '선택 항목 삭제 실패' : 'Bulk removal failed');
        setListError(msg);
        addActivityLog({
          action: 'bulk_remove',
          summary: lang === 'KO' ? '선택 항목 삭제 실패' : 'Failed to remove selected exclusions',
          detail: msg,
          status: 'error'
        });
      }
    } finally {
      setBusyAction(null);
      clearActiveOperation('bulk_remove');
    }
  };

  const handleCopyValue = async (row: FlatRow) => {
    try {
      await navigator.clipboard.writeText(row.value);
      setCopiedId(row.id);
      if (copiedTimerRef.current !== null) {
        window.clearTimeout(copiedTimerRef.current);
      }
      copiedTimerRef.current = window.setTimeout(() => {
        setCopiedId((curr) => (curr === row.id ? null : curr));
        copiedTimerRef.current = null;
      }, 1500);
    } catch {
      // clipboard blocked
    }
  };

  const typeLabel = (type: ExclusionCategory) => {
    if (lang === 'KO') {
      return type === 'path' ? '경로' : type === 'extension' ? '확장자' : '프로세스';
    }
    return type === 'path' ? 'Path' : type === 'extension' ? 'Extension' : 'Process';
  };

  const typeIcon = (type: ExclusionCategory) => {
    if (type === 'path') return <Folder className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />;
    if (type === 'extension') return <FileCode2 className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400 shrink-0" />;
    return <Terminal className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400 shrink-0" />;
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Left Panel: Add Exclusion Form */}
      <section className="lg:col-span-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-5">
        <div className="space-y-1">
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
            {lang === 'KO' ? '예외 항목 등록' : 'Add Defender Exclusions'}
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
            {lang === 'KO'
              ? '줄바꿈, 쉼표(,), 세미콜론(;)으로 여러 항목을 한 번에 입력할 수 있습니다.'
              : 'Separate multiple paths, extensions, or processes with new lines, commas, or semicolons.'}
          </p>
        </div>

        {/* Mode Segmented Control */}
        <div className="space-y-2">
          <label className="block text-xs font-medium text-slate-600 dark:text-slate-300">
            {lang === 'KO' ? '분류 방식' : 'Classification Mode'}
          </label>
          <div className="grid grid-cols-4 gap-1 p-1 rounded-lg bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
            {(['auto', 'path', 'extension', 'process'] as const).map((m) => {
              const active = inputMode === m;
              const label =
                m === 'auto'
                  ? lang === 'KO'
                    ? '자동'
                    : 'Auto'
                  : m === 'path'
                    ? lang === 'KO'
                      ? '경로'
                      : 'Path'
                    : m === 'extension'
                      ? lang === 'KO'
                        ? '확장자'
                        : 'Ext'
                      : lang === 'KO'
                        ? '프로세스'
                        : 'Process';
              return (
                <button
                  key={m}
                  type="button"
                  onClick={() => {
                    setInputMode(m);
                    setInputError('');
                  }}
                  className={`py-2 px-2 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    active
                      ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 shadow-xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                  }`}
                >
                  {label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Textarea Input */}
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <label
              htmlFor="exclusion-textarea"
              className="text-xs font-medium text-slate-600 dark:text-slate-300"
            >
              {lang === 'KO' ? '제외 대상 입력' : 'Exclusion Entries'}
            </label>
            {rawInput.trim() && (
              <button
                type="button"
                onClick={() => {
                  setRawInput('');
                  setInputError('');
                }}
                className="text-xs text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200 transition-colors cursor-pointer"
              >
                {lang === 'KO' ? '지우기' : 'Clear'}
              </button>
            )}
          </div>

          <textarea
            id="exclusion-textarea"
            rows={5}
            value={rawInput}
            onChange={(e) => {
              setRawInput(e.target.value);
              if (inputError) setInputError('');
            }}
            onKeyDown={(e) => {
              if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
                e.preventDefault();
                handleAddExclusions();
              }
            }}
            placeholder={
              inputMode === 'auto'
                ? lang === 'KO'
                  ? 'C:\\Projects\\MyApp\n.pdb\nnode.exe\n\n* 탐색기 "경로로 복사" 문자열의 따옴표(")도 자동 정리됩니다. (Ctrl+Enter로 바로 등록)'
                  : 'C:\\Projects\\MyApp\n.pdb\nnode.exe\n\n* Quotes from "Copy as path" are stripped automatically. (Ctrl+Enter to submit)'
                : inputMode === 'path'
                  ? 'C:\\Projects\\Workspace\nD:\\Builds\\App.exe'
                  : inputMode === 'extension'
                    ? '.pdb\n.tmp\n.vhdx'
                    : 'node.exe\nmsbuild.exe'
            }
            className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3.5 py-2.5 text-xs font-mono text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:border-emerald-600 dark:focus:border-emerald-500 resize-y min-h-[128px] leading-relaxed"
          />

          {(inputMode === 'auto' || inputMode === 'path') && (
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-slate-500 dark:text-slate-400">
              <span>{lang === 'KO' ? '경로 접두사:' : 'Insert prefix:'}</span>
              {['%USERPROFILE%\\', '%LOCALAPPDATA%\\', '%ProgramFiles%\\'].map((prefix) => (
                <button
                  key={prefix}
                  type="button"
                  onClick={() => {
                    setRawInput((prev) => (prev.trim() ? `${prev.trim()}\n${prefix}` : prefix));
                    setInputError('');
                  }}
                  className="font-mono hover:text-emerald-600 dark:hover:text-emerald-400 hover:underline transition-colors cursor-pointer"
                >
                  {prefix}
                </button>
              ))}
            </div>
          )}

          {/* Quick Picker Buttons */}
          <div className="flex flex-wrap gap-2">
            {(inputMode === 'auto' || inputMode === 'path') && (
              <>
                <button
                  type="button"
                  onClick={() => handleBrowse('file')}
                  className="flex-1 min-w-[110px] inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-medium text-slate-700 dark:text-slate-200 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <HardDrive className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400 shrink-0" />
                  <span>{lang === 'KO' ? '파일 선택' : 'Browse File'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleBrowse('folder')}
                  className="flex-1 min-w-[110px] inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-medium text-slate-700 dark:text-slate-200 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Folder className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                  <span>{lang === 'KO' ? '폴더 선택' : 'Browse Folder'}</span>
                </button>
              </>
            )}
            {(inputMode === 'auto' || inputMode === 'process') && (
              <>
                <button
                  type="button"
                  onClick={() => handleBrowse('exe')}
                  className="flex-1 min-w-[130px] inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-medium text-slate-700 dark:text-slate-200 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Terminal className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400 shrink-0" />
                  <span>{lang === 'KO' ? '실행 파일(.exe) 선택' : 'Select .exe'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setProcessPickerOpen(true)}
                  className="flex-1 min-w-[140px] inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-medium text-slate-700 dark:text-slate-200 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Cpu className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                  <span>{lang === 'KO' ? '현재 프로세스 불러오기' : 'Running Processes'}</span>
                </button>
              </>
            )}
          </div>
        </div>

        {/* Live Smart Classification Preview */}
        {classification.totalCount > 0 && (
          <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/70 p-3.5 space-y-2 text-xs">
            <div className="flex items-center justify-between text-slate-700 dark:text-slate-200 font-medium">
              <span>{lang === 'KO' ? '감지된 등록 요약' : 'Classification Preview'}</span>
              <span className="font-mono tabular-nums text-emerald-700 dark:text-emerald-400">
                {lang === 'KO'
                  ? `신규 ${classification.newCount}건 / 총 ${classification.totalCount}건`
                  : `${classification.newCount} new / ${classification.totalCount} total`}
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-slate-500 dark:text-slate-400 font-mono tabular-nums">
              <span>
                {lang === 'KO' ? '경로' : 'Paths'}: {classification.paths.length}
              </span>
              <span aria-hidden="true">·</span>
              <span>
                {lang === 'KO' ? '확장자' : 'Extensions'}: {classification.extensions.length}
              </span>
              <span aria-hidden="true">·</span>
              <span>
                {lang === 'KO' ? '프로세스' : 'Processes'}: {classification.processes.length}
              </span>
            </div>
            {classification.duplicates.length > 0 && (
              <p className="text-amber-700 dark:text-amber-400">
                {lang === 'KO'
                  ? `중복 제외됨 (${classification.duplicates.length}건): ${classification.duplicates.slice(0, 2).join(', ')}${classification.duplicates.length > 2 ? ' 외' : ''}`
                  : `Already registered (${classification.duplicates.length}): ${classification.duplicates.slice(0, 2).join(', ')}${classification.duplicates.length > 2 ? '…' : ''}`}
              </p>
            )}
          </div>
        )}

        {inputError && (
          <p className="text-xs font-medium text-rose-600 dark:text-rose-400" role="alert">
            {inputError}
          </p>
        )}

        <button
          type="button"
          onClick={handleAddExclusions}
          disabled={Boolean(busyAction)}
          className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:opacity-60 text-white text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          {busyAction === 'add' ? (
            <Loader2 className="w-4 h-4 shrink-0 animate-spin" />
          ) : (
            <Plus className="w-4 h-4 shrink-0" />
          )}
          <span>
            {busyAction === 'add'
              ? lang === 'KO'
                ? '등록 처리 중...'
                : 'Registering...'
              : classification.newCount > 0
                ? lang === 'KO'
                  ? `예외 ${classification.newCount}건 등록`
                  : `Add ${classification.newCount} Exclusion${classification.newCount > 1 ? 's' : ''}`
                : lang === 'KO'
                  ? '디펜더 예외 추가'
                  : 'Add Exclusions'}
          </span>
        </button>
      </section>

      {/* Right Panel: Active Exclusions List */}
      <section className="lg:col-span-7 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex flex-col min-h-[460px] max-h-[680px]">
        {/* Header & Filters */}
        <div className="p-4 border-b border-slate-200 dark:border-slate-800 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-baseline gap-2.5">
              <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                {lang === 'KO' ? '등록된 예외 목록' : 'Active Exclusions'}
              </h2>
              <span className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
                {totalCount} {lang === 'KO' ? '건' : 'entries'}
              </span>
            </div>

            <div className="flex items-center gap-2">
              {selectedIds.size > 0 && (
                <button
                  type="button"
                  onClick={() => setConfirmState({ open: true, mode: 'selected' })}
                  disabled={Boolean(busyAction)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-500 disabled:opacity-60 text-white text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {busyAction === 'bulk_remove' ? (
                    <Loader2 className="w-3.5 h-3.5 shrink-0 animate-spin" />
                  ) : (
                    <Trash2 className="w-3.5 h-3.5 shrink-0" />
                  )}
                  <span className="font-mono tabular-nums">
                    {busyAction === 'bulk_remove'
                      ? lang === 'KO'
                        ? '삭제 중...'
                        : 'Removing...'
                      : lang === 'KO'
                        ? `선택 삭제 (${selectedIds.size})`
                        : `Remove (${selectedIds.size})`}
                  </span>
                </button>
              )}

              {totalCount > 0 && (
                <button
                  type="button"
                  onClick={() => setConfirmState({ open: true, mode: 'all' })}
                  disabled={Boolean(busyAction)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:border-rose-300 dark:hover:border-rose-800 disabled:opacity-50 text-slate-600 dark:text-slate-300 hover:text-rose-600 dark:hover:text-rose-400 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {busyAction === 'clear_all' && <Loader2 className="w-3.5 h-3.5 shrink-0 animate-spin" />}
                  <span>
                    {busyAction === 'clear_all'
                      ? lang === 'KO'
                        ? '초기화 중...'
                        : 'Clearing...'
                      : lang === 'KO'
                        ? '전체 비우기'
                        : 'Clear All'}
                  </span>
                </button>
              )}
            </div>
          </div>

          <div className="flex flex-col sm:flex-row gap-2.5">
            {/* Search Input */}
            <div className="relative flex-1">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={
                  lang === 'KO'
                    ? '경로, 확장자, 프로세스 검색...'
                    : 'Search paths, extensions, processes...'
                }
                className="w-full pl-9 pr-8 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-emerald-600 dark:focus:border-emerald-500"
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

            {/* Type Filter Tabs */}
            <div className="flex items-center gap-1 p-1 rounded-lg bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 shrink-0">
              {(
                [
                  { id: 'all', label: lang === 'KO' ? '전체' : 'All', count: totalCount },
                  { id: 'path', label: lang === 'KO' ? '경로' : 'Paths', count: exclusions.paths.length },
                  {
                    id: 'extension',
                    label: lang === 'KO' ? '확장자' : 'Ext',
                    count: exclusions.extensions.length
                  },
                  {
                    id: 'process',
                    label: lang === 'KO' ? '프로세스' : 'Proc',
                    count: exclusions.processes.length
                  }
                ] as const
              ).map((tab) => {
                const active = filterType === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setFilterType(tab.id)}
                    className={`px-2.5 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      active
                        ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 shadow-xs'
                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                    }`}
                  >
                    {tab.label}{' '}
                    <span className="font-mono tabular-nums text-[11px] opacity-75">
                      {tab.count}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {listError && (
            <div
              role="alert"
              className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg border border-rose-200 dark:border-rose-900 bg-rose-50 dark:bg-rose-950/40 text-xs text-rose-700 dark:text-rose-300"
            >
              <span className="truncate">{listError}</span>
              <button
                type="button"
                onClick={() => setListError('')}
                className="shrink-0 text-rose-500 hover:text-rose-700 dark:hover:text-rose-200 cursor-pointer"
                aria-label="Dismiss error"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}
        </div>

        {/* Table Header */}
        {filteredRows.length > 0 && (
          <div className="grid grid-cols-12 items-center px-4 py-2 border-b border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-950/50 text-[11px] font-medium text-slate-500 dark:text-slate-400">
            <div className="col-span-1 flex items-center">
              <input
                type="checkbox"
                checked={allFilteredSelected}
                onChange={toggleSelectAllFiltered}
                aria-label={lang === 'KO' ? '전체 선택' : 'Select all visible'}
                className="w-3.5 h-3.5 rounded border-slate-300 dark:border-slate-700 accent-emerald-600 cursor-pointer"
              />
            </div>
            <div className="col-span-3 sm:col-span-2">
              {lang === 'KO' ? '유형' : 'Type'}
            </div>
            <div className="col-span-6 sm:col-span-7">
              {lang === 'KO' ? '제외 대상 값' : 'Exclusion Value'}
            </div>
            <div className="col-span-2 text-right">
              {lang === 'KO' ? '작업' : 'Actions'}
            </div>
          </div>
        )}

        {/* Table Body */}
        <div className="flex-1 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800/80">
          {loadingExclusions && totalCount === 0 ? (
            <div className="p-5 space-y-3">
              {[1, 2, 3, 4].map((idx) => (
                <div
                  key={idx}
                  className="h-10 rounded-lg bg-slate-100 dark:bg-slate-800/50 animate-pulse"
                />
              ))}
            </div>
          ) : filteredRows.length === 0 ? (
            <div className="h-full min-h-[280px] flex flex-col items-center justify-center p-8 text-center space-y-2.5">
              <Shield className="w-8 h-8 text-slate-300 dark:text-slate-600" />
              <p className="text-sm font-medium text-slate-700 dark:text-slate-300">
                {searchQuery || filterType !== 'all'
                  ? lang === 'KO'
                    ? '조건에 맞는 예외 항목이 없습니다'
                    : 'No matching exclusions found'
                  : lang === 'KO'
                    ? '등록된 윈도우 디펜더 예외가 없습니다'
                    : 'No active Windows Defender exclusions'}
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400 max-w-sm">
                {searchQuery || filterType !== 'all'
                  ? lang === 'KO'
                    ? '검색어를 지우거나 전체 필터로 전환해 보세요.'
                    : 'Clear your search query or switch back to All.'
                  : lang === 'KO'
                    ? '좌측 입력창에서 경로·확장자·프로세스를 등록하거나 프리셋 탭에서 개발자 도구를 한 번에 추가하세요.'
                    : 'Add paths, extensions, or processes on the left, or apply a preset from the Presets view.'}
              </p>
              {(searchQuery || filterType !== 'all') && (
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery('');
                    setFilterType('all');
                  }}
                  className="mt-1 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                >
                  {lang === 'KO' ? '필터 초기화' : 'Reset Filters'}
                </button>
              )}
            </div>
          ) : (
            filteredRows.map((row) => {
              const checked = selectedIds.has(row.id);
              const isRemoving = busyAction === `remove:${row.id}`;
              return (
                <div
                  key={row.id}
                  className={`grid grid-cols-12 items-center px-4 py-2.5 text-xs transition-colors ${
                    isRemoving
                      ? 'bg-rose-50/70 dark:bg-rose-950/30 opacity-65'
                      : checked
                        ? 'bg-emerald-50/70 dark:bg-emerald-950/20'
                        : 'hover:bg-slate-50 dark:hover:bg-slate-800/40'
                  }`}
                >
                  <div className="col-span-1 flex items-center">
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleSelectRow(row.id)}
                      aria-label={row.value}
                      className="w-3.5 h-3.5 rounded border-slate-300 dark:border-slate-700 accent-emerald-600 cursor-pointer"
                    />
                  </div>
                  <div className="col-span-3 sm:col-span-2 flex items-center gap-1.5 text-slate-600 dark:text-slate-300 font-medium whitespace-nowrap">
                    {typeIcon(row.type)}
                    <span>{typeLabel(row.type)}</span>
                  </div>
                  <div
                    className="col-span-6 sm:col-span-7 font-mono text-slate-900 dark:text-slate-100 truncate pr-3"
                    title={row.value}
                  >
                    {row.value}
                  </div>
                  <div className="col-span-2 flex items-center justify-end gap-1">
                    <button
                      type="button"
                      onClick={() => handleCopyValue(row)}
                      title={lang === 'KO' ? '복사' : 'Copy'}
                      className="p-1.5 rounded-md text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                    >
                      {copiedId === row.id ? (
                        <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                      ) : (
                        <Copy className="w-3.5 h-3.5" />
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleRemoveSingle(row)}
                      disabled={Boolean(busyAction)}
                      title={lang === 'KO' ? '예외 제거' : 'Remove exclusion'}
                      className="p-1.5 rounded-md text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors disabled:opacity-50 cursor-pointer"
                    >
                      {isRemoving ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin text-rose-600 dark:text-rose-400" />
                      ) : (
                        <Trash2 className="w-3.5 h-3.5" />
                      )}
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </section>

      <ConfirmModal
        open={confirmState.open}
        title={
          confirmState.mode === 'all'
            ? lang === 'KO'
              ? '모든 디펜더 예외를 삭제할까요?'
              : 'Clear All Defender Exclusions?'
            : lang === 'KO'
              ? `선택한 ${selectedIds.size}개 항목을 삭제할까요?`
              : `Remove ${selectedIds.size} Selected Exclusions?`
        }
        description={
          confirmState.mode === 'all'
            ? lang === 'KO'
              ? `현재 등록된 ${totalCount}개의 경로, 확장자, 프로세스 예외가 모두 Windows Defender에서 제거됩니다. 필요한 경우 먼저 내보내기로 백업하세요.`
              : `All ${totalCount} registered path, extension, and process exclusions will be removed from Windows Defender. Export a backup first if needed.`
            : lang === 'KO'
              ? '선택한 예외 항목들이 Windows Defender 검사 제외 목록에서 즉시 제거됩니다.'
              : 'The selected entries will be removed from your Windows Defender exclusion list immediately.'
        }
        confirmLabel={lang === 'KO' ? '삭제 실행' : 'Remove'}
        cancelLabel={lang === 'KO' ? '취소' : 'Cancel'}
        onConfirm={executeConfirmedDelete}
        onCancel={() => setConfirmState({ open: false, mode: 'selected' })}
      />

      <ProcessPickerModal
        open={processPickerOpen}
        lang={lang}
        existingProcesses={exclusions.processes}
        pendingInputTokens={pendingInputTokens}
        onAddProcesses={handleInsertRunningProcesses}
        onClose={() => setProcessPickerOpen(false)}
      />
    </div>
  );
};
