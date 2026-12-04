import { useAppStore } from '@/store/useAppStore';

const escapeHtml = (str: string): string => {
  if (!str) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
};

let previousFocus: HTMLElement | null = null;
let keydownCleanup: (() => void) | null = null;

export const WinpeDialog = {
  _cleanup: () => {
    if (keydownCleanup) {
      keydownCleanup();
      keydownCleanup = null;
    }
    const existing = document.getElementById('app-dialog-root');
    if (existing) existing.remove();
    if (previousFocus && typeof previousFocus.focus === 'function') {
      try {
        previousFocus.focus();
      } catch {
        // ignore focus restore failure
      }
    }
    previousFocus = null;
  },

  _init: (): HTMLDivElement => {
    WinpeDialog._cleanup();
    previousFocus = document.activeElement as HTMLElement | null;
    const root = document.createElement('div');
    root.id = 'app-dialog-root';
    root.className = 'fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/65 backdrop-blur-xs font-sans';
    return root;
  },

  explorer: async (options: {
    title?: string;
    defaultPath?: string;
    properties?: string[];
    filters?: { name: string; extensions: string[] }[];
    isSave?: boolean;
  }): Promise<{ canceled: boolean; filePath?: string; filePaths?: string[] }> => {
    return new Promise((resolve) => {
      const lang = useAppStore.getState().lang;
      const isDirectoryOnly = options.properties?.includes('openDirectory') || false;
      const isSaveMode = options.isSave || false;
      const title =
        options.title ||
        (isDirectoryOnly
          ? lang === 'KO'
            ? '폴더 선택'
            : 'Select Folder'
          : isSaveMode
            ? lang === 'KO'
              ? '다른 이름으로 저장'
              : 'Save As'
            : lang === 'KO'
              ? '파일 선택'
              : 'Open File');

      const mockFs: Record<string, { name: string; type: 'dir' | 'file'; size?: string }[]> = {
        'C:': [
          { name: 'Program Files', type: 'dir' },
          { name: 'Projects', type: 'dir' },
          { name: 'Users', type: 'dir' },
          { name: 'Windows', type: 'dir' }
        ],
        'C:\\Program Files': [
          { name: 'nodejs', type: 'dir' },
          { name: 'Microsoft Visual Studio', type: 'dir' },
          { name: 'Docker', type: 'dir' }
        ],
        'C:\\Program Files\\nodejs': [
          { name: 'node.exe', type: 'file', size: '68.4 MB' },
          { name: 'npm.cmd', type: 'file', size: '1 KB' }
        ],
        'C:\\Projects': [
          { name: 'Workspace', type: 'dir' },
          { name: 'build-cache', type: 'dir' }
        ],
        'C:\\Users': [{ name: 'Developer', type: 'dir' }],
        'C:\\Users\\Developer': [
          { name: 'Desktop', type: 'dir' },
          { name: 'Documents', type: 'dir' },
          { name: 'Downloads', type: 'dir' },
          { name: 'AppData', type: 'dir' }
        ],
        'C:\\Users\\Developer\\Desktop': [{ name: 'AppLauncher.exe', type: 'file', size: '4.2 MB' }],
        'C:\\Users\\Developer\\Documents': [{ name: 'exclusions.txt', type: 'file', size: '2 KB' }],
        'C:\\Users\\Developer\\Downloads': [{ name: 'toolchain-installer.exe', type: 'file', size: '84.0 MB' }],
        'C:\\Windows': [
          { name: 'System32', type: 'dir' },
          { name: 'explorer.exe', type: 'file', size: '2.4 MB' }
        ],
        'C:\\Windows\\System32': [
          { name: 'cmd.exe', type: 'file', size: '280 KB' },
          { name: 'WindowsPowerShell', type: 'dir' }
        ],
        'D:': [
          { name: 'Tools', type: 'dir' },
          { name: 'Games', type: 'dir' },
          { name: 'VMs', type: 'dir' }
        ],
        'D:\\Tools': [
          { name: 'Portable', type: 'dir' },
          { name: 'dev-agent.exe', type: 'file', size: '12.1 MB' }
        ]
      };

      let currentPath = options.defaultPath?.replace(/\\+$/, '') || 'C:\\Projects';
      let selectedItemName = '';

      const root = WinpeDialog._init();

      const closeWithCancel = () => {
        WinpeDialog._cleanup();
        resolve({ canceled: true, filePaths: [] });
      };

      const onWindowKeyDown = (e: KeyboardEvent) => {
        if (e.key === 'Escape') {
          e.preventDefault();
          closeWithCancel();
        }
      };
      window.addEventListener('keydown', onWindowKeyDown);
      keydownCleanup = () => window.removeEventListener('keydown', onWindowKeyDown);

      const submitSelection = () => {
        if (isDirectoryOnly) {
          WinpeDialog._cleanup();
          resolve({ canceled: false, filePath: currentPath, filePaths: [currentPath] });
          return;
        }
        if (!selectedItemName.trim()) return;
        const fullPath = currentPath.endsWith('\\')
          ? `${currentPath}${selectedItemName.trim()}`
          : `${currentPath}\\${selectedItemName.trim()}`;
        WinpeDialog._cleanup();
        resolve({ canceled: false, filePath: fullPath, filePaths: [fullPath] });
      };

      const navigateTo = (target: string) => {
        const cleaned = target.trim().replace(/\\+$/, '');
        if (!cleaned) return;
        currentPath = cleaned;
        selectedItemName = '';
        render();
      };

      const render = () => {
        let items = mockFs[currentPath] || [];
        if (!isDirectoryOnly && options.filters && options.filters.length > 0) {
          const exts = options.filters.flatMap((f) => f.extensions.map((e) => e.toLowerCase().replace(/^\./, '')));
          if (exts.length > 0) {
            items = items.filter((item) => {
              if (item.type === 'dir') return true;
              const ext = item.name.split('.').pop()?.toLowerCase() || '';
              return exts.includes(ext);
            });
          }
        }

        const isDriveRoot = !currentPath.includes('\\');

        root.innerHTML = `
          <div role="dialog" aria-modal="true" class="w-full max-w-2xl h-[440px] rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-2xl overflow-hidden flex flex-col">
            <div class="px-5 py-3.5 bg-slate-50 dark:bg-slate-950 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
              <span class="text-sm font-semibold">${escapeHtml(title)}</span>
              <button id="explorer-close" class="text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white px-2 py-1 rounded text-xs cursor-pointer">✕</button>
            </div>
            <div class="p-2.5 bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 flex items-center gap-2 text-xs">
              <button id="explorer-up" ${isDriveRoot ? 'disabled' : ''} class="px-2.5 py-1.5 rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 disabled:opacity-40 text-slate-700 dark:text-slate-200 cursor-pointer">${lang === 'KO' ? '상위' : 'Up'}</button>
              <input id="explorer-address" type="text" value="${escapeHtml(currentPath)}" class="flex-1 px-3 py-1.5 rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-mono text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:border-emerald-600 dark:focus:border-emerald-500" />
              <button id="explorer-go" class="px-3 py-1.5 rounded-md bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 cursor-pointer">${lang === 'KO' ? '이동' : 'Go'}</button>
            </div>
            <div class="flex-1 flex min-h-0">
              <div class="w-40 border-r border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 p-2 space-y-1 text-xs">
                <button data-path="C:" class="explorer-link w-full text-left px-2.5 py-1.5 rounded-md hover:bg-slate-200/70 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300 cursor-pointer">C:\\</button>
                <button data-path="C:\\Projects" class="explorer-link w-full text-left px-2.5 py-1.5 rounded-md hover:bg-slate-200/70 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300 cursor-pointer">C:\\Projects</button>
                <button data-path="C:\\Program Files" class="explorer-link w-full text-left px-2.5 py-1.5 rounded-md hover:bg-slate-200/70 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300 cursor-pointer">Program Files</button>
                <button data-path="C:\\Users\\Developer" class="explorer-link w-full text-left px-2.5 py-1.5 rounded-md hover:bg-slate-200/70 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300 cursor-pointer">Developer</button>
                <button data-path="D:" class="explorer-link w-full text-left px-2.5 py-1.5 rounded-md hover:bg-slate-200/70 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300 cursor-pointer">D:\\</button>
                <button data-path="D:\\Tools" class="explorer-link w-full text-left px-2.5 py-1.5 rounded-md hover:bg-slate-200/70 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300 cursor-pointer">D:\\Tools</button>
              </div>
              <div class="flex-1 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800/60 bg-white dark:bg-slate-950/30">
                ${
                  items.length === 0
                    ? `<div class="p-8 text-center text-xs text-slate-500">${lang === 'KO' ? '항목이 없습니다. 상단 경로를 직접 입력할 수도 있습니다.' : 'Empty directory. You can type a custom path above.'}</div>`
                    : items
                        .map((item) => {
                          const selected = selectedItemName === item.name;
                          return `
                            <div data-name="${escapeHtml(item.name)}" data-type="${item.type}" class="explorer-row flex items-center justify-between px-4 py-2 text-xs cursor-pointer ${
                              selected ? 'bg-emerald-50 dark:bg-emerald-600/20 text-emerald-700 dark:text-emerald-300 font-medium' : 'hover:bg-slate-50 dark:hover:bg-slate-800/60 text-slate-700 dark:text-slate-200'
                            }">
                              <span class="font-mono truncate">${item.type === 'dir' ? '[DIR] ' : ''}${escapeHtml(item.name)}</span>
                              <span class="font-mono tabular-nums text-[11px] text-slate-500">${item.size ? escapeHtml(item.size) : ''}</span>
                            </div>
                          `;
                        })
                        .join('')
                }
              </div>
            </div>
            <div class="p-3 bg-slate-50 dark:bg-slate-900 border-t border-slate-200 dark:border-slate-800 flex items-center gap-2.5 text-xs">
              <input id="explorer-selected" type="text" value="${escapeHtml(isDirectoryOnly ? currentPath : selectedItemName)}" ${
                isDirectoryOnly ? 'readonly' : ''
              } placeholder="${lang === 'KO' ? '파일명을 입력하거나 목록에서 선택하세요' : 'Select or type filename'}" class="flex-1 px-3 py-1.5 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:border-emerald-600 dark:focus:border-emerald-500" />
              <button id="explorer-cancel" class="px-4 py-1.5 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 cursor-pointer">${lang === 'KO' ? '취소' : 'Cancel'}</button>
              <button id="explorer-submit" class="px-4 py-1.5 rounded-md bg-emerald-600 hover:bg-emerald-500 text-white font-semibold cursor-pointer">${
                isDirectoryOnly ? (lang === 'KO' ? '폴더 선택' : 'Select Folder') : lang === 'KO' ? '선택' : 'Select'
              }</button>
            </div>
          </div>
        `;

        root.querySelector<HTMLButtonElement>('#explorer-close')!.onclick = closeWithCancel;
        root.querySelector<HTMLButtonElement>('#explorer-cancel')!.onclick = closeWithCancel;
        root.querySelector<HTMLButtonElement>('#explorer-submit')!.onclick = submitSelection;

        root.querySelector<HTMLButtonElement>('#explorer-go')!.onclick = () => {
          navigateTo(root.querySelector<HTMLInputElement>('#explorer-address')!.value);
        };

        root.querySelector<HTMLButtonElement>('#explorer-up')!.onclick = () => {
          const idx = currentPath.lastIndexOf('\\');
          if (idx > 0) navigateTo(currentPath.slice(0, idx));
        };

        const addressInput = root.querySelector<HTMLInputElement>('#explorer-address')!;
        addressInput.onkeydown = (e) => {
          if (e.key === 'Enter') {
            navigateTo(addressInput.value);
          }
        };

        const selectedInput = root.querySelector<HTMLInputElement>('#explorer-selected')!;
        if (!isDirectoryOnly) {
          selectedInput.oninput = () => {
            selectedItemName = selectedInput.value;
          };
          selectedInput.onkeydown = (e) => {
            if (e.key === 'Enter') submitSelection();
          };
        }

        root.querySelectorAll('.explorer-link').forEach((el) => {
          (el as HTMLElement).onclick = () => {
            const p = el.getAttribute('data-path');
            if (p) navigateTo(p);
          };
        });

        root.querySelectorAll('.explorer-row').forEach((el) => {
          const name = el.getAttribute('data-name') || '';
          const type = el.getAttribute('data-type') || 'file';
          (el as HTMLElement).onclick = () => {
            selectedItemName = name;
            if (type === 'dir' && isDirectoryOnly) {
              navigateTo(`${currentPath}\\${name}`);
              return;
            }
            render();
          };
          (el as HTMLElement).ondblclick = () => {
            if (type === 'dir') {
              navigateTo(`${currentPath}\\${name}`);
            } else {
              selectedItemName = name;
              submitSelection();
            }
          };
        });
      };

      document.body.appendChild(root);
      render();
    });
  }
};
