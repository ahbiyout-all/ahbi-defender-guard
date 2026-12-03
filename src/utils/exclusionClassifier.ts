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

function normalizeExtension(ext: string): string {
  const clean = ext.trim();
  return clean.startsWith('.') ? clean : `.${clean}`;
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

  const pathsSet = new Set<string>();
  const extensionsSet = new Set<string>();
  const processesSet = new Set<string>();

  for (const item of tokens) {
    if (mode === 'path') {
      pathsSet.add(item);
      continue;
    }
    if (mode === 'extension') {
      extensionsSet.add(normalizeExtension(item));
      continue;
    }
    if (mode === 'process') {
      processesSet.add(item);
      continue;
    }

    // Auto (Mixed) intelligent classification
    if (
      item.includes('\\') ||
      item.includes('/') ||
      /^[a-zA-Z]:/.test(item) ||
      item.startsWith('%')
    ) {
      pathsSet.add(item);
    } else if (item.startsWith('.')) {
      extensionsSet.add(item);
    } else if (EXECUTABLE_EXTENSIONS.test(item)) {
      processesSet.add(item);
    } else if (item.includes('.')) {
      const parts = item.split('.');
      const last = parts[parts.length - 1].toLowerCase();
      if (['exe', 'dll', 'sys', 'bat', 'cmd', 'com', 'ps1', 'msi', 'scr'].includes(last)) {
        processesSet.add(item);
      } else {
        extensionsSet.add(normalizeExtension(item));
      }
    } else if (COMMON_EXTENSIONS.has(item.toLowerCase())) {
      extensionsSet.add(normalizeExtension(item));
    } else {
      processesSet.add(item);
    }
  }

  const paths = Array.from(pathsSet);
  const extensions = Array.from(extensionsSet);
  const processes = Array.from(processesSet);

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
  const paths = new Set<string>();
  const extensions = new Set<string>();
  const processes = new Set<string>();

  for (let rawLine of lines) {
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

    if (line.includes('=') && !line.includes('\\')) {
      const idx = line.indexOf('=');
      const key = line.slice(0, idx).trim().toLowerCase();
      const val = stripQuotes(line.slice(idx + 1));
      if (val) {
        if (key === 'path') paths.add(val);
        else if (key === 'extension' || key === 'ext') extensions.add(normalizeExtension(val));
        else if (key === 'process' || key === 'proc') processes.add(val);
      }
      continue;
    }

    const cleaned = stripQuotes(line);
    if (currentSection === 'paths') {
      paths.add(cleaned);
    } else if (currentSection === 'extensions') {
      extensions.add(normalizeExtension(cleaned));
    } else if (currentSection === 'processes') {
      processes.add(cleaned);
    } else {
      // Unsectioned plain list fallback via auto-classifier
      const classified = classifyExclusionInput(cleaned, 'auto');
      classified.paths.forEach((p) => paths.add(p));
      classified.extensions.forEach((e) => extensions.add(e));
      classified.processes.forEach((pr) => processes.add(pr));
    }
  }

  return {
    paths: Array.from(paths),
    extensions: Array.from(extensions),
    processes: Array.from(processes)
  };
}

export function formatExclusionTxt(exclusions: DefenderExclusions): string {
  const lines: string[] = [
    '# Windows Defender Exclusion Export',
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
