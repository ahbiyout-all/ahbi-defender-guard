import { create } from 'zustand';
import {
  ActiveView,
  ActivityLogItem,
  DefenderExclusions,
  DefenderStatus,
  Language,
  ThemeMode
} from '@/types';
import { safeStorage } from '@/utils/safeStorage';

export interface ActiveOperation {
  key: string;
  label: { KO: string; EN: string };
  tone?: 'emerald' | 'rose' | 'amber' | 'sky';
}

interface AppState {
  lang: Language;
  setLang: (lang: Language) => void;
  themeMode: ThemeMode;
  setThemeMode: (mode: ThemeMode) => void;
  toggleThemeMode: () => void;
  activeView: ActiveView;
  setActiveView: (view: ActiveView) => void;
  isAdmin: boolean | null;
  setIsAdmin: (isAdmin: boolean | null) => void;
  exclusions: DefenderExclusions;
  setExclusions: (exclusions: DefenderExclusions) => void;
  defenderStatus: DefenderStatus | null;
  setDefenderStatus: (status: DefenderStatus | null) => void;
  loadingExclusions: boolean;
  setLoadingExclusions: (loading: boolean) => void;
  busyAction: string | null;
  setBusyAction: (action: string | null) => void;
  activeOperation: ActiveOperation | null;
  setActiveOperation: (operation: ActiveOperation | null) => void;
  clearActiveOperation: (key: string) => void;
  defenderControlModalOpen: boolean;
  setDefenderControlModalOpen: (open: boolean) => void;
  lastSecurityWindowOpenedAt: number;
  markSecurityWindowOpened: () => void;
  lastStatusSyncAt: number;
  markStatusSyncedNow: () => void;
  activityLogs: ActivityLogItem[];
  addActivityLog: (entry: Omit<ActivityLogItem, 'id' | 'timestamp'>) => void;
  clearActivityLogs: () => void;
}

const LOGS_STORAGE_KEY = 'defender_exclusion_activity_logs';

function loadInitialLang(): Language {
  const saved = safeStorage.getItem('defender_lang');
  return saved === 'EN' ? 'EN' : 'KO';
}

function loadInitialTheme(): ThemeMode {
  const saved = safeStorage.getItem('defender_theme');
  return saved === 'light' ? 'light' : 'dark';
}

function loadInitialLogs(): ActivityLogItem[] {
  const raw = safeStorage.getItem(LOGS_STORAGE_KEY);
  if (raw) {
    try {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed;
    } catch {
      // ignore
    }
  }
  return [];
}

export const useAppStore = create<AppState>((set) => ({
  lang: loadInitialLang(),
  setLang: (lang) => {
    safeStorage.setItem('defender_lang', lang);
    set({ lang });
  },
  themeMode: loadInitialTheme(),
  setThemeMode: (themeMode) => {
    safeStorage.setItem('defender_theme', themeMode);
    if (typeof document !== 'undefined') {
      document.documentElement.classList.toggle('dark', themeMode === 'dark');
    }
    set({ themeMode });
  },
  toggleThemeMode: () =>
    set((state) => {
      const next: ThemeMode = state.themeMode === 'dark' ? 'light' : 'dark';
      safeStorage.setItem('defender_theme', next);
      if (typeof document !== 'undefined') {
        document.documentElement.classList.toggle('dark', next === 'dark');
      }
      return { themeMode: next };
    }),
  activeView: 'exclusions',
  setActiveView: (activeView) => set({ activeView }),
  isAdmin: null,
  setIsAdmin: (isAdmin) => set({ isAdmin }),
  exclusions: { paths: [], extensions: [], processes: [] },
  setExclusions: (exclusions) => set({ exclusions }),
  defenderStatus: null,
  setDefenderStatus: (defenderStatus) => set({ defenderStatus }),
  loadingExclusions: false,
  setLoadingExclusions: (loadingExclusions) => set({ loadingExclusions }),
  busyAction: null,
  setBusyAction: (busyAction) => set({ busyAction }),
  activeOperation: null,
  setActiveOperation: (activeOperation) => set({ activeOperation }),
  clearActiveOperation: (key) =>
    set((state) => (state.activeOperation?.key === key ? { activeOperation: null } : state)),
  defenderControlModalOpen: false,
  setDefenderControlModalOpen: (defenderControlModalOpen) => set({ defenderControlModalOpen }),
  lastSecurityWindowOpenedAt: 0,
  markSecurityWindowOpened: () => set({ lastSecurityWindowOpenedAt: Date.now() }),
  lastStatusSyncAt: 0,
  markStatusSyncedNow: () => set({ lastStatusSyncAt: Date.now() }),
  activityLogs: loadInitialLogs(),
  addActivityLog: (entry) =>
    set((state) => {
      const item: ActivityLogItem = {
        ...entry,
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        timestamp: new Date().toLocaleTimeString([], { hour12: false })
      };
      const updated = [item, ...state.activityLogs].slice(0, 100);
      safeStorage.setItem(LOGS_STORAGE_KEY, JSON.stringify(updated));
      return { activityLogs: updated };
    }),
  clearActivityLogs: () => {
    safeStorage.removeItem(LOGS_STORAGE_KEY);
    set({ activityLogs: [] });
  }
}));
