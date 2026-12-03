import { ExclusionPreset } from '@/types';

export const DEFENDER_PRESETS: ExclusionPreset[] = [
  {
    id: 'nodejs-web',
    name: { KO: 'Node.js & 웹 프론트엔드 빌드', EN: 'Node.js & Web Build Toolchain' },
    category: { KO: '웹 개발', EN: 'Web Dev' },
    description: {
      KO: 'npm/pnpm/yarn 패키지 설치 및 Vite·Webpack 번들링 시 디펜더 실시간 검사로 인한 I/O 지연을 줄입니다.',
      EN: 'Reduces Defender real-time I/O overhead during npm/pnpm installs and Vite or Webpack builds.'
    },
    paths: ['%USERPROFILE%\\AppData\\Local\\npm-cache', '%USERPROFILE%\\.pnpm-store'],
    extensions: ['.map', '.tsbuildinfo'],
    processes: ['node.exe', 'esbuild.exe', 'vite.exe', 'bun.exe']
  },
  {
    id: 'dotnet-cpp',
    name: { KO: 'Visual Studio / .NET / C++ 컴파일러', EN: 'Visual Studio / .NET / C++ Build' },
    category: { KO: '네이티브 개발', EN: 'Native Dev' },
    description: {
      KO: 'MSBuild, MSVC, .NET 컴파일 중 생성되는 중간 심볼(.pdb, .obj) 및 링커 작업을 가속합니다.',
      EN: 'Accelerates MSBuild, MSVC, and .NET compilation by excluding symbol files and linker binaries.'
    },
    paths: ['C:\\ProgramData\\Microsoft\\VisualStudio\\Packages'],
    extensions: ['.pdb', '.obj', '.ilk', '.pch', '.idb'],
    processes: ['msbuild.exe', 'cl.exe', 'link.exe', 'devenv.exe', 'dotnet.exe']
  },
  {
    id: 'ides',
    name: { KO: 'VS Code & JetBrains IDE', EN: 'VS Code & JetBrains IDEs' },
    category: { KO: '에디터 / IDE', EN: 'Editors & IDEs' },
    description: {
      KO: '대규모 프로젝트 인덱싱 및 언어 서버(LSP) 응답 속도를 개선하기 위한 에디터 프로세스 예외입니다.',
      EN: 'Improves project indexing and language server responsiveness across major code editors.'
    },
    paths: ['%USERPROFILE%\\.vscode\\extensions'],
    extensions: [],
    processes: ['Code.exe', 'idea64.exe', 'webstorm64.exe', 'pycharm64.exe', 'clion64.exe']
  },
  {
    id: 'python-ml',
    name: { KO: 'Python / Conda / 로컬 AI 모델', EN: 'Python / Conda / Local ML' },
    category: { KO: '데이터 / AI', EN: 'Python & ML' },
    description: {
      KO: '가상환경(.venv) 패키지 로딩과 대용량 가중치 파일(.safetensors, .gguf) 검사 병목을 방지합니다.',
      EN: 'Prevents scan stalls when loading Python virtual environments and large model weights.'
    },
    paths: ['%USERPROFILE%\\.cache\\huggingface'],
    extensions: ['.whl', '.safetensors', '.gguf', '.pt'],
    processes: ['python.exe', 'pythonw.exe', 'conda.exe', 'uv.exe']
  },
  {
    id: 'rust-go',
    name: { KO: 'Rust (Cargo) & Go 툴체인', EN: 'Rust (Cargo) & Go Toolchains' },
    category: { KO: '시스템 언어', EN: 'Systems Dev' },
    description: {
      KO: 'Cargo 증분 빌드 및 Go 모듈 캐시 컴파일 시 발생하는 잦은 임시 바이너리 생성 오탐을 차단합니다.',
      EN: 'Avoids false positives and scan slowdowns on incremental Cargo and Go binary builds.'
    },
    paths: ['%USERPROFILE%\\.cargo', '%USERPROFILE%\\go\\pkg'],
    extensions: ['.rlib', '.rmeta'],
    processes: ['cargo.exe', 'rustc.exe', 'rust-analyzer.exe', 'go.exe']
  },
  {
    id: 'vm-containers',
    name: { KO: 'WSL2 / Docker / 가상 머신 디스크', EN: 'WSL2 / Docker / VM Disks' },
    category: { KO: '가상화', EN: 'Virtualization' },
    description: {
      KO: 'WSL2, Hyper-V, VMware 등의 대용량 가상 디스크 이미지 I/O 성능 저하를 예방합니다.',
      EN: 'Prevents I/O throttling on large virtual disk images used by WSL2, Docker, and VMs.'
    },
    paths: ['%LOCALAPPDATA%\\Docker\\wsl'],
    extensions: ['.vhdx', '.vhd', '.vmdk', '.vdi'],
    processes: ['vmmem', 'vmwp.exe', 'dockerd.exe']
  }
];
