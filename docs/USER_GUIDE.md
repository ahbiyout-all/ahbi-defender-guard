# AhBi Defender Guard 사용자 가이드

**버전**: v1.3.1

---

## 1. 예외 추가 및 자동 분류 방식

- **자동 감지(Auto)**: 여러 줄, 쉼표(`,`), 세미콜론(`;`)으로 구분된 입력을 분석하여 **경로**, **확장자**, **프로세스**로 자동 분류합니다.
  - 경로 예시: `C:\Projects\Workspace`, `%USERPROFILE%\.cargo`, `\\Server\Share`
  - 확장자 예시: `.pdb`, `*.log`, `tmp` (`*.ext` 형식도 `.ext`로 자동 정규화)
  - 프로세스 예시: `node.exe`, `msbuild.exe`
- **수동 지정**: 상단 분류 모드에서 `경로`, `확장자`, `프로세스`를 직접 고정해 등록할 수 있습니다.
- **편의 기능 및 단축키**:
  - Windows 탐색기 "경로로 복사" 문자열의 양끝 따옴표(`"`)는 자동으로 제거됩니다.
  - `Ctrl+Enter`(macOS: `Cmd+Enter`)로 입력창 내용을 즉시 등록할 수 있습니다.
  - `%USERPROFILE%\`, `%LOCALAPPDATA%\`, `%ProgramFiles%\` 접두사 버튼 및 파일·폴더·`.exe` 탐색 버튼을 지원합니다.
  - `자동` 또는 `프로세스` 모드에서 **현재 프로세스 불러오기** 버튼을 누르면 실행 중인 Windows 프로세스 목록을 검색·정렬(이름순/메모리순)하여 다중 선택으로 입력창에 한 번에 추가할 수 있습니다.
  - 대소문자를 구분하지 않고 이미 등록된 항목이나 입력 내 중복 항목은 자동으로 걸러집니다.

---

## 2. 검색, 필터링 및 일괄 관리

- 우측 **등록된 예외 목록**에서 키워드 검색과 유형 탭(`전체`, `경로`, `확장자`, `프로세스`)으로 항목을 즉시 필터링합니다.
- 체크박스로 여러 항목을 선택하여 **선택 삭제**하거나, 확인 모달을 거쳐 **전체 비우기(Clear All)**를 수행할 수 있습니다.
- 작업 실패(예: 관리자 권한 부족, 변조 방지 기능 활성 등) 시 목록 상단에 오류 배너와 **작업 기록** 탭에 원인이 함께 표시됩니다.
- 상단 툴바의 **디펜더 중지/시작**(`Defender Control`) 버튼을 누르면 전용 모달이 열리며, 실시간 보호·동작 모니터링·다운로드 검사(IOAV)·변조 방지(Tamper Protection) 상태를 확인한 뒤 Windows Defender 보호를 일시 중지하거나 다시 시작할 수 있습니다. (중지/시작 시 최대 6초간 실제 엔진 반영을 자동 검증·재시도하며, 반영 지연 또는 정책 잠금 시에도 모달 내 **Windows 보안 설정 열기** 버튼으로 바로 이동할 수 있습니다.)

---

## 3. 추천 프리셋 및 스크립트·백업

- **추천 프리셋 (Presets)**: Node.js/웹, Visual Studio/.NET/C++, VS Code & JetBrains IDE, Python/로컬 AI, Rust & Go, WSL2/Docker/VM 등 6종 개발 워크로드 프리셋에서 미등록 항목만 선별해 일괄 추가할 수 있습니다.
- **스크립트 / 백업 (PowerShell)**:
  - 현재 등록된 모든 예외를 `Add-MpPreference` 기반 `.ps1` 복구 스크립트로 복사하거나 저장합니다.
  - `[Paths]`, `[Extensions]`, `[Processes]` 섹션 형식의 `.txt` 또는 구조화된 `.json` 파일로 OS 저장 창을 통해 내보내고 일괄 가져오기를 실행할 수 있습니다. (가져오기 시 중복 항목은 자동 제외되며, `.json` 파일은 표준 UTF-8로 저장됩니다.)

---

## 4. 설치, 포터블 실행, 무인 설치 및 자동 업데이트

- **설치형 / 포터블 선택 실행**:
  - **설치형(NSIS Setup)**: `AhBi-Defender-Guard-Setup-<version>.exe`(Electron 언팩) 또는 `AhBi-Defender-Guard-Tauri-Setup-<version>.exe`(Tauri 초경량)로 설치합니다.
  - **포터블(Portable)**: 설치 과정 없이 `AhBi-Defender-Guard-Portable-<version>.exe` 또는 `AhBi-Defender-Guard-Tauri-Portable-<version>.exe`를 USB·작업 폴더에서 바로 관리자 권한으로 실행할 수 있습니다.
- **기존 설치 감지**: 설치 프로그램 실행 시 이미 설치된 버전이 있으면 기존 버전 제거 후 재설치, 덮어쓰기, 또는 취소를 선택할 수 있습니다.
- **무인 설치(Silent Install)**: 명령줄에서 `AhBi-Defender-Guard-Setup-<version>.exe /S` (경로 지정 시 `/D=C:\CustomPath`)를 실행합니다.
- **Windows 방화벽**: 설치 및 제거 시 구버전 규칙(`AhBi Defender Guard*`)을 정리하고 `AhBi Defender Guard`와 `AhBi Defender Guard v<version>` 규칙을 자동으로 등록·정리합니다.
- **실시간 자동 업데이트**: 실행 시 및 주기적으로 `AhBiYout-all/ahbi-defender-guard` GitHub Releases에서 새 버전이 감지되면 업데이트 알림 팝업(현재/최신 버전, 릴리스 경로, 변경 사항, 업데이트 버튼)이 자동으로 열리며, 포터블 실행 시 포터블 자산을 우선 안내합니다. 하단 푸터의 **업데이트 확인**으로도 수동 확인이 가능합니다.
