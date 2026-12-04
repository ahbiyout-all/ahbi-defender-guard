# AhBi Defender Guard v1.5.1

**AhBi Defender Guard**는 Microsoft Defender 바이러스 백신의 **경로(Path)**, **확장자(Extension)**, **프로세스(Process)** 예외 규칙과 실시간 보호·클라우드·랜섬웨어·검사 설정을 빠르고 안전하게 관리하기 위한 **Windows PC 전용** 애플리케이션입니다.

> **지원 플랫폼 안내**: Microsoft Defender (`MpPreference`) 정책은 Windows 운영체제 전용 기능이므로 Android(APK) 및 iOS 환경은 지원하지 않으며 Windows PC 환경만 지원합니다.

## 주요 기능

- **통합 예외 등록 (Auto / Manual)**: 여러 줄 입력 시 경로(`C:\...`), 확장자(`.log`, `tmp`), 프로세스(`node.exe`)를 자동 분류하여 한 번에 등록합니다. (`Ctrl+Enter` / `Cmd+Enter` 단축키 지원)
- **Windows Defender 보안 제어 탭 · 기본값 복원 & 중지/시작 모달**: 실시간 보호·동작 모니터링·IOAV 검사·클라우드(MAPS)·자동 샘플 전송·첫 발견 차단·제어된 폴더 액세스·PUA/네트워크 보호·즉시 검사/정의 업데이트·CPU 제한 및 IP 예외를 통합 관리하고, 기존 예외와 사용자 목록을 유지한 채 **Windows 기본 환경 값으로 일괄 복원**할 수 있습니다.
- **Windows 환경 변수 빠른 삽입 & 프로세스 불러오기**: `%USERPROFILE%\`, `%LOCALAPPDATA%\`, `%ProgramFiles%\` 프리픽스 삽입, 폴더·파일·실행 파일 탐색 및 **현재 실행 중인 프로세스 목록 조회·다중 선택**을 지원합니다.
- **검색, 필터링 및 일괄 관리**: 실시간 검색, 타입별 필터링, 다중 선택 삭제, 확인 모달을 통한 안전 초기화(Clear All)를 제공합니다.
- **개발 및 가상화 프리셋**: Node.js/Web, Visual Studio/.NET/C++, VS Code/JetBrains, Python/ML, Rust/Go, WSL2/Docker/VMs 프리셋을 원클릭으로 적용합니다.
- **가져오기 / 내보내기 & PowerShell 복원 스크립트**: `.txt` 및 `.json` 형식의 예외 목록 가져오기/내보내기 및 실시간 `Add-MpPreference` `.ps1` 복원 스크립트를 생성합니다.
- **GitHub Releases 실시간 자동 업데이트**: 실행 시 `AhBiYout-all/ahbi-defender-guard` 최신 릴리스를 확인하여 새 버전이 있을 경우 업데이트 알림 팝업(버전 비교, 릴리스 경로, 업데이트 버튼)을 자동으로 실행합니다.

## 설치, 포터블 및 무인 설치 (Windows · Electron & Tauri)

- **지원 런타임**: Electron (`npm run electron:dev` / `npm run electron:build`) 및 Tauri v2 초경량 네이티브 데스크톱 (`npm run tauri:dev` / `npm run tauri:build`)을 모두 지원합니다.
- **설치형 (Unpacked Multi-File NSIS)**: Electron 설치 파일은 `asar` 압축 없이 개별 파일 구조로 설치되며 인스톨러 내부에 불필요한 문서나 포터블 파일은 포함되지 않습니다.
- **포터블 단일 실행 파일 (Portable)**: 설치 없이 바로 실행할 수 있는 `AhBi-Defender-Guard-Portable-<version>.exe`(Electron) 및 `AhBi-Defender-Guard-Tauri-Portable-<version>.exe`(Tauri)를 함께 배포합니다.
- **기존 설치 감지**: 설치 시 기존 버전이 설치되어 있으면 제거 후 설치 / 덮어쓰기 / 취소를 선택할 수 있습니다.
- **무인 설치(Silent Install) 지원**: `AhBi-Defender-Guard-Setup-<version>.exe /S` (선택 경로 지정: `/D=C:\Path`)
- **방화벽 자동 등록**: 설치 시 기본 앱 이름(`AhBi Defender Guard`)과 버전 포함 이름(`AhBi Defender Guard v<version>`) 두 규칙을 Windows 방화벽에 조용히 등록합니다.

## 제작자 및 공식 채널

- **개발자 (Developer)**: AhBiYout (`AhBiYout-all`)
- **저작권 (Copyright)**: Copyright © 2026 AhBiYout. All rights reserved.
- **GitHub 저장소**: https://github.com/AhBiYout-all/ahbi-defender-guard
- **공식 구글 블로그**: https://ahbiyoutvibe.blogspot.com/
- **소속**: (주)청운정보시스템 (https://www.cisnet.co.kr)
