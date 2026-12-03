# 🛠 AhBi Defender Guard v1.0.0 패치 노트 (Patch Notes)

## 📅 패치 개요
- **버전**: v1.0.0 (Standalone AhBi Defender Guard Fresh Start)
- **구분**: 메이저(MAJOR)

## 🔍 핵심 변경 사항 (Key Changes)
### 1. AhBi Defender Guard 단독 아키텍처 재구축
- 기존 다중 유틸리티 탭, 모달, C++ 네이티브 사이드카 및 레거시 모듈을 모두 제거하고 **Windows Defender 예외(Exclusion) 관리자** 단일 워크스페이스로 새롭게 재구축했습니다.

### 2. 멀티 런타임 브릿지 및 영구 저장 지원
- Electron (`main.js` / `preload.js`) 및 Tauri (`src-tauri`) 환경에서 PowerShell `Get-MpPreference`, `Get-MpComputerStatus`, `Add-MpPreference`, `Remove-MpPreference` 명령을 안전하게 실행합니다.
- 브라우저 미리보기 모드에서는 `localStorage` 영구 저장소와 파일/폴더 탐색기 시뮬레이션이 동작합니다.

### 3. 통합 입력, 프리셋, 가져오기/내보내기 및 복원 스크립트
- 경로·확장자·프로세스 자동 분류, 중복 방지, `Ctrl+Enter` 등록 단축키, Windows 환경 변수 빠른 삽입, 개발자 프리셋 6종, `.txt`/`.json` 가져오기·내보내기, `.ps1` PowerShell 복원 스크립트 생성 및 활동 로그를 제공합니다.
