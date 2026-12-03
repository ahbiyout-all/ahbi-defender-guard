import { DefenderExclusions, InputMode } from '@/types';

export interface ClassificationResult {
  paths: string[];
  extensions: string[];
  processes: string[];
  totalCount: number;
  duplicates: string[];
  newCount: number;
}

const COMMON_EXTENSIONS = new Set([
  'tmp', 'temp', 'log', 'bin', 'cfg', 'ini', 'db', 'sqlite', 'zip', 'rar', '7z',
  'tar', 'gz', 'iso', 'pdb', 'obj', 'ilk', 'pch', 'map', 'whl', 'gguf', 'safetensors',
  'vhdx', 'vhd', 'vmdk', 'vdi', 'rlib', 'rmeta', 'bak', 'cache', 'lock'
]);

const EXECUTABLE_EXTENSIONS = /\.(exe|dll|sys|bat|cmd|com|ps1|msi|scr)$/i;

/**
 * Strips wrapping quotes from Windows Explorer "Copy as path" entries.
 */
function stripQuotes(value: string): string {
  const trimmed = value.trim();
  if (
    (trimmed.startsWith('"') && trimmed.endsWith('"')) ||
    (trimmed.startsWith("'") && trimmed.endsWith("'"))
  ) {
    return trimmed.slice(1, -1).trim();
  }
  return trimmed;
}

/**
 * Normalizes file extension tokens (e.g. "*.pdb", ".pdb", "pdb" -> ".pdb").
 */
function normalizeExtension(ext: string): string {
  let clean = ext.trim().replace(/^\*+/, '');
  if (!clean) return '';
  if (!clean.startsWith('.')) clean = `.${clean}`;
  return clean;
}

/**
 * Adds a value to a case-insensitive deduplicated map (preserves first casing).
 */
function addCaseInsensitive(map: Map<string, string>, value: string): void {
  const trimmed = value.trim();
  if (!trimmed) return;
  const key = trimmed.toLowerCase();
  if (!map.has(key)) {
    map.set(key, trimmed);
  }
}

export function classifyExclusionInput(
  rawInput: string,
  mode: InputMode,
  existing?: DefenderExclusions
): ClassificationResult {
  const tokens = rawInput
    .split(/[\n,;]+/)
    .map(stripQuotes)
    .filter((token) => token.length > 0);

  const pathsMap = new Map<string, string>();
  const extensionsMap = new Map<string, string>();
  const processesMap = new Map<string, string>();

  for (const item of tokens) {
    if (mode === 'path') {
      addCaseInsensitive(pathsMap, item);
      continue;
    }
    if (mode === 'extension') {
      const normalized = normalizeExtension(item);
      if (normalized) addCaseInsensitive(extensionsMap, normalized);
      continue;
    }
    if (mode === 'process') {
      addCaseInsensitive(processesMap, item);
      continue;
    }

    // Auto (Mixed) intelligent classification
    if (
      item.includes('\\') ||
      item.includes('/') ||
      /^[a-zA-Z]:/.test(item) ||
      item.startsWith('%')
    ) {
      addCaseInsensitive(pathsMap, item);
    } else if (/^\*\.[a-zA-Z0-9_-]+$/.test(item)) {
      // Wildcard extension syntax like *.pdb, *.log, *.exe -> .pdb, .log, .exe
      const normalized = normalizeExtension(item);
      if (normalized) addCaseInsensitive(extensionsMap, normalized);
    } else if (item.startsWith('.')) {
      const normalized = normalizeExtension(item);
      if (normalized) addCaseInsensitive(extensionsMap, normalized);
    } else if (EXECUTABLE_EXTENSIONS.test(item)) {
      addCaseInsensitive(processesMap, item);
    } else if (item.includes('.')) {
      const parts = item.split('.');
      const last = parts[parts.length - 1].toLowerCase();
      if (['exe', 'dll', 'sys', 'bat', 'cmd', 'com', 'ps1', 'msi', 'scr'].includes(last)) {
        addCaseInsensitive(processesMap, item);
      } else {
        const normalized = normalizeExtension(item);
        if (normalized) addCaseInsensitive(extensionsMap, normalized);
      }
    } else if (COMMON_EXTENSIONS.has(item.toLowerCase())) {
      const normalized = normalizeExtension(item);
      if (normalized) addCaseInsensitive(extensionsMap, normalized);
    } else {
      addCaseInsensitive(processesMap, item);
    }
  }

  const paths = Array.from(pathsMap.values());
  const extensions = Array.from(extensionsMap.values());
  const processes = Array.from(processesMap.values());

  const duplicates: string[] = [];
  if (existing) {
    const existingPathsLower = new Set(existing.paths.map((p) => p.toLowerCase()));
    const existingExtsLower = new Set(existing.extensions.map((e) => e.toLowerCase()));
    const existingProcsLower = new Set(existing.processes.map((pr) => pr.toLowerCase()));

    paths.forEach((p) => {
      if (existingPathsLower.has(p.toLowerCase())) duplicates.push(p);
    });
    extensions.forEach((e) => {
      if (existingExtsLower.has(e.toLowerCase())) duplicates.push(e);
    });
    processes.forEach((pr) => {
      if (existingProcsLower.has(pr.toLowerCase())) duplicates.push(pr);
    });
  }

  const totalCount = paths.length + extensions.length + processes.length;

  return {
    paths,
    extensions,
    processes,
    totalCount,
    duplicates,
    newCount: Math.max(0, totalCount - duplicates.length)
  };
}

export function parseExclusionTxt(text: string): DefenderExclusions {
  const lines = text.split(/\r?\n/);
  let currentSection: 'paths' | 'extensions' | 'processes' | null = null;
  const pathsMap = new Map<string, string>();
  const extensionsMap = new Map<string, string>();
  const processesMap = new Map<string, string>();

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#') || line.startsWith(';')) continue;

    const lower = line.toLowerCase();
    if (lower === '[paths]') {
      currentSection = 'paths';
      continue;
    }
    if (lower === '[extensions]') {
      currentSection = 'extensions';
      continue;
    }
    if (lower === '[processes]') {
      currentSection = 'processes';
      continue;
    }

    const kvMatch = line.match(/^(path|extension|ext|process|proc)\s*=\s*(.+)$/i);
    if (kvMatch) {
      const key = kvMatch[1].toLowerCase();
      const val = stripQuotes(kvMatch[2]);
      if (val) {
        if (key === 'path') addCaseInsensitive(pathsMap, val);
        else if (key === 'extension' || key === 'ext') addCaseInsensitive(extensionsMap, normalizeExtension(val));
        else if (key === 'process' || key === 'proc') addCaseInsensitive(processesMap, val);
      }
      continue;
    }

    const cleaned = stripQuotes(line);
    if (currentSection === 'paths') {
      addCaseInsensitive(pathsMap, cleaned);
    } else if (currentSection === 'extensions') {
      addCaseInsensitive(extensionsMap, normalizeExtension(cleaned));
    } else if (currentSection === 'processes') {
      addCaseInsensitive(processesMap, cleaned);
    } else {
      const classified = classifyExclusionInput(cleaned, 'auto');
      classified.paths.forEach((p) => addCaseInsensitive(pathsMap, p));
      classified.extensions.forEach((e) => addCaseInsensitive(extensionsMap, e));
      classified.processes.forEach((pr) => addCaseInsensitive(processesMap, pr));
    }
  }

  return {
    paths: Array.from(pathsMap.values()),
    extensions: Array.from(extensionsMap.values()),
    processes: Array.from(processesMap.values())
  };
}

export function formatExclusionTxt(exclusions: DefenderExclusions): string {
  const lines: string[] = [
    '# AhBi Defender Guard - Windows Defender Exclusion Export',
    `# Generated: ${new Date().toISOString()}`,
    '',
    '[Paths]',
    ...exclusions.paths,
    '',
    '[Extensions]',
    ...exclusions.extensions,
    '',
    '[Processes]',
    ...exclusions.processes,
    ''
  ];
  return lines.join('\r\n');
}
